"""Async Redis cache helper.

A thin wrapper around ``redis.asyncio`` that degrades gracefully: if Redis is
unreachable (or ``REDIS_URL`` is unset), every operation becomes a no-op so the
application keeps working without a cache.
"""
from __future__ import annotations

import os
from typing import Optional

from app.core.logging import get_logger

log = get_logger(__name__)

try:  # redis is an optional dependency
    from redis import asyncio as aioredis
except Exception:  # pragma: no cover — import guard
    aioredis = None  # type: ignore[assignment]

_REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")

_client: "Optional[aioredis.Redis]" = None


def _get_client() -> "Optional[aioredis.Redis]":
    global _client
    if aioredis is None:
        return None
    if _client is None:
        try:
            _client = aioredis.from_url(
                _REDIS_URL, encoding="utf-8", decode_responses=True
            )
        except Exception:  # pragma: no cover — connection setup failure
            log.warning("cache_client_init_failed")
            return None
    return _client


async def cache_get(key: str) -> Optional[str]:
    """Return the cached value for ``key`` or ``None`` (also if Redis is down)."""
    client = _get_client()
    if client is None:
        return None
    try:
        return await client.get(key)
    except Exception:
        log.warning("cache_get_failed", key=key)
        return None


async def cache_set(key: str, value: str, ttl: int = 30) -> bool:
    """Set ``key`` to ``value`` with a TTL (seconds). No-op if Redis is down."""
    client = _get_client()
    if client is None:
        return False
    try:
        await client.set(key, value, ex=ttl)
        return True
    except Exception:
        log.warning("cache_set_failed", key=key)
        return False


async def close_cache() -> None:
    """Close the shared Redis connection, if any."""
    global _client
    if _client is not None:
        try:
            await _client.aclose()
        except Exception:  # pragma: no cover
            pass
        _client = None
