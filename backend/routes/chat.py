"""Chat routes: ask, stream, history, suggestions and reply feedback."""
import asyncio
import json
import logging
import time
import uuid
from typing import Literal, NamedTuple, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from config import settings
from models.schemas import (
    Answer,
    ChatRequest,
    ChatResponse,
    Question,
    SuggestionsRequest,
    ToolCallRecord,
)
from prompts.builder import resolve_reply_language
from prompts.khmer_linguistics import StreamingScriptSanitizer, sanitize_unwanted_script
from providers.coarena_provider import CoarenaProvider
from routes.auth import require_user
from services import coarena_feedback
from services.chat_service import chat_service
from services.context_refs import reference_context
from services.provider_manager import provider_manager
from services.rag_store import rag_store
from services.request_context import can_access_document, current_user
from services.telemetry_service import telemetry_service
from services.user_chat_store import user_chat_store

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["chat"])


def _ai_error(e: Exception) -> HTTPException:
    msg = str(e)
    if "weekly usage limit" in msg.lower() or "ollama.com/upgrade" in msg.lower():
        return HTTPException(
            status_code=429,
            detail="Ollama Cloud weekly usage limit reached for this account. Please switch to Gemini 4 Hydrogen or a local Ollama model in AI Providers."
        )
    if "429" in msg or "RESOURCE_EXHAUSTED" in msg or "quota" in msg.lower():
        return HTTPException(status_code=429, detail="API rate limit or quota exceeded. Please switch provider or try again later.")
    if "401" in msg or "API key" in msg or "PERMISSION_DENIED" in msg:
        return HTTPException(status_code=401, detail="Invalid API key or unauthorized. Check your settings.")
    if "Connection refused" in msg or "ConnectError" in msg:
        return HTTPException(status_code=503, detail="Provider unreachable. Make sure Ollama is running (`ollama serve` on localhost:11434).")
    if "Embedding model unavailable" in msg:
        return HTTPException(status_code=503, detail="RAG embeddings unavailable — embedding model is not loaded.")
    # Handle Google API 503 errors (model experiencing high demand)
    if "503" in msg or "UNAVAILABLE" in msg or "high demand" in msg.lower():
        return HTTPException(
            status_code=503,
            detail="The AI model is currently experiencing high demand. This is usually temporary — please try again in a moment or switch to another provider."
        )
    if isinstance(e, httpx.ReadTimeout):
        return HTTPException(status_code=504, detail="Model response timed out. The cloud model may still be loading — try again.")
    if isinstance(e, RuntimeError):
        return HTTPException(status_code=500, detail=str(e))
    logger.exception("Unhandled chat error")
    return HTTPException(status_code=500, detail=f"Chat error: {str(e)}")


def _visible_doc_ids(doc_ids: list, user: dict) -> list:
    """Drop document ids the user isn't allowed to read."""
    visible = []
    for doc_id in doc_ids:
        meta = rag_store.get(doc_id)
        if meta and can_access_document(user, meta.metadata):
            visible.append(doc_id)
    return visible


# Whole Files documents go to the model (a summary needs all of it), within these limits.
WORKSPACE_DOC_MAX_CHARS = 60_000
WORKSPACE_TOTAL_MAX_CHARS = 150_000


class WorkspaceContext(NamedTuple):
    text: str = ""
    attached_names: tuple = ()  # documents that came with this very message


def _attached_now(req: ChatRequest) -> list:
    """The documents that came with this message. Clients that predate `attached_file_ids`
    don't send it at all; for them every listed document belongs to this message, as before.
    (The web app always sends it — empty for a follow-up — to tell the two apart.)"""
    if "attached_file_ids" in req.model_fields_set:
        return req.attached_file_ids
    return req.workspace_file_ids


def _attachment_note(names: tuple) -> Optional[str]:
    """Added to the model's copy of the user's message (never to the saved one or to intent
    detection): the clearest signal that a bare "summarise" means the attached document."""
    if not names:
        return None
    return "[Attached to this message: " + ", ".join(f"«{n}»" for n in names) + "]"


def _personalization_note(instructions: Optional[str]) -> Optional[str]:
    """The user's standing instructions (Settings > Personalization). Like the attachment note,
    it goes on the model's copy of the message only — never saved, never shown."""
    text = (instructions or "").strip()
    if not text:
        return None
    return "[The user's standing instructions: " + text + "]"


