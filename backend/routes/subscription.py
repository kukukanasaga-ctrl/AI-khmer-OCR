"""Subscription routes for legacy PayWay orders and manual KHQR payments.

A simple plan model: users start on the free plan with an inactive
subscription. An approved payment activates a plan for 30 days and unlocks
features such as the Documents workspace.
"""
import json
import logging
import hmac
import re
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
    from services.manual_payments import payment_repo, telegram_webhook_setup_available

    return {
        "plans": PLANS,
        "payments_enabled": settings.payway_enabled,
        "manual_payments_enabled": bool(
            telegram_webhook_setup_available()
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
    from services.manual_payments import (
        MAX_IMAGE_BYTES,
        inspect_image,
        notify_admin,
        payment_repo,
        telegram_webhook_setup_available,
    )

    if plan_id != "pro":
        raise HTTPException(status_code=400, detail="This plan cannot be purchased here.")
    plan = next((item for item in PLANS if item["id"] == plan_id), None)
    if plan is None or plan["price"] <= 0:
        raise HTTPException(status_code=400, detail="Choose a paid plan to submit payment.")
    if user.get("role") == "guest" or str(user.get("id", "")).startswith("guest-"):
        raise HTTPException(status_code=400, detail="Create a free account before submitting payment.")
    if not telegram_webhook_setup_available():
        raise HTTPException(status_code=503, detail="Telegram approval is not configured yet.")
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


@router.post("/telegram/webhook")
async def telegram_webhook(
    request: Request,
    secret_token: str = Header("", alias="X-Telegram-Bot-Api-Secret-Token"),
):
    """Apply an authorized Telegram inline-button decision to a pending payment."""
    from services.manual_payments import call_telegram_api, payment_repo

    expected_secret = settings.telegram_webhook_secret.strip()
    if (
        not expected_secret
        or not secret_token
        or not hmac.compare_digest(secret_token, expected_secret)
    ):
        raise HTTPException(status_code=401, detail="Invalid webhook secret.")

    try:
        raw_update = await request.body()
        if len(raw_update) > 64 * 1024:
            raise HTTPException(status_code=413, detail="Telegram update is too large.")
        update = json.loads(raw_update)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid Telegram update.") from exc
    callback = update.get("callback_query") if isinstance(update, dict) else None
    if not isinstance(callback, dict):
        return {"ok": True}

    callback_id = callback.get("id")
    message = callback.get("message")
    actor = callback.get("from")
    if not isinstance(message, dict) or not isinstance(actor, dict):
        return {"ok": True}
    chat = message.get("chat")
    if not isinstance(chat, dict):
        return {"ok": True}

    allowed_user_ids = {
        item.strip()
        for item in settings.telegram_admin_user_ids.split(",")
        if item.strip()
    }
    actor_id = str(actor.get("id", ""))
    message_chat_id = str(chat.get("id", ""))
    configured_chat_id = settings.telegram_admin_chat_id.strip()
    private_admin = (
        str(chat.get("type", "")) == "private"
        and message_chat_id == configured_chat_id
        and actor_id == configured_chat_id
    )
    allowed_group_admin = (
        message_chat_id == configured_chat_id
        and message_chat_id.startswith("-")
        and actor_id in allowed_user_ids
    )
    if not (private_admin or allowed_group_admin):
        if callback_id:
            await call_telegram_api(
                "answerCallbackQuery",
                data={"callback_query_id": str(callback_id), "text": "You are not authorized to review payments.", "show_alert": "true"},
            )
        return {"ok": True}

    data = callback.get("data")
    match = re.fullmatch(r"manual-payment:(approve|reject):([0-9a-fA-F-]{36})", data or "")
    if not callback_id or not match:
        return {"ok": True}
    action, submission_id = match.groups()
    try:
        submission_id = str(uuid.UUID(submission_id))
    except ValueError:
        return {"ok": True}

    decision = "approved" if action == "approve" else "rejected"
    try:
        result = await payment_repo.review(
            submission_id,
            decision=decision,
            reviewer_id=f"telegram:{actor_id}",
            note=f"{decision.title()} via Telegram",
        )
    except ValueError:
        result = None

    if result is None:
        answer = "Payment not found."
        final_status = None
    elif result.get("conflict"):
        final_status = result["status"]
        answer = f"Already {final_status}."
    else:
        final_status = decision
        answer = "Payment approved. Pro access is active." if decision == "approved" else "Payment rejected. Pro access was not granted."
        if result.get("email_status") != "sent":
            answer += " Email notification was not delivered."

    await call_telegram_api(
        "answerCallbackQuery",
        data={"callback_query_id": str(callback_id), "text": answer, "show_alert": "false"},
    )
    if final_status in ("approved", "rejected") and isinstance(chat.get("id"), (str, int)) and isinstance(message.get("message_id"), int):
        caption = str(message.get("caption") or "")
        caption = re.sub(r"\n\nStatus: (?:APPROVED|REJECTED)$", "", caption)
        caption = f"{caption}\n\nStatus: {final_status.upper()}"[-1024:]
        updated_message = await call_telegram_api(
            "editMessageCaption",
            data={
                "chat_id": message_chat_id,
                "message_id": str(message["message_id"]),
                "caption": caption,
                "reply_markup": json.dumps({"inline_keyboard": []}),
            },
        )
        if updated_message is None:
            logger.warning("Could not update the Telegram message for payment %s.", submission_id)
    return {"ok": True}
