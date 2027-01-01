"""Database records and Telegram notifications for manual subscription payments."""
import logging
import io
import json
import re
import time
import uuid
from typing import Optional
from urllib.parse import urlparse

import httpx
from PIL import Image, UnidentifiedImageError
from sqlalchemy import func, select

from config import settings

logger = logging.getLogger("cambo.services.manual_payments")

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MIME_TYPES = {
    "PNG": "image/png",
    "JPEG": "image/jpeg",
    "WEBP": "image/webp",
}


def inspect_image(raw: bytes, allowed_mime_types: set[str]) -> str:
    """Verify that an upload is a bounded raster image, not merely a renamed file."""
    try:
        image = Image.open(io.BytesIO(raw))
        image.verify()
        image = Image.open(io.BytesIO(raw))
        mime_type = MIME_TYPES.get(image.format or "")
        if image.width > 6000 or image.height > 6000:
            raise ValueError("Image dimensions must be 6000 pixels or smaller.")
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ValueError("Upload a valid PNG, JPG, or WebP image.") from exc
    if mime_type not in allowed_mime_types:
        raise ValueError("Upload a valid PNG, JPG, or WebP image.")
    return mime_type


def telegram_webhook_setup_available() -> bool:
    backend_url = urlparse(settings.backend_public_url.strip())
    chat_id = settings.telegram_admin_chat_id.strip()
    has_admin_actor = not chat_id.startswith("-") or bool(
        settings.telegram_admin_user_ids.strip()
    )
    return bool(
        settings.telegram_bot_token.strip()
        and chat_id
        and settings.telegram_webhook_secret.strip()
        and len(settings.telegram_webhook_secret.strip()) <= 256
        and re.fullmatch(r"[A-Za-z0-9_-]+", settings.telegram_webhook_secret.strip())
        and backend_url.scheme == "https"
        and backend_url.netloc
        and has_admin_actor
    )


def payment_reply_markup(submission_id: str) -> dict:
    return {
        "inline_keyboard": [[
            {
                "text": "Approve",
                "callback_data": f"manual-payment:approve:{submission_id}",
            },
            {
                "text": "Reject",
                "callback_data": f"manual-payment:reject:{submission_id}",
            },
        ]]
    }


async def call_telegram_api(method: str, *, data: dict, files: Optional[dict] = None) -> Optional[dict]:
    token = settings.telegram_bot_token.strip()
    if not token:
        return None
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                f"https://api.telegram.org/bot{token}/{method}",
                data=data,
                files=files,
            )
        response.raise_for_status()
        result = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning(
            "Telegram API call %s failed (%s).",
            method,
            type(exc).__name__,
        )
        return None
    if not isinstance(result, dict) or result.get("ok") is not True:
        logger.warning("Telegram API call %s was rejected.", method)
        return None
    return result


async def register_telegram_webhook() -> bool:
    if not telegram_webhook_setup_available():
        return False
    result = await call_telegram_api(
        "setWebhook",
        data={
            "url": f"{settings.backend_public_url.rstrip('/')}/api/subscription/telegram/webhook",
            "secret_token": settings.telegram_webhook_secret.strip(),
            "allowed_updates": json.dumps(["callback_query"]),
        },
    )
    return result is not None


