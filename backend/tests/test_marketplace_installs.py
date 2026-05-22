"""Tests for plan item 0.6 — install_count + owner_name."""
import pytest


def _agent_payload(name: str = "Public Agent") -> dict:
    return {
        "name": name,
        "description": "desc",
        "nodes": [
            {"id": "in", "type": "input", "label": "in",
             "position": {"x": 0, "y": 0}, "config": {}},
            {"id": "out", "type": "output", "label": "out",
             "position": {"x": 1, "y": 0}, "config": {}},
        ],
        "edges": [{"id": "e", "source": "in", "target": "out"}],
        "entry_node_id": "in",
    }


@pytest.mark.asyncio
async def test_install_increments_count_and_owner_name_is_display_name(client, auth_user, anon_client):
    user, token = auth_user

    a = await client.post("/api/v1/agent/agents", json=_agent_payload("MarketPub"))
    assert a.status_code == 200
    agent_id = a.json()["id"]

    # publish so it appears in the marketplace
    pub = await client.post(f"/api/v1/agent/agents/{agent_id}/publish")
    assert pub.status_code == 200

    # marketplace list is public — anon_client works
    listing = await anon_client.get("/api/v1/agent/marketplace")
    assert listing.status_code == 200
    row = next(r for r in listing.json() if r["id"] == agent_id)
    assert row["install_count"] == 0
    assert row["owner_name"] == user.display_name

    install_1 = await client.post(f"/api/v1/agent/marketplace/{agent_id}/install")
    assert install_1.status_code == 200
    assert install_1.json()["install_count"] == 1

    # idempotent for same user
    install_2 = await client.post(f"/api/v1/agent/marketplace/{agent_id}/install")
    assert install_2.json()["install_count"] == 1

    listing2 = await anon_client.get("/api/v1/agent/marketplace")
    row2 = next(r for r in listing2.json() if r["id"] == agent_id)
    assert row2["install_count"] == 1


@pytest.mark.asyncio
async def test_uninstall_decrements_count(client):
    a = await client.post("/api/v1/agent/agents", json=_agent_payload("MarketUn"))
    agent_id = a.json()["id"]
    await client.post(f"/api/v1/agent/agents/{agent_id}/publish")

    await client.post(f"/api/v1/agent/marketplace/{agent_id}/install")
    un = await client.delete(f"/api/v1/agent/marketplace/{agent_id}/install")
    assert un.status_code == 204

    listing = await client.get("/api/v1/agent/marketplace")
    row = next(r for r in listing.json() if r["id"] == agent_id)
    assert row["install_count"] == 0


@pytest.mark.asyncio
async def test_install_requires_auth(anon_client, client):
    a = await client.post("/api/v1/agent/agents", json=_agent_payload("MarketAuth"))
    agent_id = a.json()["id"]
    await client.post(f"/api/v1/agent/agents/{agent_id}/publish")

    resp = await anon_client.post(f"/api/v1/agent/marketplace/{agent_id}/install")
    assert resp.status_code == 401
