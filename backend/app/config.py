from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        hide_input_in_errors=True,
        env_ignore_empty=True,
    )
    app_env: Literal["development", "test", "production"]
    port: int = Field(ge=1, le=65535)
    frontend_url: str
    cors_origins: str
    database_url: SecretStr
    jwt_secret: SecretStr = Field(min_length=32)
    jwt_algorithm: Literal["HS256"]
    jwt_expires_minutes: int = Field(gt=0)
    google_api_key: SecretStr | None = None
    google_genai_use_vertexai: bool = False
    gemini_model: str
    gemini_model_reviewer: str
    github_token: SecretStr | None = None
    github_demo_repo: str
    exchange_api_url: str
    base_currency: Literal["INR"]
    max_agent_iterations: int = Field(gt=0)
    max_tool_calls_per_run: int = Field(gt=0)
    review_loop_max: int = Field(gt=0)
    low_risk_max: int = Field(ge=0)
    medium_risk_max: int = Field(gt=0)
    confidence_threshold: float = Field(ge=0, le=1)
    duplicate_window_days: int = Field(gt=0)

    @field_validator("database_url")
    @classmethod
    def check_db(cls, value):
        try:
            url = make_url(value.get_secret_value())
            if (
                url.drivername == "postgresql+asyncpg"
                and url.host
                and url.database
                and "PROJECT_REF" not in url.username
            ):
                return value
        except Exception:
            pass
        raise ValueError("Use a complete postgresql+asyncpg session pooler URL")

    @field_validator("cors_origins", "frontend_url")
    @classmethod
    def check_origins(cls, value):
        from urllib.parse import urlsplit

        for origin in value.split(","):
            u = urlsplit(origin.strip())
            if (
                u.scheme not in ("http", "https")
                or not u.hostname
                or "*" in origin
                or u.path
                or u.query
                or u.fragment
            ):
                raise ValueError("Use explicit web origins without trailing slashes")
        return value


try:
    settings = Settings()
except ValidationError as error:
    details = [f"{e['loc'][0].upper()} — {e['msg']}" for e in error.errors()]
    raise RuntimeError("Check backend/.env\n" + "\n".join(details)) from None
