"""Subscription routes for legacy PayWay orders and manual KHQR payments.

A simple plan model: users start on the free plan with an inactive
subscription. An approved payment activates a plan for 30 days and unlocks
features such as the Documents workspace.
"""
import json
import logging
import secrets
import time
import uuid

from fastapi import APIRouter, HTTPException, Depends, Header, Request, File, Form, UploadFile
from pydantic import BaseModel, Field

from config import settings
from routes.auth import require_user
from services.auth_service import user_repo
from services import payway
from services.payway import payment_repo

logger = logging.getLogger("cambo.routes.subscription")
router = APIRouter(prefix="/api/subscription", tags=["subscription"])


PLANS = [
    {
        "id": "free",
        "name": "Free",
        "price": 0,
        "currency": "USD",
        "interval": "month",
        "features": ["Chat", "Learning", "News"],
    },
    {
        "id": "pro",
        "name": "Pro",
        "price": 9,
        "currency": "USD",
        "interval": "month",
        "features": ["Everything in Free", "Documents workspace", "Priority support"],
    },
    {
        "id": "team",
        "name": "Team",
        "price": 29,
        "currency": "USD",
        "interval": "month",
        "features": ["Everything in Pro", "Shared folders", "Admin controls"],
    },
]

PLAN_IDS = {p["id"] for p in PLANS}
PLAN_DAYS = 30


class SubscribeRequest(BaseModel):
    plan_id: str = Field(..., min_length=2, max_length=32)


class VerifyPaymentRequest(BaseModel):
    tran_id: str = Field(..., min_length=4, max_length=20)


def _subscription_of(user: dict) -> dict:
    return {
        "plan": user.get("plan", "free"),
        "status": user.get("subscription_status", "inactive"),
        "expires_at": user.get("subscription_expires_at"),
    }


@router.get("/plans")
async def list_plans():
    from services.manual_payments import payment_repo

    return {
        "plans": PLANS,
        "payments_enabled": settings.payway_enabled,
        "manual_payments_enabled": bool(
            settings.telegram_bot_token.strip()
            and settings.telegram_admin_chat_id.strip()
            and await payment_repo.get_qr("pro")
        ),
    }


@router.get("/status")
async def subscription_status(user: dict = Depends(require_user)):
    return _subscription_of(user)


@router.post("/subscribe")
async def subscribe(payload: SubscribeRequest, user: dict = Depends(require_user)):
    # Plans are paid through ABA PayWay now (see /payway/checkout).
    raise HTTPException(status_code=501, detail="Use /api/subscription/payway/checkout to pay for a plan.")


async def _verify_order(order: dict) -> str:
    """Ask PayWay about an order and unlock the plan when it is paid.

    Returns "paid", "pending", "failed" (declined/cancelled) or "unknown"
    (PayWay could not be reached).
    """
    if order["status"] == "paid":
        return "paid"
    data = await payway.check_transaction(order["tran_id"])
    if data is None:
        return "unknown"
    payment_status = str(data.get("payment_status") or "").upper()
    if payment_status in ("APPROVED", "PRE-AUTH"):
        paid = float(data.get("payment_amount") or data.get("original_amount") or 0)
        if paid + 0.005 < float(order["amount"]):
            logger.warning(
                "PayWay order %s paid %.2f, expected %.2f",
                order["tran_id"], paid, float(order["amount"]),
            )
            return "failed"
        updated = await user_repo.update_user(
            order["user_id"],
            {
                "plan": order["plan_id"],
                "subscription_status": "active",
                "subscription_expires_at": time.time() + PLAN_DAYS * 24 * 3600,
            },
        )
        if not updated:
            logger.error("PayWay order %s: user %s not found", order["tran_id"], order["user_id"])
            return "unknown"
        await payment_repo.set_status(order["tran_id"], "paid")
        return "paid"
    if payment_status in ("DECLINED", "CANCELLED", "REFUNDED"):
        await payment_repo.set_status(order["tran_id"], "failed")
        return "failed"
    return "pending"


@router.post("/payway/checkout")
async def payway_checkout(payload: SubscribeRequest, user: dict = Depends(require_user)):
    """Create a payment order and return the signed fields for PayWay's checkout page."""
    if not settings.payway_enabled:
        raise HTTPException(status_code=503, detail="Online payment is not set up on the server yet.")
    plan = next((p for p in PLANS if p["id"] == payload.plan_id), None)
    if plan is None:
        raise HTTPException(status_code=400, detail="Unknown plan.")
    if plan["id"] == "free" or plan["price"] <= 0:
        raise HTTPException(status_code=400, detail="Choose a paid plan to pay online.")
    if user.get("role") == "guest" or str(user.get("id", "")).startswith("guest-"):
        raise HTTPException(status_code=400, detail="Create a free account before you pay.")

    # PayWay allows up to 20 characters for tran_id. This keeps it unique per attempt.
    tran_id = f"sa{int(time.time() * 1000)}{secrets.token_hex(2)}"
    amount = float(plan["price"])
    currency = plan.get("currency", "USD")
    await payment_repo.create_order(tran_id, user["id"], plan["id"], amount, currency)

    backend = settings.backend_public_url.rstrip("/")
    frontend = settings.frontend_public_url.rstrip("/")
    fields = payway.build_purchase_fields(
        tran_id=tran_id,
        amount=amount,
        currency=currency,
        items=[{"name": f"Sastra AI {plan['name']} (1 month)", "quantity": 1, "price": amount}],
        email=user.get("email", ""),
        return_url=f"{backend}/api/subscription/payway/callback",
        cancel_url=f"{frontend}/#/settings/subscription",
        continue_success_url=f"{frontend}/#/settings/subscription",
    )
    return {"tran_id": tran_id, "action_url": payway.purchase_url(), "fields": fields}


