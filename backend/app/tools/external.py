import asyncio, httpx
from decimal import Decimal
from app.config import settings as s


async def fetch(url, headers=None):
    async with httpx.AsyncClient(timeout=3) as client:
        for i in range(4):
            try:
                return (
                    (await client.get(url, headers=headers)).raise_for_status().json()
                )
            except Exception:
                if i < 3:
                    await asyncio.sleep(0.2 * 2**i)


async def rate(currency):
    if currency == s.base_currency:
        return Decimal(1), "base"
    data = await fetch(
        f"{s.exchange_api_url}/latest?from={currency}&to={s.base_currency}"
    )
    try:
        n = Decimal(str(data["rates"][s.base_currency]))
        if n.is_finite() and n > 0:
            return n, "live"
    except Exception:
        pass
    rates = {"USD": 85, "EUR": 92, "GBP": 108}
    if currency not in rates:
        raise ValueError("No INR conversion available")
    return Decimal(rates[currency]), "demo fallback"


async def github(db, sha=""):
    if s.github_token:
        import re

        if not re.fullmatch("[a-f0-9]{40}", sha) and sha:
            raise ValueError
        result = await fetch(
            f"https://api.github.com/repos/{s.github_demo_repo}/commits"
            + ("/" + sha if sha else ""),
            {"Authorization": "Bearer " + s.github_token.get_secret_value()},
        )
        if result:
            return result
    import json

    return [
        json.loads(r[0])
        for r in await db.fetch(
            "select payload_json from github_fixtures where kind=$1 and ($2='' or ref=$2) order by id desc",
            "diff" if sha else "commit",
            sha,
        )
    ]
