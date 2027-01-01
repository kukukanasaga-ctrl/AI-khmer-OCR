"""SMTP email delivery for user-facing account notifications."""
import asyncio
import logging
import smtplib
import ssl
from email.headerregistry import Address
from email.message import EmailMessage
from email.utils import formataddr

from config import settings

logger = logging.getLogger("cambo.services.email")


def _send_smtp_message(message: EmailMessage) -> None:
    context = ssl.create_default_context()
    if settings.smtp_use_ssl:
        with smtplib.SMTP_SSL(
            settings.smtp_host,
            settings.smtp_port,
            timeout=20,
            context=context,
        ) as server:
            if settings.smtp_username:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(message)
    else:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as server:
            server.starttls(context=context)
            if settings.smtp_username:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(message)


async def send_payment_decision_email(
    *,
    recipient: str,
    name: str,
    decision: str,
    plan_name: str,
    amount: float,
    currency: str,
    review_note: str,
) -> str:
    """Send a payment decision email; return sent, failed, or not_configured."""
    host = settings.smtp_host.strip()
    from_email = settings.smtp_from_email.strip()
    username = settings.smtp_username.strip()
    password = settings.smtp_password
    if not host or not from_email or (username and not password):
        logger.warning("Payment decision email not sent: SMTP is not fully configured.")
        return "not_configured"

    try:
        to_address = Address(addr_spec=recipient.strip())
        from_address = Address(addr_spec=from_email)
    except ValueError:
        logger.warning("Payment decision email not sent: an email address is invalid.")
        return "failed"

    approved = decision == "approved"
    title = f"Your Sastra AI {plan_name} payment was {'approved' if approved else 'rejected'}"
    lines = [
        f"Hello {name or 'there'},",
        "",
        (
            f"Your payment for Sastra AI {plan_name} "
            f"({currency} {amount:.2f}) was {'approved' if approved else 'rejected'}."
        ),
    ]
    if approved:
        lines.extend([
            "Your Pro subscription is now active for 30 days.",
            "You can open Sastra AI to use your subscription features.",
        ])
    else:
        lines.append("Your Pro subscription was not activated.")
        if review_note:
            lines.extend(["", f"Admin note: {review_note}"])
        lines.append("If you believe this is a mistake, please contact Sastra AI support.")
    frontend_url = settings.frontend_public_url.strip().rstrip("/")
    if frontend_url:
        lines.extend(["", f"Manage your plan: {frontend_url}/#/settings/subscription"])
    lines.extend(["", "Thank you,", "Sastra AI"])

    message = EmailMessage()
    message["Subject"] = title
    message["From"] = formataddr(("Sastra AI", str(from_address)))
    message["To"] = to_address
    message.set_content("\n".join(lines))

    try:
        await asyncio.to_thread(_send_smtp_message, message)
    except (OSError, smtplib.SMTPException) as exc:
        logger.warning("Payment decision email delivery failed (%s).", type(exc).__name__)
        return "failed"
    return "sent"
