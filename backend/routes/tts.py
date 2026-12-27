"""Text-to-speech route: reads a chat reply aloud in the reply's own language."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

from routes.auth import require_user
from services.tts import EmptySpeech, SpeechSynthesisError, synthesize_speech

router = APIRouter(prefix="/api", tags=["tts"])


class TTSRequest(BaseModel):
    text: str = Field(..., max_length=100_000)
    lang: Optional[str] = None
    voice: Optional[str] = None


@router.post("/tts")
async def text_to_speech(req: TTSRequest, _: dict = Depends(require_user)):
    """MP3 audio for `req.text`, spoken by the chosen persona."""
    try:
        audio = await synthesize_speech(req.text, req.voice)
    except EmptySpeech as exc:
        raise HTTPException(status_code=400, detail="Text is empty after normalization") from exc
    except SpeechSynthesisError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    return Response(
        content=audio,
        media_type="audio/mpeg",
        headers={"Content-Disposition": "inline; filename=speech.mp3"},
    )
