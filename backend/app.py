"""CAMBO AI — FastAPI Backend."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from config import settings
from observability import configure_logging, install_observability, limiter  # noqa: F401 — re-exported for tests
from routes import (
    admin,
    agent,
    auth,
    chat,
    code_lab,
    demo,
    documents,
    health,
    learning,
    news,
    tools,
    tts,
    workspace,
)

configure_logging(settings.debug)
logger = logging.getLogger("cambo")


async def _init_database() -> None:
    """Create tables and run one-time imports of the legacy JSON stores.

    Users and chats live only in Postgres: refuse to start rather than run in a
    state where nobody can sign in.
    """
    from database.session import init_db

    try:
        await init_db()
    except Exception as e:
        logger.critical(
            "Database unavailable (%s). Check DATABASE_URL in backend/.env and that "
            "Postgres is running (`docker compose up -d postgres`).", e,
        )
        raise


async def _fail_interrupted_transcriptions() -> None:
    """Transcriptions run in-process, so none survive a restart."""
    from services.workspace_store import workspace_repo

    try:
        interrupted = await workspace_repo.fail_interrupted()
    except Exception as e:
        logger.error("Could not check for interrupted workspace transcriptions: %s", e)
        return
    if interrupted:
        logger.warning("Marked %d interrupted workspace transcription(s) as failed.", interrupted)


async def _warm_up_embeddings() -> None:
    from fastapi.concurrency import run_in_threadpool
    from services.embeddings import warm_up

    try:
        await run_in_threadpool(warm_up)
        logger.info("Database & RAG Embedding model ready.")
    except Exception as e:
        logger.warning("RAG embedding warmup deferred: %s", e)


def _open_agent_workspace() -> None:
    """Agent mode: open the configured workspace, if any."""
    if not settings.agent_enabled:
        return
    logger.warning(
        "AGENT MODE IS ENABLED — this backend can read local files and execute "
        "commands. Never expose it on a public network."
    )
    if not settings.agent_workspace_root:
        return
    try:
        from services.agent import set_workspace

        workspace = set_workspace(settings.agent_workspace_root)
        logger.info("Agent workspace: %s", workspace.root)
    except Exception as e:
        logger.error("Could not open agent workspace: %s", e)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting %s v%s", settings.app_name, settings.app_version)
    logger.info(
        "Model: %s | RAG dir: %s | Embedding model: %s",
        settings.gemini_model, settings.rag_dir_path, settings.embedding_model,
    )
    await _init_database()
    await _fail_interrupted_transcriptions()
    await _warm_up_embeddings()
    _open_agent_workspace()
    yield
    logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI assistant powered by Google Gemini for Cambodia's tech ecosystem — "
                "with multimodal input, RAG over documents, and function calling.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

install_observability(app)

# Generated images (written by services/image_service.py) are served from here
# so they also work in Docker, where the frontend container can't see them.
app.mount("/generated", StaticFiles(directory=settings.generated_images_path), name="generated")

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(chat.router)
app.include_router(tts.router)
app.include_router(documents.router)
app.include_router(tools.router)
app.include_router(agent.router)
app.include_router(workspace.router)
app.include_router(news.router)
app.include_router(demo.router)
app.include_router(learning.router)
app.include_router(code_lab.router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app:app",
        host="0.0.0.0",
        port=8001,
        reload=settings.debug,
        reload_excludes=["data/*", "*.json", "*.log"],
    )
