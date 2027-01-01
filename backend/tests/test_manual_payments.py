import asyncio
import csv
import io
import json
import smtplib

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import app as app_module
from config import settings
from services import auth_service
from services import email_service
from services.manual_payments import notify_admin, payment_repo
from services.notification_service import notification_repo


def _image_bytes() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (24, 24), "white").save(buffer, format="PNG")
    return buffer.getvalue()


def _register(client: TestClient, email: str) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"name": "Test Buyer", "email": email, "password": "secret123"},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def manual_client(db, monkeypatch, quiet_telemetry):
    session_maker, _engine = db
    monkeypatch.setattr(auth_service, "JWT_SECRET", "test-secret")
    monkeypatch.setattr(payment_repo, "_session_maker", session_maker)
    monkeypatch.setattr(notification_repo, "_session_maker", session_maker)
    monkeypatch.setattr(settings, "telegram_bot_token", "test-bot-token")
    monkeypatch.setattr(settings, "telegram_admin_chat_id", "12345")
    monkeypatch.setattr(settings, "telegram_admin_user_ids", "")
    monkeypatch.setattr(settings, "telegram_webhook_secret", "test-webhook-secret")
    monkeypatch.setattr(settings, "backend_public_url", "https://api.example.com")
    client = TestClient(app_module.app)
    return client, session_maker, monkeypatch


def test_manual_payment_requires_qr_and_notifies_admin(manual_client):
    client, _session_maker, monkeypatch = manual_client
    buyer = _register(client, "buyer@example.com")
    admin = _register(client, "admin@example.com")
    admin_user = client.get("/api/auth/me", headers=admin).json()
    asyncio.run(auth_service.user_repo.update_user(admin_user["id"], {"role": "admin"}))

    async def notified(**_kwargs):
        return True

    monkeypatch.setattr("services.manual_payments.notify_admin", notified)
    png = _image_bytes()
    qr_response = client.put(
        "/api/admin/payments/qr/pro",
        headers=admin,
        files={"file": ("pro.png", png, "image/png")},
    )
    assert qr_response.status_code == 200, qr_response.text
    assert client.get("/api/subscription/plans").json()["manual_payments_enabled"] is True

    submitted = client.post(
        "/api/subscription/manual/submissions",
        headers=buyer,
        data={"plan_id": "pro", "reference": "ABA-123"},
        files={"screenshot": ("receipt.png", png, "image/png")},
    )
    assert submitted.status_code == 200, submitted.text
    payment = submitted.json()
    assert payment["status"] == "pending"
    assert payment["telegram_notified"] is True

    rows = client.get("/api/admin/payments?status=pending", headers=admin)
    assert rows.status_code == 200
    assert len(rows.json()) == 1
    assert rows.json()[0]["reference"] == "ABA-123"
    assert client.get("/api/admin/payments").status_code == 403

    image = client.get(f"/api/admin/payments/{payment['id']}/screenshot", headers=admin)
    assert image.status_code == 200
    assert image.headers["content-type"] == "image/png"
    assert image.content == png
    assert client.get(f"/api/admin/payments/{payment['id']}/screenshot", headers=buyer).status_code == 403

    exported = client.get("/api/admin/payments/export.csv?status=pending", headers=admin)
    assert exported.status_code == 200
    assert len(list(csv.DictReader(io.StringIO(exported.text.lstrip("\ufeff"))))) == 1

    approved = client.post(
        f"/api/admin/payments/{payment['id']}/decision",
        headers=admin,
        json={"decision": "approved"},
    )
    assert approved.status_code == 200, approved.text
    me = client.get("/api/auth/me", headers=buyer).json()
    assert me["plan"] == "pro"
    assert me["subscription_status"] == "active"
    counts = client.get("/api/admin/payments/counts", headers=admin)
    assert counts.status_code == 200, counts.text
    assert counts.json() == {"pending": 0, "approved": 1, "rejected": 0, "all": 1}

    duplicate = client.post(
        f"/api/admin/payments/{payment['id']}/decision",
        headers=admin,
        json={"decision": "rejected"},
    )
    assert duplicate.status_code == 409


