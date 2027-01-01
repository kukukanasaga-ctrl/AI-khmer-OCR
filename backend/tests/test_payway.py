"""ABA PayWay payments: signed checkout fields, callback signature, and plan activation."""
import base64
import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

import app as app_module
from config import settings
from services import auth_service, payway
from services.payway import payment_repo


def _sign(message: str, key: str) -> str:
    digest = hmac.new(key.encode(), message.encode(), hashlib.sha512).digest()
    return base64.b64encode(digest).decode()


@pytest.fixture
def client(monkeypatch, db, quiet_telemetry):
    session_maker, _engine = db
    monkeypatch.setattr(auth_service, "JWT_SECRET", "test-secret")
    monkeypatch.setattr(payment_repo, "_session_maker", session_maker)
    monkeypatch.setattr(settings, "payway_merchant_id", "ec000002")
    monkeypatch.setattr(settings, "payway_api_key", "test-api-key")
    monkeypatch.setattr(settings, "payway_env", "sandbox")
    monkeypatch.setattr(settings, "backend_public_url", "https://api.example.com")
    monkeypatch.setattr(settings, "frontend_public_url", "https://sastra.example.com")
    return TestClient(app_module.app)


def _register(client: TestClient) -> dict:
    r = client.post(
        "/api/auth/register",
        json={"name": "Dara Sok", "email": "dara@example.com", "password": "secret123"},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_purchase_fields_are_signed_in_documented_order(monkeypatch):
    monkeypatch.setattr(settings, "payway_merchant_id", "ec000002")
    monkeypatch.setattr(settings, "payway_api_key", "test-api-key")
    monkeypatch.setattr(payway, "utc_req_time", lambda: "20270101120000")

    fields = payway.build_purchase_fields(
        tran_id="sa123",
        amount=9,
        currency="USD",
        items=[{"name": "Sastra AI Pro (1 month)", "quantity": 1, "price": 9}],
        email="dara@example.com",
        return_url="https://api.example.com/api/subscription/payway/callback",
        cancel_url="https://sastra.example.com/#/settings/subscription",
        continue_success_url="https://sastra.example.com/#/settings/subscription",
    )

    assert fields["merchant_id"] == "ec000002"
    assert fields["amount"] == "9.00"
    assert fields["view_type"] == "hosted_view"
    # return_url and items travel base64-encoded.
    assert base64.b64decode(fields["return_url"]).decode() == (
        "https://api.example.com/api/subscription/payway/callback"
    )
    assert json.loads(base64.b64decode(fields["items"]))[0]["price"] == 9

    b4hash = "".join(fields.get(name, "") for name in payway.PURCHASE_HASH_FIELDS)
    assert fields["hash"] == _sign(b4hash, "test-api-key")


def test_checkout_returns_signed_fields_for_sandbox(client):
    headers = _register(client)
    r = client.post("/api/subscription/payway/checkout", json={"plan_id": "pro"}, headers=headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["tran_id"].startswith("sa") and len(body["tran_id"]) <= 20
    assert body["action_url"] == "https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase"
    assert body["fields"]["amount"] == "9.00"
    assert body["fields"]["hash"]


def test_checkout_is_unavailable_without_credentials(client, monkeypatch):
    headers = _register(client)
    monkeypatch.setattr(settings, "payway_merchant_id", "")
    plans = client.get("/api/subscription/plans").json()
    assert plans["payments_enabled"] is False
    r = client.post("/api/subscription/payway/checkout", json={"plan_id": "pro"}, headers=headers)
    assert r.status_code == 503


def test_verify_unlocks_the_plan_when_payway_says_approved(client, monkeypatch):
    headers = _register(client)
    checkout = client.post(
        "/api/subscription/payway/checkout", json={"plan_id": "pro"}, headers=headers
    ).json()

    async def approved(_tran_id, **_kwargs):
        return {
            "payment_status": "APPROVED",
            "payment_status_code": 0,
            "payment_amount": 9.0,
            "original_amount": 9.0,
            "payment_currency": "USD",
        }

    monkeypatch.setattr(payway, "check_transaction", approved)

    r = client.post(
        "/api/subscription/payway/verify",
        json={"tran_id": checkout["tran_id"]},
        headers=headers,
    )
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "paid"
    assert r.json()["subscription"]["plan"] == "pro"
    assert r.json()["subscription"]["status"] == "active"

    me = client.get("/api/auth/me", headers=headers).json()
    assert me["plan"] == "pro"
    assert me["subscription_status"] == "active"


def test_verify_does_not_unlock_while_payment_is_pending(client, monkeypatch):
    headers = _register(client)
    checkout = client.post(
        "/api/subscription/payway/checkout", json={"plan_id": "pro"}, headers=headers
    ).json()

    async def pending(_tran_id, **_kwargs):
        return {"payment_status": "PENDING", "payment_status_code": 2, "payment_amount": 0}

    monkeypatch.setattr(payway, "check_transaction", pending)

    r = client.post(
        "/api/subscription/payway/verify",
        json={"tran_id": checkout["tran_id"]},
        headers=headers,
    )
    assert r.status_code == 200
    assert r.json()["status"] == "pending"
    assert r.json()["subscription"]["plan"] == "free"

    # Another user cannot verify (or claim) someone else's order.
    other = client.post(
        "/api/auth/register",
        json={"name": "Other", "email": "other@example.com", "password": "secret123"},
    ).json()
    r = client.post(
        "/api/subscription/payway/verify",
        json={"tran_id": checkout["tran_id"]},
        headers={"Authorization": f"Bearer {other['access_token']}"},
    )
    assert r.status_code == 404


def _callback_signature(payload: dict, key: str) -> str:
    parts = []
    for name in sorted(payload):
        value = payload[name]
        if isinstance(value, bool):
            parts.append("true" if value else "false")
        elif isinstance(value, (dict, list)):
            parts.append(json.dumps(value))
        else:
            parts.append(str(value))
    return _sign("".join(parts), key)


def test_callback_rejects_a_bad_signature(client):
    r = client.post(
        "/api/subscription/payway/callback",
        content=json.dumps({"tran_id": "sa1", "status": "0"}).encode(),
        headers={"Content-Type": "application/json", "X-Payway-Hmac-Sha512": "wrong"},
    )
    assert r.status_code == 401


def test_signed_callback_unlocks_the_plan(client, monkeypatch):
    headers = _register(client)
    checkout = client.post(
        "/api/subscription/payway/checkout", json={"plan_id": "pro"}, headers=headers
    ).json()

    async def approved(_tran_id, **_kwargs):
        return {"payment_status": "APPROVED", "payment_amount": 9.0, "original_amount": 9.0}

    monkeypatch.setattr(payway, "check_transaction", approved)

    payload = {
        "tran_id": checkout["tran_id"],
        "apv": "123456",
        "status": "0",
        "original_amount": 9.0,
        "payment_amount": 9.0,
        "payment_currency": "USD",
    }
    raw = json.dumps(payload)
    r = client.post(
        "/api/subscription/payway/callback",
        content=raw.encode(),
        headers={
            "Content-Type": "application/json",
            "X-Payway-Hmac-Sha512": _callback_signature(payload, "test-api-key"),
        },
    )
    assert r.status_code == 200, r.text
    me = client.get("/api/auth/me", headers=headers).json()
    assert me["plan"] == "pro"
    assert me["subscription_status"] == "active"