@router.post("/payway/verify")
async def payway_verify(payload: VerifyPaymentRequest, user: dict = Depends(require_user)):
    """Check a payment order with PayWay and unlock the plan when it is paid."""
    if not settings.payway_enabled:
        raise HTTPException(status_code=503, detail="Online payment is not set up on the server yet.")
    order = await payment_repo.get_order(payload.tran_id.strip())
    if order is None or order["user_id"] != user.get("id"):
        raise HTTPException(status_code=404, detail="Payment not found.")
    result = await _verify_order(order)
    fresh = await user_repo.find_by_id(order["user_id"]) or user
    return {
        "tran_id": order["tran_id"],
        "status": result,
        "plan": order["plan_id"],
        "subscription": _subscription_of(fresh),
    }


@router.post("/payway/callback")
async def payway_callback(request: Request, x_payway_hmac_sha512: str = Header("")):
    """PayWay calls this URL (return_url) after a payment. The body is signed."""
    raw = await request.body()
    if not settings.payway_enabled or not payway.verify_callback(raw, x_payway_hmac_sha512):
        raise HTTPException(status_code=401, detail="Invalid signature.")
    try:
        payload = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid payload.")
    tran_id = str(payload.get("tran_id") or "").strip() if isinstance(payload, dict) else ""
    order = await payment_repo.get_order(tran_id) if tran_id else None
    if order is None:
        logger.warning("PayWay callback for unknown order: %s", tran_id)
        return {"ok": True}
    if str(payload.get("status")) == "0":
        await _verify_order(order)
    else:
        await payment_repo.set_status(tran_id, "failed")
    return {"ok": True}


@router.post("/cancel")
async def cancel(user: dict = Depends(require_user)):
    updated = await user_repo.update_user(
        user["id"],
        {"subscription_status": "cancelled", "subscription_expires_at": None},
    )
    if not updated:
        raise HTTPException(status_code=404, detail="User account not found.")
    return {
        "plan": updated.get("plan", user.get("plan", "free")),
        "status": updated.get("subscription_status", "cancelled"),
        "expires_at": None,
    }


@router.get("/manual/qr/{plan_id}")
async def get_manual_payment_qr(plan_id: str, user: dict = Depends(require_user)):
    """Return the configured QR image for a paid plan."""
    import base64
    from services.manual_payments import payment_repo

    if plan_id != "pro":
        raise HTTPException(status_code=404, detail="Payment QR not found.")
    qr = await payment_repo.get_qr(plan_id)
    if qr is None:
        raise HTTPException(status_code=503, detail="Payment QR is not configured yet.")
    mime_type, image_data = qr
    return {"data_url": f"data:{mime_type};base64,{base64.b64encode(image_data).decode('ascii')}"}


@router.post("/manual/submissions")
async def submit_manual_payment(
    plan_id: str = Form(...),
    reference: str = Form("", max_length=128),
    screenshot: UploadFile = File(...),
    user: dict = Depends(require_user),
):
    from services.manual_payments import MAX_IMAGE_BYTES, inspect_image, payment_repo, notify_admin

    if plan_id != "pro":
        raise HTTPException(status_code=400, detail="This plan cannot be purchased here.")
    plan = next((item for item in PLANS if item["id"] == plan_id), None)
    if plan is None or plan["price"] <= 0:
        raise HTTPException(status_code=400, detail="Choose a paid plan to submit payment.")
    if user.get("role") == "guest" or str(user.get("id", "")).startswith("guest-"):
        raise HTTPException(status_code=400, detail="Create a free account before submitting payment.")
    if not settings.telegram_bot_token.strip() or not settings.telegram_admin_chat_id.strip():
        raise HTTPException(status_code=503, detail="Payment review notifications are not configured yet.")
    if await payment_repo.get_qr(plan_id) is None:
        raise HTTPException(status_code=503, detail="Payment QR is not configured yet.")

    raw = await screenshot.read(MAX_IMAGE_BYTES + 1)
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Payment screenshot must be 5 MB or smaller.")
    try:
        mime_type = inspect_image(raw, {"image/png", "image/jpeg", "image/webp"})
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    filename = (screenshot.filename or "payment-proof").replace("\\", "/").split("/")[-1][:255]
    submission_id = str(uuid.uuid4())
    created_at = time.time()
    await payment_repo.create_submission(
        submission_id=submission_id,
        user_id=user["id"],
        plan_id=plan_id,
        amount=float(plan["price"]),
        currency=plan["currency"],
        reference=reference.strip()[:128],
        mime_type=mime_type,
        filename=filename,
        image_data=raw,
        created_at=created_at,
    )
    notified = await notify_admin(
        submission_id=submission_id,
        user_email=user.get("email", ""),
        user_name=user.get("name", ""),
        plan_name=plan["name"],
        amount=float(plan["price"]),
        reference=reference.strip(),
        created_at=created_at,
        filename=filename,
        mime_type=mime_type,
        image_data=raw,
    )
    return {
        "id": submission_id,
        "status": "pending",
        "telegram_notified": notified,
    }