@pytest.mark.parametrize("decision", ["approved", "rejected"])
def test_payment_review_saves_owner_notification_and_reports_email(
    manual_client,
    monkeypatch,
    decision,
):
    client, _session_maker, _monkeypatch = manual_client
    buyer = _register(client, "notified-buyer@example.com")
    admin = _register(client, "notifier-admin@example.com")
    admin_user = client.get("/api/auth/me", headers=admin).json()
    asyncio.run(auth_service.user_repo.update_user(admin_user["id"], {"role": "admin"}))

    async def notified(**_kwargs):
        return True

    email_calls = []

    async def send_email(**kwargs):
        email_calls.append(kwargs)
        return "sent"

    monkeypatch.setattr("services.manual_payments.notify_admin", notified)
    monkeypatch.setattr("services.email_service.send_payment_decision_email", send_email)
    png = _image_bytes()
    uploaded_qr = client.put(
        "/api/admin/payments/qr/pro",
        headers=admin,
        files={"file": ("pro.png", png, "image/png")},
    )
    assert uploaded_qr.status_code == 200, uploaded_qr.text
    submitted = client.post(
        "/api/subscription/manual/submissions",
        headers=buyer,
        data={"plan_id": "pro", "reference": "NOTIFY-123"},
        files={"screenshot": ("receipt.png", png, "image/png")},
    )
    assert submitted.status_code == 200, submitted.text

    response = client.post(
        f"/api/admin/payments/{submitted.json()['id']}/decision",
        headers=admin,
        json={
            "decision": decision,
            "note": "Receipt reference does not match." if decision == "rejected" else "",
        },
    )
    assert response.status_code == 200, response.text
    assert response.json()["email_status"] == "sent"
    assert email_calls[0]["recipient"] == "notified-buyer@example.com"
    assert email_calls[0]["decision"] == decision

    buyer_notifications = client.get("/api/notifications", headers=buyer)
    assert buyer_notifications.status_code == 200, buyer_notifications.text
    assert buyer_notifications.json()["unread_count"] == 1
    notification = buyer_notifications.json()["notifications"][0]
    assert notification["kind"] == f"payment_{decision}"
    assert notification["related_id"] == submitted.json()["id"]
    if decision == "approved":
        assert "active for 30 days" in notification["body"]
    else:
        assert "not activated" in notification["body"]
        assert "Receipt reference does not match" in email_calls[0]["review_note"]
    assert client.get("/api/notifications", headers=admin).json()["notifications"] == []

    not_owner = client.patch(
        f"/api/notifications/{notification['id']}/read",
        headers=admin,
    )
    assert not_owner.status_code == 404
    marked_read = client.patch(
        f"/api/notifications/{notification['id']}/read",
        headers=buyer,
    )
    assert marked_read.status_code == 200
    assert client.get("/api/notifications", headers=buyer).json()["unread_count"] == 0


def test_smtp_delivery_reports_sent_or_failed(monkeypatch):
    monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(settings, "smtp_port", 587)
    monkeypatch.setattr(settings, "smtp_username", "mailer")
    monkeypatch.setattr(settings, "smtp_password", "password")
    monkeypatch.setattr(settings, "smtp_from_email", "notifications@example.com")
    monkeypatch.setattr(settings, "smtp_use_ssl", False)
    sent_messages = []
    monkeypatch.setattr(email_service, "_send_smtp_message", sent_messages.append)

    status = asyncio.run(email_service.send_payment_decision_email(
        recipient="buyer@example.com",
        name="Test Buyer",
        decision="approved",
        plan_name="Pro",
        amount=9,
        currency="USD",
        review_note="",
    ))
    assert status == "sent"
    assert sent_messages[0]["To"] == "buyer@example.com"
    assert "approved" in sent_messages[0].get_content()

    def fail_delivery(_message):
        raise smtplib.SMTPException("SMTP unavailable")

    monkeypatch.setattr(email_service, "_send_smtp_message", fail_delivery)
    status = asyncio.run(email_service.send_payment_decision_email(
        recipient="buyer@example.com",
        name="Test Buyer",
        decision="rejected",
        plan_name="Pro",
        amount=9,
        currency="USD",
        review_note="Reference could not be verified.",
    ))
    assert status == "failed"


