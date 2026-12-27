"""Khmer OCR using Tesseract with the Khmer language pack.

Tesseract is a lightweight OCR engine that runs on the Render free tier
(512 MB RAM). It supports Khmer via the `khm` traineddata file. The
accuracy on Khmer handwriting is modest, but it is fast and self-hosted.
For higher accuracy, prefer the Gemini vision path in chat_service.
"""
import base64
import io
import logging
from typing import Optional

from PIL import Image

from services.khmer_text import normalize_khmer

try:
    import pytesseract
except ImportError:  # pragma: no cover - optional dependency
    pytesseract = None

logger = logging.getLogger("cambo.services.khmer_ocr")

# Tesseract language string: Khmer + English for mixed text.
DEFAULT_LANG = "khm+eng"


def _decode_image(image: bytes | str) -> Image.Image:
    """Accept raw bytes or a data-URI/base64 string and return a PIL image."""
    if isinstance(image, str):
        if image.startswith("data:"):
            image = image.partition(",")[2]
        raw = base64.b64decode(image)
    else:
        raw = image
    return Image.open(io.BytesIO(raw))


def run_ocr(image: bytes | str, lang: str = DEFAULT_LANG, psm: int = 6) -> str:
    """Run Tesseract OCR on an image and return normalized Khmer text.

    psm (page segmentation mode):
      3 = fully automatic (default)
      6 = assume a single uniform block of text
      7 = single text line
      11 = sparse text (find as much as possible)
    """
    if pytesseract is None:
        raise RuntimeError("pytesseract is not installed on this server.")
    img = _decode_image(image)
    # Convert to RGB if needed (Tesseract prefers RGB).
    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    try:
        text = pytesseract.image_to_string(img, lang=lang, config=f"--psm {psm}")
    except Exception as e:
        logger.exception("Tesseract OCR failed")
        raise RuntimeError(f"OCR failed: {e}") from e
    return normalize_khmer(text.strip())


def is_available() -> bool:
    """Check whether the tesseract binary is installed and runnable."""
    if pytesseract is None:
        return False
    try:
        pytesseract.get_tesseract_version()
        return True
    except Exception:
        return False
