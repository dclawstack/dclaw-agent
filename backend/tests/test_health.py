"""Tests for plan item 0.8 — deep healthcheck."""
import pytest


@pytest.mark.asyncio
async def test_health_check(client):
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_liveness_always_ok(anon_client):
    resp = await anon_client.get("/health/live")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_readiness_reports_deps(anon_client):
    resp = await anon_client.get("/health/ready")
    body = resp.json()
    assert resp.status_code in (200, 503)
    assert "deps" in body
    assert "db" in body["deps"]
    assert "ollama" in body["deps"]
    # Each dep reports a known status keyword
    assert body["deps"]["db"]["status"] in {"ok", "down"}


@pytest.mark.asyncio
async def test_readiness_503_when_db_down(anon_client, monkeypatch):
    from app.api.routes import health as health_mod

    async def _down():
        return "down", "simulated outage"

    monkeypatch.setattr(health_mod, "_check_db", _down)
    resp = await anon_client.get("/health/ready")
    assert resp.status_code == 503
    body = resp.json()
    assert body["status"] == "degraded"
    assert body["deps"]["db"]["status"] == "down"
