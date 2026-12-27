"""Ratings for Coarena replies ("thumbs up/down").

Coarena's feedback API rates a reply by the request id its response carried
(`chatcmpl-…`, or the `x-coarena-request-id` header). Each reply id is kept
here, mapped to the user who received it, so only that user can rate it.
"""
import logging
from collections import OrderedDict
from typing import Any, Dict, Optional

import httpx

from config import settings

logger = logging.getLogger("cambo.coarena.feedback")

# Reply ids this backend received, oldest first: request_id -> user email (lowercase).
_owners: "OrderedDict[str, str]" = OrderedDict()
_MAX_TRACKED = 5000


def _http() -> httpx.AsyncClient:
    """HTTP client for Coarena feedback calls (tests swap in a mock transport here)."""
    return httpx.AsyncClient(timeout=30.0)


def register(request_id: Optional[str], user_email: str) -> None:
    if not request_id:
        return
    email = (user_email or "").strip().lower()
    _owners[request_id] = email
    _owners.move_to_end(request_id)
    while len(_owners) > _MAX_TRACKED:
        _owners.popitem(last=False)


def owner(request_id: str) -> Optional[str]:
    return _owners.get(request_id)


async def rate(request_id: str, rating: Optional[str]) -> Dict[str, Any]:
    """Send a rating ("up", "down", or None to remove it) to Coarena."""
    if not settings.coarena_api_key:
        raise RuntimeError("COARENA_API_KEY is required to send feedback")
    payload = {"request_id": request_id, "rating": rating}
    async with _http() as client:
        response = await client.post(
            f"{settings.coarena_base_url.rstrip('/')}/feedback",
            headers={"Authorization": f"Bearer {settings.coarena_api_key}"},
            json=payload,
        )
        response.raise_for_status()
    if rating is None:
        _owners.pop(request_id, None)
    return {"ok": True, "request_id": request_id, "rating": rating}