async def _workspace_context(file_ids: list, user: dict, attached_now: list = (), question: str = "") -> WorkspaceContext:
    """The full text of the user's own Files documents named in the request.

    `attached_now` are the ones that came with this very message; the rest were attached earlier
    in the conversation. The model is told which is which, so a bare "summarise" sent with a
    document means that document — not whatever the conversation was about before.

    Files that belong to someone else, are missing, or aren't transcribed yet are skipped,
    so a stale selection never fails the chat."""
    if not file_ids and not attached_now:
        return WorkspaceContext()
    from services.document_fit import fit_document
    from services.workspace_content import content_to_markdown
    from services.workspace_store import workspace_repo

    parts: list = []
    current_names: list = []
    total = 0
    for file_id in dict.fromkeys([*attached_now, *file_ids]):  # this message's first, no repeats
        rec = await workspace_repo.get_file(user["id"], file_id)
        if not rec or rec["file"]["status"] != "ready" or not rec["content"]:
            continue
        text = content_to_markdown(rec["content"], "md").strip()
        room = min(WORKSPACE_DOC_MAX_CHARS, WORKSPACE_TOTAL_MAX_CHARS - total)
        if not text or room <= 0:
            continue
        name = rec["file"]["name"]
        full_length = len(text)
        text, trimmed = fit_document(text, room, question)
        if trimmed:
            text = (
                f"[NOTE: «{name}» is long ({full_length:,} characters), so only the parts most relevant to the "
                "user's question are included below; […] marks text that was left out. Begin your answer "
                "with one short sentence telling the user that you read only part of this long document, and "
                "if they asked for a summary of the whole document, say it covers only these parts and "
                "suggest asking about specific sections.]\n\n" + text
            )
        total += len(text)
        if file_id in attached_now:
            current_names.append(name)
            parts.append(f"### Document attached to the user's latest message: {name}\n\n{text}")
        else:
            parts.append(f"### Document attached earlier in this conversation: {name}\n\n{text}")
    if not parts:
        return WorkspaceContext()
    lead = ""
    if current_names:
        names = ", ".join(f"«{n}»" for n in current_names)
        lead = (
            f"THE USER ATTACHED {names} TO THEIR LATEST MESSAGE. That message is about this document "
            "unless it plainly asks about something else: a short request such as \"summarise\", "
            "\"translate\", \"explain\" or \"what is this?\" means do it for this document — not for "
            "an earlier topic of the conversation.\n\n"
        )
    return WorkspaceContext(lead + WORKSPACE_DOC_GUIDE + "\n\n" + "\n\n".join(parts), tuple(current_names))


# The general document rules are written for short retrieved passages; attached Files are whole
# documents, and a summary of one should read like one: complete, in order, and faithful.
WORKSPACE_DOC_GUIDE = (
    "ATTACHED DOCUMENTS — the complete text of files the user attached to this conversation "
    "(whole documents, not search excerpts). Use them for any question about \"this document\", "
    "\"the file\" or what it says. They stay attached for the whole conversation, so a question "
    "that isn't about them (a greeting, another topic) gets a normal answer, without mentioning "
    "the documents.\n"
    "When asked to summarise:\n"
    "- Open with one sentence on what the document is (its title and type).\n"
    "- Cover every major section, in the document's own order; don't skip the later ones.\n"
    "- Keep the key names, dates and figures exactly as the document gives them.\n"
    "- Add nothing the document doesn't say; if something asked about isn't in it, say so.\n"
    "- Finish with the content itself — no letter-style sign-off or signature."
)


def _join_context(*parts: str) -> Optional[str]:
    return "\n\n".join(p for p in parts if p) or None


def _retrieve_rag(req: ChatRequest, doc_ids: list) -> dict:
    return chat_service.retrieve_rag_context(doc_ids, req.message)


@router.get("/models")
async def get_available_models():
    """Retrieve all discovered AI models (Gemini, local Ollama models, and cloud models)."""
    from providers.factory import provider_factory
    return await provider_factory.discover_all_models()


@router.post("/ask", response_model=Answer)
async def ask(q: Question, user: dict = Depends(require_user)):
    current_user.set(user)
    try:
        result = await provider_manager.ask(q.question)
        coarena_feedback.register(result.get("coarena_request_id"), user["email"])
        if "answer" in result:
            result["answer"] = sanitize_unwanted_script(result["answer"], user_prompt=q.question)
        return Answer(**result)
    except Exception as e:
        raise _ai_error(e) from e


