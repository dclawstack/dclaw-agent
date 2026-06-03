"""Regression tests for the SSRF guard (app/core/ssrf.py).

Covers the two user-controlled outbound-HTTP paths that were vulnerable:
  - api_caller tool   -> app.services.tool_registry._execute_api_caller
  - workflow call_tool -> app.services.execution.call_tool
Both must refuse URLs that resolve to internal/metadata addresses (and unsafe
schemes) BEFORE making any request. Pure-logic; no DB or network needed — the
blocked cases short-circuit before any socket connect.
"""
import pytest

from app.core.ssrf import SSRFError, assert_url_safe
from app.services.execution import call_tool
from app.services.tool_registry import _execute_api_caller

pytestmark = [pytest.mark.unit]

# URLs that must always be blocked.
BLOCKED_URLS = [
    "http://169.254.169.254/latest/meta-data/",  # cloud metadata (IMDS)
    "http://localhost:6379",                      # loopback by name
    "http://127.0.0.1:8000/admin",                # loopback IPv4
    "http://10.0.0.5/internal",                   # RFC-1918
    "http://192.168.1.1/",                         # RFC-1918
    "http://172.16.0.1/",                          # RFC-1918
    "http://[::1]:5432",                          # IPv6 loopback
    "http://0.0.0.0:8080",                         # unspecified
    "file:///etc/passwd",                         # non-http scheme
    "gopher://127.0.0.1",                          # non-http scheme
    "ftp://internal.host/x",                       # non-http scheme
]

# URLs that should pass the guard (public, literal IPs to avoid DNS in CI).
ALLOWED_URLS = [
    "https://8.8.8.8/",
    "http://1.1.1.1/",
]


@pytest.mark.parametrize("url", BLOCKED_URLS)
def test_assert_url_safe_blocks_internal_and_bad_schemes(url):
    with pytest.raises(SSRFError):
        assert_url_safe(url)


@pytest.mark.parametrize("url", ALLOWED_URLS)
def test_assert_url_safe_allows_public(url):
    # Should not raise.
    assert_url_safe(url)


def test_assert_url_safe_rejects_empty_and_hostless():
    with pytest.raises(SSRFError):
        assert_url_safe("")
    with pytest.raises(SSRFError):
        assert_url_safe("http://")


@pytest.mark.asyncio
@pytest.mark.parametrize("url", BLOCKED_URLS)
async def test_api_caller_blocks_ssrf(url):
    result = await _execute_api_caller({"url": url, "method": "GET"})
    assert "error" in result
    assert "Blocked URL" in result["error"]


@pytest.mark.asyncio
@pytest.mark.parametrize("url", BLOCKED_URLS)
async def test_call_tool_blocks_ssrf(url):
    result = await call_tool({"url": url, "method": "GET"}, {})
    assert "error" in result
    assert "Blocked URL" in result["error"]
