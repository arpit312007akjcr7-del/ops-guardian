"""Apply each SQL file once. Serialize concurrent deploys with a transaction lock."""
import asyncio
import hashlib
from pathlib import Path

from app.db import engine


async def migrate():
    async with engine.begin() as connection:
        raw = (await connection.get_raw_connection()).driver_connection
        await raw.execute("""
            SELECT pg_advisory_xact_lock(985101);
            CREATE TABLE IF NOT EXISTS schema_migrations (
                name text PRIMARY KEY, digest text NOT NULL, applied_at timestamptz DEFAULT now()
            );
            ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
        """)
        for path in sorted(Path(__file__).with_name("migrations").glob("*.sql")):
            sql = path.read_text(encoding="utf8")
            digest = hashlib.sha256(sql.encode()).hexdigest()
            previous = await raw.fetchval("SELECT digest FROM schema_migrations WHERE name=$1", path.name)
            if previous and previous != digest:
                raise RuntimeError(f"Changed migration {path.name}. Add a new file instead.")
            if not previous:
                await raw.execute(sql)
                await raw.execute("INSERT INTO schema_migrations(name,digest) VALUES($1,$2)", path.name, digest)
                print("Applied", path.name)
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(migrate())
