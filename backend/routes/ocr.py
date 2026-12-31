"""Khmer OCR endpoint using Tesseract.

Accepts an image upload and returns the extracted text (Khmer + English).
"""
import base64
import io
import logging

from fastapi import APIRouter, UploadFile, File, HTTPException, Form, Depends
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from config import settings
from routes.auth import require_user
from services.khmer_ocr import run_ocr, is_available

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/ocr", tags=["ocr"])


class OcrRequest(BaseModel):
    image: str  # base64 or data-URI
    lang: str = "khm+eng"
    psm: int = 6


class OcrResponse(BaseModel):
    text: str
    available: bool


@router.get("/status")
async def ocr_status():
    """Check whether Tesseract OCR is available on this server."""
    return {"available": is_available()}


@router.post("", response_model=OcrResponse)
async def ocr_image(
    file: UploadFile = File(None),
    image: str = Form(None),
    lang: str = Form("khm+eng"),
    psm: int = Form(6),
    user: dict = Depends(require_user),
):
    """Extract text from an uploaded image or a base64 image string."""
    if not is_available():
        raise HTTPException(status_code=503, detail="Tesseract OCR is not installed on this server.")

    raw: bytes | None = None
    if file is not None:
        raw = await file.read(settings.max_image_bytes + 1)
        if len(raw) > settings.max_image_bytes:
            raise HTTPException(status_code=413, detail="Image too large.")
    elif image:
        # Bound the input before decoding so a huge base64 string cannot exhaust memory.
        max_b64 = settings.max_image_bytes * 4 // 3 + 256
        if len(image) > max_b64:
            raise HTTPException(status_code=413, detail="Image too large.")
        try:
            b64 = image.partition(",")[2] if image.startswith("data:") else image
            raw = base64.b64decode(b64)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid base64 image.")
        if len(raw) > settings.max_image_bytes:
            raise HTTPException(status_code=413, detail="Image too large.")
    else:
        raise HTTPException(status_code=400, detail="Provide either a file upload or an image field.")

    try:
        text = await run_in_threadpool(run_ocr, raw, lang, psm)
    except Exception as e:
        logger.exception("OCR failed")
        raise HTTPException(status_code=500, detail=f"OCR failed: {e}")

    return OcrResponse(text=text, available=True)


@router.post("/json", response_model=OcrResponse)
async def ocr_json(payload: OcrRequest, user: dict = Depends(require_user)):
    """Extract text from a base64 image sent as JSON."""
    if not is_available():
        raise HTTPException(status_code=503, detail="Tesseract OCR is not installed on this server.")
    max_b64 = settings.max_image_bytes * 4 // 3 + 256
    if len(payload.image) > max_b64:
        raise HTTPException(status_code=413, detail="Image too large.")
    try:
        text = await run_in_threadpool(run_ocr, payload.image, payload.lang, payload.psm)
    except Exception as e:
        logger.exception("OCR failed")
        raise HTTPException(status_code=500, detail=f"OCR failed: {e}")
    return OcrResponse(text=text, available=True)
