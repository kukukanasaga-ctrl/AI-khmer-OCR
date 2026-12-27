"""Google sign-in: verify the ID token, then sign in or create the account."""
import pytest
from fastapi.testclient import TestClient

import app as app_module
from config import settings
from routes import auth as auth_routes
from services import auth_service

CLIENT_ID = "test-client-id.apps.googleusercontent.com"


class _FakeResponse:
    def __init__(self, status_code: int, payload: dict):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


class _FakeAsyncClient:
    def __init__(self, response: _FakeResponse):
        self._response = response

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def get(self, url, params=None):
        return self._response


@pytest.fixture
def client(monkeypatch, db, quiet_telemetry):
    monkeypatch.setattr(auth_service, "JWT_SECRET", "test-secret")
    monkeypatch.setattr(settings, "google_client_id", CLIENT_ID)
    return TestClient(app_module.app)


def _mock_google(monkeypatch, payload: dict, status: int = 200):
    def factory(*args, **kwargs):
        return _FakeAsyncClient(_FakeResponse(status, payload))

    monkeypatch.setattr(auth_routes.httpx, "AsyncClient", factory)


def _google_payload(email="google.user@example.com", **overrides):
    payload = {
        "aud": CLIENT_ID,
        "iss": "https://accounts.google.com",
        "email": email,
        "email_verified": "true",
        "name": "Google User",
        "picture": "https://example.com/picture.png",
    }
    payload.update(overrides)
    return payload


def test_google_signup_creates_account_and_signs_in(client, monkeypatch):
    _mock_google(monkeypatch, _google_payload())

    r = client.post("/api/auth/google", json={"credential": "valid-google-credential"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["email"] == "google.user@example.com"
    assert body["user"]["name"] == "Google User"
    assert body["user"]["avatar"] == "https://example.com/picture.png"

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200
    assert me.json()["email"] == "google.user@example.com"

    # A second sign-in reuses the same account instead of creating another one.
    again = client.post("/api/auth/google", json={"credential": "valid-google-credential"})
    assert again.status_code == 200
    assert again.json()["user"]["id"] == body["user"]["id"]


def test_google_token_for_another_app_is_rejected(client, monkeypatch):
    _mock_google(monkeypatch, _google_payload(aud="other-app.apps.googleusercontent.com"))
    r = client.post("/api/auth/google", json={"credential": "valid-google-credential"})
    assert r.status_code == 401


def test_google_token_rejected_by_google_is_rejected(client, monkeypatch):
    _mock_google(monkeypatch, {"error": "invalid_token"}, status=400)
    r = client.post("/api/auth/google", json={"credential": "bad-google-credential"})
    assert r.status_code == 401


def test_google_login_is_unavailable_without_a_client_id(client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "")
    r = client.post("/api/auth/google", json={"credential": "valid-google-credential"})
    assert r.status_code == 503