class ManualPaymentRepository:
    def __init__(self, session_maker=None):
        self._session_maker = session_maker

    @property
    def session_maker(self):
        if self._session_maker is None:
            from database.session import async_session_maker
            self._session_maker = async_session_maker
        return self._session_maker

    async def get_qr(self, plan_id: str) -> Optional[tuple[str, bytes]]:
        from database.models import SubscriptionQrDB

        async with self.session_maker() as session:
            row = await session.get(SubscriptionQrDB, plan_id)
            return (row.mime_type, row.image_data) if row else None

    async def save_qr(self, plan_id: str, mime_type: str, image_data: bytes) -> None:
        from database.models import SubscriptionQrDB

        async with self.session_maker() as session:
            row = await session.get(SubscriptionQrDB, plan_id)
            if row is None:
                row = SubscriptionQrDB(plan_id=plan_id, mime_type=mime_type, image_data=image_data)
                session.add(row)
            else:
                row.mime_type = mime_type
                row.image_data = image_data
                row.updated_at = time.time()
            await session.commit()

    async def create_submission(
        self,
        *,
        submission_id: str,
        user_id: str,
        plan_id: str,
        amount: float,
        currency: str,
        reference: str,
        mime_type: str,
        filename: str,
        image_data: bytes,
        created_at: float,
    ) -> None:
        from database.models import ManualPaymentDB

        async with self.session_maker() as session:
            session.add(ManualPaymentDB(
                id=submission_id,
                user_id=user_id,
                plan_id=plan_id,
                amount=amount,
                currency=currency,
                reference=reference,
                screenshot_mime_type=mime_type,
                screenshot_filename=filename,
                screenshot_data=image_data,
                status="pending",
                created_at=created_at,
            ))
            await session.commit()

    async def list_submissions(
        self,
        *,
        status: Optional[str] = None,
        from_ts: Optional[float] = None,
        to_ts: Optional[float] = None,
        limit: Optional[int] = 200,
        offset: int = 0,
    ) -> list[dict]:
        from database.models import ManualPaymentDB, UserDB

        query = (
            select(
                ManualPaymentDB.id,
                ManualPaymentDB.user_id,
                ManualPaymentDB.plan_id,
                ManualPaymentDB.amount,
                ManualPaymentDB.currency,
                ManualPaymentDB.status,
                ManualPaymentDB.reference,
                ManualPaymentDB.screenshot_filename,
                ManualPaymentDB.created_at,
                ManualPaymentDB.reviewed_at,
                ManualPaymentDB.reviewer_id,
                ManualPaymentDB.review_note,
                UserDB.name,
                UserDB.email,
            )
            .outerjoin(UserDB, UserDB.id == ManualPaymentDB.user_id)
            .order_by(ManualPaymentDB.created_at.desc())
        )
        if status:
            query = query.where(ManualPaymentDB.status == status)
        if from_ts is not None:
            query = query.where(ManualPaymentDB.created_at >= from_ts)
        if to_ts is not None:
            query = query.where(ManualPaymentDB.created_at < to_ts)
        if limit is not None:
            query = query.limit(limit)
        if offset:
            query = query.offset(offset)
        async with self.session_maker() as session:
            rows = (await session.execute(query)).all()
        return [
            {
                "id": row.id,
                "user_id": row.user_id,
                "user_name": row.name or "",
                "user_email": row.email or "",
                "plan_id": row.plan_id,
                "amount": row.amount,
                "currency": row.currency,
                "status": row.status,
                "reference": row.reference,
                "screenshot_filename": row.screenshot_filename,
                "created_at": row.created_at,
                "reviewed_at": row.reviewed_at,
                "reviewer_id": row.reviewer_id,
                "review_note": row.review_note,
            }
            for row in rows
        ]

    async def count_submissions_by_status(self) -> dict[str, int]:
        from database.models import ManualPaymentDB

        counts = {"pending": 0, "approved": 0, "rejected": 0}
        async with self.session_maker() as session:
            rows = (
                await session.execute(
                    select(ManualPaymentDB.status, func.count())
                    .group_by(ManualPaymentDB.status)
                )
            ).all()
        for status, count in rows:
            if status in counts:
                counts[status] = int(count)
        counts["all"] = sum(counts.values())
        return counts

    async def get_screenshot(self, submission_id: str) -> Optional[tuple[str, bytes, str]]:
        from database.models import ManualPaymentDB

        async with self.session_maker() as session:
            row = await session.get(ManualPaymentDB, submission_id)
            if row is None:
                return None
            return row.screenshot_mime_type, row.screenshot_data, row.screenshot_filename

    async def review(
        self,
        submission_id: str,
        *,
        decision: str,
        reviewer_id: str,
        note: str,
    ) -> Optional[dict]:
        from database.models import ManualPaymentDB, UserDB, UserNotificationDB

        review_result = None
        email_payload = None
        async with self.session_maker() as session:
            async with session.begin():
                payment = (
                    await session.execute(
                        select(ManualPaymentDB)
                        .where(ManualPaymentDB.id == submission_id)
                        .with_for_update()
                    )
                ).scalar_one_or_none()
                if payment is None:
                    review_result = None
                elif payment.status != "pending":
                    review_result = {"conflict": True, "status": payment.status}
                else:
                    user = await session.get(UserDB, payment.user_id)
                    if user is None:
                        raise ValueError("The payment owner account no longer exists.")
                    reviewed_at = time.time()
                    review_note = note.strip()[:500]
                    title = (
                        "Pro payment approved"
                        if decision == "approved"
                        else "Pro payment not approved"
                    )
                    body = (
                        "Your Pro subscription is active for 30 days."
                        if decision == "approved"
                        else "Your Pro subscription was not activated."
                    )
                    if decision == "rejected" and review_note:
                        body = f"{body} Review note: {review_note}"
                    session.add(UserNotificationDB(
                        id=str(uuid.uuid4()),
                        user_id=payment.user_id,
                        kind=f"payment_{decision}",
                        title=title,
                        body=body,
                        related_id=payment.id,
                        created_at=reviewed_at,
                    ))
                    payment.status = decision
                    payment.reviewed_at = reviewed_at
                    payment.reviewer_id = reviewer_id
                    payment.review_note = review_note
                    if decision == "approved":
                        user.plan = payment.plan_id
                        user.subscription_status = "active"
                        user.subscription_expires_at = reviewed_at + 30 * 24 * 3600
                    review_result = {"id": payment.id, "status": decision}
                    email_payload = {
                        "recipient": user.email,
                        "name": user.name,
                        "decision": decision,
                        "plan_name": payment.plan_id.title(),
                        "amount": payment.amount,
                        "currency": payment.currency,
                        "review_note": review_note if decision == "rejected" else "",
                    }
        if review_result is None or review_result.get("conflict"):
            return review_result
        if email_payload is None:
            raise RuntimeError("Payment review completed without an email payload.")

        from services.email_service import send_payment_decision_email

        review_result["email_status"] = await send_payment_decision_email(**email_payload)
        return review_result


