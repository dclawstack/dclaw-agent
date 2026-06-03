import os
from pathlib import Path

from pydantic_settings import BaseSettings

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_SQLITE_PATH = REPO_ROOT / "dclaw_agent.db"


def _default_database_url() -> str:
    """Default to a local SQLite file so devs can boot without Docker.

    Production / Docker should set DATABASE_URL explicitly to Postgres.
    """
    if env_url := os.environ.get("DATABASE_URL"):
        return env_url
    return f"sqlite+aiosqlite:///{DEFAULT_SQLITE_PATH}"


class Settings(BaseSettings):
    database_url: str = _default_database_url()
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "llama3"

    # Security feature flags — default OFF (fail-closed). Enable explicitly only
    # in environments where the risk is understood (e.g. an isolated demo box).
    #   DEMO_ENABLED=true           -> exposes the unauthenticated demo seed/clear
    #                                  endpoints (they wipe data + mint a token).
    #   CODE_EXECUTOR_ENABLED=true  -> enables the code_executor builtin tool,
    #                                  which runs arbitrary Python (RCE). Only turn
    #                                  on behind a hardened sandbox.
    demo_enabled: bool = False
    code_executor_enabled: bool = False

    # Explicit CORS allowlist — never "*" together with credentials. Override via
    # the CORS_ORIGINS env var (comma/JSON list) per environment.
    cors_origins: list[str] = ["http://localhost:3000"]

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    class Config:
        env_file = ".env"


settings = Settings()