@router.post("/chat/stream")
async def chat_stream(req: ChatRequest, user: dict = Depends(require_user)):
    # Identity comes from the verified token, never from the request body.
    user_email = user["email"]
    async def generate():
        # Everything the user waits through counts: reading documents, retrieval, grounding, the
        # provider stream. Measured from here so latency_ms is the real time-to-answer.
        start_t = time.perf_counter()
        current_user.set(user)  # lets model-invoked tools scope reads to this user
        try:
            session_id = req.session_id or str(uuid.uuid4())
            yield f"data: {json.dumps({'session_id': session_id, 'stage': 'preparing'})}\n\n"
            if req.regenerate and req.session_id:
                # The answer being replaced mustn't stay in the context (or the transcript).
                await user_chat_store.drop_latest_turn(session_id, user_email, req.message)
            history = await user_chat_store.session_history(session_id, user_email)

            if req.workspace_file_ids or req.context_refs:
                yield f"data: {json.dumps({'stage': 'reading_document'})}\n\n"
            workspace = await _workspace_context(req.workspace_file_ids, user, _attached_now(req), req.message)
            reply_language = resolve_reply_language(req.message, req.response_language)
            mentioned = await reference_context(req.context_refs, reply_language)
            workspace_text = _join_context(workspace.text, mentioned.text) or ""
            doc_ids = await asyncio.to_thread(_visible_doc_ids, req.get_document_ids(), user)
            provider = req.provider or settings.default_provider

            # Retrieval and grounding happen inside the stream, so the stage shown before the
            # first token is the one the user is actually waiting on.
            if workspace_text:
                yield f"data: {json.dumps({'stage': 'analyzing_document'})}\n\n"
            if doc_ids:
                yield f"data: {json.dumps({'stage': 'searching'})}\n\n"
            if not workspace_text and not doc_ids:
                yield f"data: {json.dumps({'stage': 'generating'})}\n\n"

            full_answer = []
            sanitizer = StreamingScriptSanitizer(req.message)
            model_note = " ".join(
                part for part in (
                    _attachment_note(workspace.attached_names + mentioned.attached_names),
                    _personalization_note(req.custom_instructions),
                ) if part
            ) or None
            async for chunk in provider_manager.ask_stream(
                req.message,
                history=history,
                mode=req.mode,
                provider=provider,
                model=req.model,
                image_data=req.get_image_data(),
                image_urls=[str(u) for u in req.image_urls],
                document_ids=doc_ids,
                rag_context=workspace_text or None,
                use_tools=req.use_tools,
                response_language=reply_language,
                attachment_note=model_note,
            ):
                if isinstance(chunk, dict):
                    # Tool calls and citations for a turn that answered without streaming.
                    yield f"data: {json.dumps(chunk)}\n\n"
                    continue
                cleaned_chunk = sanitizer.feed(chunk)
                if cleaned_chunk:
                    full_answer.append(cleaned_chunk)
                    yield f"data: {json.dumps({'content': cleaned_chunk})}\n\n"

            tail = sanitizer.flush()
            if tail:
                full_answer.append(tail)
                yield f"data: {json.dumps({'content': tail})}\n\n"

            elapsed_ms = (time.perf_counter() - start_t) * 1000
            answer = "".join(full_answer)
            if not answer.strip():
                yield f"data: {json.dumps({'error': 'The AI model returned an empty response. Please try again.'})}\n\n"
                return

            # Coarena reply id, so the user can rate this reply through /api/feedback.
            resolved_provider = provider_manager.factory.get(provider, model=req.model)
            coarena_request_id = (
                resolved_provider.last_request_id if isinstance(resolved_provider, CoarenaProvider) else None
            )
            coarena_feedback.register(coarena_request_id, user_email)

            # Persist the turn: future context for this session + admin transcript.
            await user_chat_store.record_turn(
                user_email=user_email,
                user_message=req.message,
                ai_response=answer,
                session_id=session_id,
                provider=provider,
                model=req.model or "",
                images=req.get_image_data(),
            )
            telemetry_service.record_activity(
                action="chat.stream",
                user_email=user_email,
                provider=provider,
                latency_ms=elapsed_ms,
            )

            yield f"data: {json.dumps({'done': True, 'coarena_request_id': coarena_request_id})}\n\n"
        except Exception as e:
            logger.error("Stream generation failed: %s", e, exc_info=True)
            exc = _ai_error(e)
            yield f"data: {json.dumps({'error': exc.detail})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        # Without these a reverse proxy is free to buffer the whole answer and deliver it at once.
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest, user: dict = Depends(require_user)):
    # Identity comes from the verified token, never from the request body.
    user_email = user["email"]
    current_user.set(user)  # lets model-invoked tools scope reads to this user

    try:
        # Everything the user waits through counts: retrieval, document reading, the provider call.
        start_t = time.perf_counter()
        session_id = req.session_id or str(uuid.uuid4())
        history = await user_chat_store.session_history(session_id, user_email)

        # RAG grounding, plus any whole Files documents the message is about
        doc_ids = await asyncio.to_thread(_visible_doc_ids, req.get_document_ids(), user)
        rag = await asyncio.to_thread(_retrieve_rag, req, doc_ids)
        workspace = await _workspace_context(req.workspace_file_ids, user, _attached_now(req), req.message)
        mentioned = await reference_context(req.context_refs, resolve_reply_language(req.message, req.response_language))
        workspace_text = _join_context(workspace.text, mentioned.text) or ""
        provider = req.provider or settings.default_provider

        result = await provider_manager.ask(
            req.message, history=history, mode=req.mode, provider=provider,
            image_data=req.get_image_data(), image_urls=[str(u) for u in req.image_urls],
            rag_context=_join_context(workspace_text, rag["context"]), use_tools=req.use_tools,
            response_language=resolve_reply_language(req.message, req.response_language),
        )
        elapsed_ms = (time.perf_counter() - start_t) * 1000
        result["answer"] = sanitize_unwanted_script(result.get("answer", ""), user_prompt=req.message)
        coarena_request_id = result.get("coarena_request_id")
        coarena_feedback.register(coarena_request_id, user_email)

        # Persist the turn: future context for this session + admin transcript.
        await user_chat_store.record_turn(
            user_email=user_email,
            user_message=req.message,
            ai_response=result["answer"],
            session_id=session_id,
            provider=provider,
            model=result.get("model", ""),
            tokens_used=result.get("tokens_used"),
            tool_calls=result.get("tool_calls"),
            images=req.get_image_data(),
        )
        telemetry_service.record_activity(
            action="chat.query",
            user_email=user_email,
            provider=provider,
            latency_ms=elapsed_ms,
            tokens_est=result.get("tokens_used") or 0,
        )

        return ChatResponse(
            reply=result["answer"],
            model=result["model"],
            session_id=session_id,
            tokens_used=result.get("tokens_used"),
            tool_calls=[ToolCallRecord(**t) for t in result.get("tool_calls", [])],
            citations=rag["citations"],
            coarena_request_id=coarena_request_id,
        )
    except Exception as e:
        raise _ai_error(e) from e