def test_payment_screenshot_rejects_invalid_upload(manual_client):
    client, _session_maker, _monkeypatch = manual_client
    buyer = _register(client, "buyer@example.com")
    admin = _register(client, "admin@example.com")
    admin_user = client.get("/api/auth/me", headers=admin).json()
    asyncio.run(auth_service.user_repo.update_user(admin_user["id"], {"role": "admin"}))
    qr = client.put(
        "/api/admin/payments/qr/pro",
        headers=admin,
        files={"file": ("pro.png", _image_bytes(), "image/png")},
    )
    assert qr.status_code == 200, qr.text
    response = client.post(
        "/api/subscription/manual/submissions",
        headers=buyer,
        data={"plan_id": "pro"},
        files={"screenshot": ("receipt.png", b"not an image", "image/png")},
    )
    assert response.status_code == 400


def test_payment_notification_includes_telegram_approval_buttons(manual_client, monkeypatch):
    _client, _session_maker, _monkeypatch = manual_client
    captured = {}

    async def send(method, *, data, files=None):
        captured["method"] = method
        captured["data"] = data
        captured["files"] = files
        return {"ok": True}

    async def webhook_ready():
        return True

    monkeypatch.setattr("services.manual_payments.call_telegram_api", send)
    monkeypatch.setattr("services.manual_payments.register_telegram_webhook", webhook_ready)
    notified = asyncio.run(notify_admin(
        submission_id="a7485e23-0345-421a-807e-e6052a894f4d",
        user_email="buyer@example.com",
        user_name="Test Buyer",
        plan_name="Pro",
        amount=9,
        reference="ABA-123",
        created_at=0,
        filename="receipt.png",
        mime_type="image/png",
        image_data=_image_bytes(),
    ))

    assert notified is True
    assert captured["method"] == "sendPhoto"
    buttons = json.loads(captured["data"]["reply_markup"])["inline_keyboard"][0]
    assert [button["text"] for button in buttons] == ["Approve", "Reject"]
    assert buttons[0]["callback_data"] == "manual-payment:approve:a7485e23-0345-421a-807e-e6052a894f4d"
    assert buttons[1]["callback_data"] == "manual-payment:reject:a7485e23-0345-421a-807e-e6052a894f4d"


