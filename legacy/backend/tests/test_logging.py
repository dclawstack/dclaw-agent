"""Tests for plan item 0.7 — structured logging."""
import json

import pytest
import structlog

from app.core.logging import configure_logging, get_logger

pytestmark = pytest.mark.unit


def test_log_renders_json_with_required_fields(capsys):
    configure_logging()
    log = get_logger("test")
    structlog.contextvars.bind_contextvars(request_id="abc-123")
    log.info("smoke_test", extra="value")
    captured = capsys.readouterr().out.strip().splitlines()
    assert captured, "expected at least one log line on stdout"
    parsed = json.loads(captured[-1])
    assert parsed["event"] == "smoke_test"
    assert parsed["level"] == "info"
    assert parsed["request_id"] == "abc-123"
    assert parsed["extra"] == "value"
    assert "timestamp" in parsed
    structlog.contextvars.clear_contextvars()
