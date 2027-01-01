import asyncio
import csv
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import app as app_module
from config import settings
from services import auth_service
from services.manual_payments import payment_repo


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
    monkeypatch.setattr(settings, "telegram_bot_token", "test-bot-token")
    monkeypatch.setattr(settings, "telegram_admin_chat_id", "test-chat-id")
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

    duplicate = client.post(
        f"/api/admin/payments/{payment['id']}/decision",
        headers=admin,
        json={"decision": "rejected"},
    )
    assert duplicate.status_code == 409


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