async def notify_admin(
    *,
    submission_id: str,
    user_email: str,
    user_name: str,
    plan_name: str,
    amount: float,
    reference: str,
    created_at: float,
    filename: str,
    mime_type: str,
    image_data: bytes,
) -> bool:
    token = settings.telegram_bot_token.strip()
    chat_id = settings.telegram_admin_chat_id.strip()
    if not token or not chat_id:
        logger.warning("Payment %s saved without Telegram notification: bot settings are missing.", submission_id)
        return False

    caption = (
        f"New Sastra AI payment proof\n"
        f"User: {user_name} ({user_email})\n"
        f"Plan: {plan_name} — USD {amount:.2f}\n"
        f"Submitted: {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime(created_at))}\n"
        f"Reference: {reference or 'Not provided'}\n"
        f"Submission ID: {submission_id}"
    )
    telegram_method = "sendDocument" if mime_type == "image/webp" else "sendPhoto"
    upload_field = "document" if mime_type == "image/webp" else "photo"
    data = {"chat_id": chat_id, "caption": caption}
    webhook_ready = (
        telegram_webhook_setup_available()
        and await register_telegram_webhook()
    )
    if webhook_ready:
        data["reply_markup"] = json.dumps(payment_reply_markup(submission_id))
    else:
        logger.warning(
            "Payment %s notification will not have approval buttons; Telegram webhook setup failed or is unavailable.",
            submission_id,
        )
    result = await call_telegram_api(
        telegram_method,
        data=data,
        files={upload_field: (filename or "payment-proof", image_data, mime_type)},
    )
    return result is not None


payment_repo = ManualPaymentRepository()