@pytest.mark.parametrize(
    ("action", "expected_payment_status", "expected_plan", "expected_subscription_status"),
    [
        ("approve", "approved", "pro", "active"),
        ("reject", "rejected", "free", "inactive"),
    ],
)
def test_telegram_payment_decision_controls_pro_access(
    manual_client,
    monkeypatch,
    action,
    expected_payment_status,
    expected_plan,
    expected_subscription_status,
):
    client, _session_maker, _monkeypatch = manual_client
    buyer = _register(client, f"{action}@example.com")
    png = _image_bytes()
    admin = _register(client, "admin@example.com")
    admin_user = client.get("/api/auth/me", headers=admin).json()
    asyncio.run(auth_service.user_repo.update_user(admin_user["id"], {"role": "admin"}))
    qr = client.put(
        "/api/admin/payments/qr/pro",
        headers=admin,
        files={"file": ("pro.png", png, "image/png")},
    )
    assert qr.status_code == 200, qr.text
    monkeypatch.setattr("services.manual_payments.notify_admin", _async_true)
    submitted = client.post(
        "/api/subscription/manual/submissions",
        headers=buyer,
        data={"plan_id": "pro"},
        files={"screenshot": ("receipt.png", png, "image/png")},
    )
    assert submitted.status_code == 200, submitted.text
    submission_id = submitted.json()["id"]

    telegram_calls = []

    async def telegram_api(method, *, data, files=None):
        telegram_calls.append((method, data))
        return {"ok": True}

    monkeypatch.setattr("services.manual_payments.call_telegram_api", telegram_api)
    response = client.post(
        "/api/subscription/telegram/webhook",
        headers={"X-Telegram-Bot-Api-Secret-Token": "test-webhook-secret"},
        json={
            "callback_query": {
                "id": "callback-1",
                "from": {"id": 12345},
                "message": {
                    "message_id": 7,
                    "caption": "New Sastra AI payment proof",
                    "chat": {"id": 12345, "type": "private"},
                },
                "data": f"manual-payment:{action}:{submission_id}",
            }
        },
    )
    assert response.status_code == 200, response.text
    assert [method for method, _data in telegram_calls] == ["answerCallbackQuery", "editMessageCaption"]
    payment = (await_payment_rows())
    matching = next(item for item in payment if item["id"] == submission_id)
    assert matching["status"] == expected_payment_status

    profile = client.get("/api/auth/me", headers=buyer).json()
    assert profile["plan"] == expected_plan
    assert profile["subscription_status"] == expected_subscription_status
    user_notifications = client.get("/api/notifications", headers=buyer).json()
    assert user_notifications["unread_count"] == 1
    assert user_notifications["notifications"][0]["kind"] == f"payment_{expected_payment_status}"


def test_telegram_webhook_requires_secret_and_approved_admin(manual_client, monkeypatch):
    client, _session_maker, _monkeypatch = manual_client
    buyer = _register(client, "buyer@example.com")
    admin = _register(client, "admin@example.com")
    admin_user = client.get("/api/auth/me", headers=admin).json()
    asyncio.run(auth_service.user_repo.update_user(admin_user["id"], {"role": "admin"}))
    png = _image_bytes()
    uploaded = client.put(
        "/api/admin/payments/qr/pro",
        headers=admin,
        files={"file": ("pro.png", png, "image/png")},
    )
    assert uploaded.status_code == 200, uploaded.text
    monkeypatch.setattr("services.manual_payments.notify_admin", _async_true)
    submitted = client.post(
        "/api/subscription/manual/submissions",
        headers=buyer,
        data={"plan_id": "pro"},
        files={"screenshot": ("receipt.png", png, "image/png")},
    )
    assert submitted.status_code == 200, submitted.text
    submission_id = submitted.json()["id"]

    invalid_secret = client.post(
        "/api/subscription/telegram/webhook",
        headers={"X-Telegram-Bot-Api-Secret-Token": "wrong"},
        json={},
    )
    assert invalid_secret.status_code == 401

    async def answer_only(method, *, data, files=None):
        assert method == "answerCallbackQuery"
        return {"ok": True}

    monkeypatch.setattr("services.manual_payments.call_telegram_api", answer_only)
    unauthorized_actor = client.post(
        "/api/subscription/telegram/webhook",
        headers={"X-Telegram-Bot-Api-Secret-Token": "test-webhook-secret"},
        json={
            "callback_query": {
                "id": "callback-unauthorized",
                "from": {"id": 99999},
                "message": {
                    "message_id": 7,
                    "caption": "New Sastra AI payment proof",
                    "chat": {"id": 12345, "type": "private"},
                },
                "data": f"manual-payment:approve:{submission_id}",
            }
        },
    )
    assert unauthorized_actor.status_code == 200
    record = next(item for item in await_payment_rows() if item["id"] == submission_id)
    assert record["status"] == "pending"
    profile = client.get("/api/auth/me", headers=buyer).json()
    assert profile["plan"] == "free"
    assert profile["subscription_status"] == "inactive"


async def _async_true(**_kwargs):
    return True


def await_payment_rows():
    return asyncio.run(payment_repo.list_submissions(limit=None))
