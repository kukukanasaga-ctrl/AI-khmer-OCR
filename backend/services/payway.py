"""ABA PayWay payment gateway client and order store.

Uses the PayWay Ecommerce Checkout API:
https://developer.payway.com.kh/ecommerce-checkout/overview

All signing happens here, on the server. The API key never goes to the browser:
the backend signs the purchase fields and the browser only posts them to PayWay.
"""
import base64
import hashlib
import hmac
import json
import logging
import time
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from config import settings

logger = logging.getLogger("cambo.services.payway")


def utc_req_time() -> str:
    """PayWay request time: UTC as YYYYMMDDHHmmss."""
    return datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")


def _b64(value: str) -> str:
    return base64.b64encode(value.encode("utf-8")).decode("ascii")


def _hmac_sha512_b64(message: str, api_key: str) -> str:
    digest = hmac.new(api_key.encode("utf-8"), message.encode("utf-8"), hashlib.sha512).digest()
    return base64.b64encode(digest).decode("ascii")


# The order PayWay joins the purchase fields before hashing (official docs).
PURCHASE_HASH_FIELDS = (
    "req_time", "merchant_id", "tran_id", "amount", "items", "shipping",
    "firstname", "lastname", "email", "phone", "type", "payment_option",
    "return_url", "cancel_url", "continue_success_url", "return_deeplink",
    "currency", "custom_fields", "return_params", "payout", "lifetime",
    "additional_params", "google_pay_token", "skip_success_page",
    "credit_narration", "debit_narration",
)


def build_purchase_fields(
    *,
    tran_id: str,
    amount: float,
    currency: str,
    items: list[dict[str, Any]],
    email: str,
    return_url: str,
    cancel_url: str,
    continue_success_url: str,
) -> dict[str, str]:
    """Signed fields for PayWay's hosted checkout page (POST to the purchase URL)."""
    fields: dict[str, str] = {
        "req_time": utc_req_time(),
        "merchant_id": settings.payway_merchant_id.strip(),
        "tran_id": tran_id,
        "amount": f"{amount:.2f}",
        "currency": currency,
        "items": _b64(json.dumps(items)),
        "email": email,
        "type": "purchase",
        "view_type": "hosted_view",
        # PayWay wants the callback URL base64-encoded.
        "return_url": _b64(return_url),
        "cancel_url": cancel_url,
        "continue_success_url": continue_success_url,
    }
    b4hash = "".join(fields.get(name, "") for name in PURCHASE_HASH_FIELDS)
    fields["hash"] = _hmac_sha512_b64(b4hash, settings.payway_api_key.strip())
    return fields


def purchase_url() -> str:
    return f"{settings.payway_base_url}/api/payment-gateway/v1/payments/purchase"


async def check_transaction(tran_id: str, *, timeout: float = 15.0) -> Optional[dict]:
    """Ask PayWay for the status of a transaction.

    Returns the `data` object (payment_status, payment_status_code, amounts...),
    or None when PayWay cannot be reached or does not know the transaction.
    """
    req_time = utc_req_time()
    merchant_id = settings.payway_merchant_id.strip()
    payload = {
        "req_time": req_time,
        "merchant_id": merchant_id,
        "tran_id": tran_id,
        "hash": _hmac_sha512_b64(req_time + merchant_id + tran_id, settings.payway_api_key.strip()),
    }
    url = f"{settings.payway_base_url}/api/payment-gateway/v1/payments/check-transaction-2"
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, json=payload)
        body = resp.json()
    except (httpx.HTTPError, ValueError) as e:
        logger.warning("PayWay check-transaction failed for %s: %s", tran_id, e)
        return None
    data = body.get("data") if isinstance(body, dict) else None
    if not isinstance(data, dict):
        logger.info("PayWay check-transaction for %s returned no data: %s", tran_id, body)
        return None
    return data


def verify_callback(raw_body: bytes, signature: str) -> bool:
    """Check the X-Payway-Hmac-Sha512 header PayWay sends with return_url callbacks.

    The signature is HMAC-SHA512 (base64) of the JSON values sorted by key.
    """
    if not signature:
        return False
    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, ValueError):
        return False
    if not isinstance(payload, dict):
        return False
    parts: list[str] = []
    for key in sorted(payload):
        value = payload[key]
        if isinstance(value, bool):
            parts.append("true" if value else "false")
        elif isinstance(value, (dict, list)):
            parts.append(json.dumps(value, separators=(",", ":")))
        elif value is None:
            parts.append("")
        else:
            parts.append(str(value))
    expected = _hmac_sha512_b64("".join(parts), settings.payway_api_key.strip())
    return hmac.compare_digest(expected, signature.strip())


class PaymentRepository:
    """Payment orders, stored in the `payment_transactions` table."""

    def __init__(self, session_maker=None):
        self._session_maker = session_maker

    @property
    def session_maker(self):
        if self._session_maker is None:
            from database.session import async_session_maker
            self._session_maker = async_session_maker
        return self._session_maker

    async def create_order(self, tran_id: str, user_id: str, plan_id: str, amount: float, currency: str = "USD") -> None:
        from database.models import PaymentTransactionDB

        row = PaymentTransactionDB(
            tran_id=tran_id,
            user_id=user_id,
            plan_id=plan_id,
            amount=float(amount),
            currency=currency,
            status="pending",
            created_at=time.time(),
        )
        async with self.session_maker() as s:
            s.add(row)
            await s.commit()

    async def get_order(self, tran_id: str) -> Optional[dict]:
        from database.models import PaymentTransactionDB

        async with self.session_maker() as s:
            row = await s.get(PaymentTransactionDB, tran_id)
            if row is None:
                return None
            return {
                "tran_id": row.tran_id,
                "user_id": row.user_id,
                "plan_id": row.plan_id,
                "amount": row.amount,
                "currency": row.currency,
                "status": row.status,
                "created_at": row.created_at,
                "paid_at": row.paid_at,
            }

    async def set_status(self, tran_id: str, status: str) -> None:
        from database.models import PaymentTransactionDB

        async with self.session_maker() as s:
            row = await s.get(PaymentTransactionDB, tran_id)
            if row is None:
                return
            row.status = status
            if status == "paid":
                row.paid_at = time.time()
            await s.commit()


payment_repo = PaymentRepository()