class FeedbackRequest(BaseModel):
    request_id: str = Field(min_length=1, max_length=200)
    rating: Optional[Literal["up", "down"]] = None


@router.post("/feedback")
async def rate_reply(req: FeedbackRequest, user: dict = Depends(require_user)):
    """Rate a Coarena reply up or down (null removes the rating)."""
    if coarena_feedback.owner(req.request_id) != user["email"].strip().lower():
        raise HTTPException(status_code=404, detail="Unknown reply.")
    try:
        return await coarena_feedback.rate(req.request_id, req.rating)
    except Exception as e:
        logger.warning("Coarena feedback failed: %s", e)
        raise HTTPException(status_code=502, detail="Could not send the rating to Coarena.") from e


@router.post("/chat/suggestions")
async def chat_suggestions(req: SuggestionsRequest, user: dict = Depends(require_user)):
    """Quick actions and follow-up questions for the latest turn of one of the user's conversations."""
    from services import chat_suggestions as suggestions

    try:
        return await suggestions.suggestions_for(
            user["email"],
            req.session_id,
            user_message_start=req.user_message_start,
            reply_language=req.reply_language,
            refresh=req.refresh,
            exclude=req.exclude,
            context=req.context,
        )
    except suggestions.NoTurn:
        raise HTTPException(status_code=404, detail="No reply to suggest from yet.")
    except suggestions.StaleTurn:
        raise HTTPException(status_code=409, detail="The conversation has moved on.")
    except suggestions.TooManyRequests:
        raise HTTPException(status_code=429, detail="Too many suggestion requests. Try again in a few minutes.")


@router.delete("/chat/{session_id}")
async def clear_chat(session_id: str, user: dict = Depends(require_user)):
    await user_chat_store.clear_session_context(session_id, user["email"])
    return {"message": "Session cleared", "session_id": session_id}


@router.get("/chat/{session_id}/messages")
async def get_chat_messages(session_id: str, user: dict = Depends(require_user)):
    """The session's turns as display messages (with image attachments).

    The frontend uses this to restore the transcript — including image previews —
    after a logout/login or on another device, instead of relying only on the
    localStorage cache (which strips image data to stay under the size quota).
    """
    messages = await user_chat_store.session_messages(session_id, user["email"])
    return {"session_id": session_id, "messages": messages}


@router.get("/providers")
async def list_providers():
    return {
        "providers": ["gemini", "ollama", "ollama-cloud"],
        "default": settings.default_provider,
    }
