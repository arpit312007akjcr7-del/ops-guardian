"""Integration checks for a fresh, seeded demo database."""

import os
import subprocess
import sys
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app.main import app, settings


@pytest.fixture(scope="module")
def client():
    assert settings.app_env != "production"
    with TestClient(app) as session:
        yield session


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_bad_login(client):
    result = client.post(
        "/auth/login", json={"email": "admin@example.com", "password": "wrong"}
    )
    assert result.status_code == 401
    assert (
        client.get("/auth/me", headers={"Authorization": "Bearer forged"}).status_code
        == 401
    )


@pytest.mark.parametrize("role", ["requester", "approver", "admin"])
def test_roles(client, role):
    login = client.post(
        "/auth/login",
        json={"email": role + "@example.com", "password": "Demo-" + role + "-2026!"},
    )
    headers = {"Authorization": "Bearer " + login.json()["access_token"]}
    profile = client.get("/auth/me", headers=headers).json()
    assert profile["role"] == role and "password_hash" not in profile
    data = {
        "name": "Integration Test",
        "email": str(uuid4()) + "@example.com",
        "password": str(uuid4()),
        "role": "requester",
    }
    result = client.post("/auth/register", json=data, headers=headers)
    if role == "admin":
        assert result.status_code == 201 and "password" not in result.text
        assert (
            client.post("/auth/register", json=data, headers=headers).status_code == 409
        )

        async def cleanup():
            from app.db import engine

            async with engine.begin() as db:
                await db.execute(
                    text("DELETE FROM users WHERE email=:email"),
                    {"email": data["email"]},
                )

        client.portal.call(cleanup)
    else:
        assert result.status_code == 403


def test_no_password_echo(client):
    result = client.post(
        "/auth/login", json={"email": "bad", "password": "private-value"}
    )
    assert result.status_code == 422 and "private-value" not in result.text


def test_missing_settings():
    env = dict(os.environ, DATABASE_URL="invalid", JWT_SECRET="short")
    result = subprocess.run(
        [sys.executable, "-c", "import app.config"],
        env=env,
        capture_output=True,
        text=True,
    )
    assert result.returncode and all(
        key in result.stderr for key in ("DATABASE_URL", "JWT_SECRET")
    )
    assert "input_value" not in result.stderr


@pytest.mark.asyncio
async def test_database():
    # Separate pool for pytest's event loop.
    from sqlalchemy.ext.asyncio import create_async_engine

    db = create_async_engine(settings.database_url.get_secret_value())
    async with db.connect() as conn:
        names = (
            "users vendors vendor_bank_history budgets invoices payments incidents service_logs "
            "github_fixtures agent_runs run_steps approvals audit_log policy_settings schema_migrations"
        ).split()
        private = (await conn.execute(text("""
            SELECT tablename FROM pg_tables t WHERE schemaname='public' AND rowsecurity
            AND NOT EXISTS (SELECT FROM pg_policies p WHERE p.schemaname=t.schemaname
                            AND p.tablename=t.tablename)
        """))).scalars().all()
        assert set(names) <= set(private)
        counts = (await conn.execute(text("""
            SELECT (SELECT count(*) FROM vendors),(SELECT count(*) FROM budgets),
                   (SELECT count(*) FROM invoices),(SELECT count(*) FROM service_logs),
                   (SELECT count(*) FROM github_fixtures),(SELECT count(*) FROM payments)
        """))).one()
        assert tuple(counts) == (8, 4, 15, 45, 4, 2)
        for sql in (
            "UPDATE audit_log SET hash=hash WHERE false",
            "DELETE FROM audit_log WHERE false",
        ):
            with pytest.raises(DBAPIError, match="append-only"):
                await conn.execute(text(sql))
            await conn.rollback()
    await db.dispose()
