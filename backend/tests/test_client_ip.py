"""Rate-limit key: real client IP behind proxies."""
from starlette.requests import Request

from observability import client_ip


def _request(peer: str, headers: dict[str, str]) -> Request:
    return Request({
        "type": "http",
        "method": "GET",
        "path": "/",
        "client": (peer, 1234),
        "headers": [(k.lower().encode(), v.encode()) for k, v in headers.items()],
    })


def test_private_peer_uses_cf_connecting_ip():
    request = _request("10.0.0.5", {"CF-Connecting-IP": "203.0.113.7", "X-Forwarded-For": "1.2.3.4"})
    assert client_ip(request) == "203.0.113.7"


def test_private_peer_falls_back_to_x_real_ip():
    request = _request("10.0.0.5", {"X-Real-IP": "203.0.113.8"})
    assert client_ip(request) == "203.0.113.8"


def test_public_peer_ignores_proxy_headers():
    request = _request("8.8.8.8", {"CF-Connecting-IP": "203.0.113.7", "X-Real-IP": "203.0.113.8"})
    assert client_ip(request) == "8.8.8.8"
