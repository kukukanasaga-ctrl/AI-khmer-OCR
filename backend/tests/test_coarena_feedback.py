"""Coarena reply ids and thumbs up/down: POST /api/feedback -> POST /api/v1/feedback."""
import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient

import app as app_module
from config import settings
from providers import coarena_provider
from providers.coarena_provider import CoarenaProvider
from routes import chat as chat_routes
from services import auth_service, coarena_feedback


@pytest.fixture(autouse=True)
def clean_tracked_replies():
    coarena_feedback._owners.clear()
    yield
    coarena_feedback._owners.clear()


@pytest.fixture
def coarena(monkeypatch):
    """Point the Coarena provider at a test server; `requests` keeps what it sent."""
    monkeypatch.setattr(settings, "coarena_api_key", "coa_test_key")
    monkeypatch.setattr(settings, "coarena_base_url", "https://coarena.test/api/v1")
    monkeypatch.setattr(settings, "coarena_model", "gemini-3-8-flash")
    sent = []

    def handler(request):
        sent.append(request)
        return httpx.Response(200, json={
            "id": "chatcmpl-1", "model": "gemini-3-8-flash",
            "choices": [{"message": {"content": "Hello"}}],
            "usage": {"total_tokens": 5},
        })

    monkeypatch.setattr(
        coarena_provider, "_http",
        lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)),
    )
    return sent


@pytest.fixture
def client(monkeypatch, db, quiet_telemetry, coarena):
    monkeypatch.setattr(auth_service, "JWT_SECRET", "test-secret")
    return TestClient(app_module.app)


def _register(client, email):
    r = client.post("/api/auth/register", json={"name": "Tester", "email": email, "password": "secret123"})
    assert r.status_code == 200, r.text
    return r.json()["user"], {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_ask_returns_the_reply_id_and_uses_the_free_model(coarena):
    prov = CoarenaProvider()
    result = asyncio.run(prov.ask("hello"))
    assert result["answer"] == "Hello"
    assert result["coarena_request_id"] == "chatcmpl-1"
    assert prov.last_request_id == "chatcmpl-1"

    request = coarena[0]
    assert str(request.url) == "https://coarena.test/api/v1/chat/completions"
    assert request.headers["Authorization"] == "Bearer coa_test_key"
    assert json.loads(request.content)["model"] == "gemini-3-8-flash"


def test_stream_keeps_the_request_id_from_the_response_header(monkeypatch):
    monkeypatch.setattr(settings, "coarena_api_key", "coa_test_key")
    monkeypatch.setattr(settings, "coarena_base_url", "https://coarena.test/api/v1")
    sse = (
        'data: {"id": "chatcmpl-2", "choices": [{"delta": {"content": "Hi"}}]}\n\n'
        'data: {"choices": [{"delta": {"content": " there"}}]}\n\n'
        "data: [DONE]\n\n"
    )

    def handler(request):
        return httpx.Response(200, headers={"x-coarena-request-id": "chatcmpl-2"}, content=sse.encode())

    monkeypatch.setattr(
        coarena_provider, "_http",
        lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)),
    )

    async def collect():
        prov = CoarenaProvider()
        chunks = [chunk async for chunk in prov.ask_stream("hello")]
        return chunks, prov.last_request_id

    chunks, request_id = asyncio.run(collect())
    assert chunks == ["Hi", " there"]
    assert request_id == "chatcmpl-2"


def test_feedback_is_forwarded_to_coarena_and_can_be_removed(client, monkeypatch):
    _, alice = _register(client, "alice@example.com")
    coarena_feedback.register("chatcmpl-1", "alice@example.com")

    sent = []
    monkeypatch.setattr(settings, "coarena_api_key", "coa_test_key")
    monkeypatch.setattr(settings, "coarena_base_url", "https://coarena.test/api/v1")

    def handler(request):
        sent.append(request)
        return httpx.Response(200, json={"request_id": "chatcmpl-1", "rating": "good"})

    monkeypatch.setattr(
        coarena_feedback, "_http",
        lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)),
    )

    r = client.post("/api/feedback", json={"request_id": "chatcmpl-1", "rating": "up"}, headers=alice)
    assert r.status_code == 200, r.text
    request = sent[0]
    assert str(request.url) == "https://coarena.test/api/v1/feedback"
    assert request.headers["Authorization"] == "Bearer coa_test_key"
    assert json.loads(request.content) == {"request_id": "chatcmpl-1", "rating": "up"}

    # Rating again with null takes the rating away.
    r = client.post("/api/feedback", json={"request_id": "chatcmpl-1", "rating": None}, headers=alice)
    assert r.status_code == 200, r.text
    assert json.loads(sent[1].content) == {"request_id": "chatcmpl-1", "rating": None}

    # The removed reply is no longer tracked.
    assert coarena_feedback.owner("chatcmpl-1") is None
    r = client.post("/api/feedback", json={"request_id": "chatcmpl-1", "rating": "up"}, headers=alice)
    assert r.status_code == 404


def test_a_user_cannot_rate_another_users_reply(client):
    _, alice = _register(client, "alice@example.com")
    _, bob = _register(client, "bob@example.com")
    coarena_feedback.register("chatcmpl-3", "alice@example.com")

    r = client.post("/api/feedback", json={"request_id": "chatcmpl-3", "rating": "down"}, headers=bob)
    assert r.status_code == 404
    assert coarena_feedback.owner("chatcmpl-3") == "alice@example.com"


def test_stream_done_event_carries_the_coarena_reply_id(client, monkeypatch):
    _, alice = _register(client, "alice@example.com")
    coarena_prov = chat_routes.provider_manager.factory.get("coarena")

    async def fake_stream(*args, **kwargs):
        coarena_prov.last_request_id = "chatcmpl-9"
        yield "Hello"

    monkeypatch.setattr(chat_routes.provider_manager, "ask_stream", fake_stream)

    r = client.post("/api/chat/stream", json={"message": "hi", "provider": "coarena"}, headers=alice)
    assert r.status_code == 200, r.text
    events = [json.loads(line[6:]) for line in r.text.splitlines() if line.startswith("data: ")]
    done = [event for event in events if event.get("done")][0]
    assert done["coarena_request_id"] == "chatcmpl-9"
    assert coarena_feedback.owner("chatcmpl-9") == "alice@example.com"
