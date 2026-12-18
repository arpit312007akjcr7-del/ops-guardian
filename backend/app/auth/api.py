from datetime import datetime, timedelta, timezone
from typing import Literal

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field, SecretStr, field_validator
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool

from app.config import settings
from app.db import engine

router = APIRouter(prefix="/auth")
limiter = Limiter(key_func=get_remote_address)
Role = Literal["requester", "approver", "admin"]
# Equalize bcrypt work for unknown accounts.
DUMMY = bcrypt.hashpw(b"unknown", bcrypt.gensalt())


class Login(BaseModel, extra="forbid"):
    email: EmailStr
    password: SecretStr

    @field_validator("password")
    @classmethod
    def password_length(cls, value):
        if not 1 <= len(value.get_secret_value().encode()) <= 72:
            raise ValueError("Password must contain 1 to 72 UTF-8 bytes")
        return value


class Registration(Login):
    password: SecretStr = Field(min_length=12)
    name: str = Field(min_length=1, max_length=100, pattern=r"\S")
    role: Role


class User(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: Role


class Token(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


@router.post("/login")
@limiter.limit("10/minute")
async def login(request: Request, body: Login) -> Token:
    async with engine.connect() as db:
        row = (
            await db.execute(
                text("SELECT id,password_hash FROM users WHERE email=:email"),
                {"email": body.email.lower()},
            )
        ).first()
    valid = await run_in_threadpool(
        bcrypt.checkpw,
        body.password.get_secret_value().encode(),
        row.password_hash.encode() if row else DUMMY,
    )
    if not row or not valid:
        raise HTTPException(401, "Invalid email or password")
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(row.id),
        "iat": now,
        "exp": now + timedelta(minutes=settings.jwt_expires_minutes),
    }
    return Token(
        access_token=jwt.encode(
            payload,
            settings.jwt_secret.get_secret_value(),
            algorithm=settings.jwt_algorithm,
        )
    )


@router.get("/me")
async def current_user(
    auth: HTTPAuthorizationCredentials = Depends(HTTPBearer()),
) -> User:
    try:
        claims = jwt.decode(
            auth.credentials,
            settings.jwt_secret.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "iat", "sub"]},
        )
        uid = int(claims["sub"])
        if not 0 < uid < 2**63:
            raise ValueError
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(401, "Invalid or expired token") from None
    # Reload permissions so demotions take effect immediately.
    async with engine.connect() as db:
        row = (
            (
                await db.execute(
                    text("SELECT id,name,email,role FROM users WHERE id=:id"),
                    {"id": uid},
                )
            )
            .mappings()
            .first()
        )
    if not row:
        raise HTTPException(401, "Unknown account")
    return User.model_validate(row)


def require_roles(*roles: Role):
    async def check(user: User = Depends(current_user)):
        if user.role not in roles:
            raise HTTPException(403, "Insufficient permissions")
        return user

    return check


@router.post(
    "/register", status_code=201, dependencies=[Depends(require_roles("admin"))]
)
async def register(body: Registration) -> User:
    params = {
        "name": body.name.strip(),
        "email": body.email.lower(),
        "role": body.role,
        "hashed": await run_in_threadpool(
            hash_password, body.password.get_secret_value()
        ),
    }
    async with engine.begin() as db:
        row = (
            (
                await db.execute(
                    text("""
            INSERT INTO users(name,email,role,password_hash) VALUES(:name,:email,:role,:hashed)
            ON CONFLICT(email) DO NOTHING RETURNING id,name,email,role
        """),
                    params,
                )
            )
            .mappings()
            .first()
        )
        if not row:
            raise HTTPException(409, "Email already registered")
        return User.model_validate(row)
