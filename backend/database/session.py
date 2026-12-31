"""PostgreSQL Database Engine, Session Factory, and Migration."""
import json
import logging
import urllib.parse
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.future import select

from config import settings
from database.models import AppMetaDB, Base, ChatTurnDB, CustomProviderDB, UserDB

logger = logging.getLogger("cambo.database")

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
USERS_FILE = DATA_DIR / "users.json"
CHATS_FILE = DATA_DIR / "user_chat_history.json"
PROVIDERS_FILE = DATA_DIR / "custom_providers.json"
SQLITE_URL = f"sqlite+aiosqlite:///{DATA_DIR.as_posix()}/sastra_ai.db"


def _normalize_db_url(raw_url: str):
    """Normalize database URL for asyncpg compatibility across cloud providers (Neon, Supabase, Render)."""
    connect_args = {}
    if not raw_url:
        return raw_url, connect_args

    if raw_url.startswith("postgres://"):
        raw_url = "postgresql+asyncpg://" + raw_url[len("postgres://"):]
    elif raw_url.startswith("postgresql://"):
        raw_url = "postgresql+asyncpg://" + raw_url[len("postgresql://"):]

    try:
        parsed = urllib.parse.urlparse(raw_url)
        if "asyncpg" in parsed.scheme:
            query_params = urllib.parse.parse_qs(parsed.query)
            # libpq-only option: Neon puts it in every connection string, but
            # asyncpg rejects it as an unknown keyword argument.
            query_params.pop("channel_binding", None)
            if "sslmode" in query_params:
                sslmode = query_params.pop("sslmode")[0]
                if sslmode in ("require", "verify-ca", "verify-full"):
                    connect_args["ssl"] = True
                elif sslmode in ("disable", "allow"):
                    connect_args["ssl"] = False
                new_query = urllib.parse.urlencode(query_params, doseq=True)
                parsed = parsed._replace(query=new_query)
                raw_url = urllib.parse.urlunparse(parsed)
    except Exception as e:
        logger.debug("Failed parsing db_url query params: %s", e)

    return raw_url, connect_args


def _get_engine():
    """The configured engine, or SQLite if the URL itself is unusable.

    Creating an engine does not connect, so an unreachable server is detected
    later by init_db; this only catches a malformed URL.
    """
    db_url, connect_args = _normalize_db_url(settings.database_url)
    if db_url.startswith("sqlite"):
        return create_async_engine(db_url, echo=False), "sqlite"
    try:
        engine_kwargs = {
            "echo": False,
            "pool_size": 10,
            "max_overflow": 20,
            "pool_pre_ping": True,
        }
        if connect_args:
            engine_kwargs["connect_args"] = connect_args
        return create_async_engine(db_url, **engine_kwargs), "postgresql"
    except Exception as e:
        if not settings.allow_sqlite_fallback:
            raise
        logger.warning("Could not initialize PostgreSQL engine (%s). Falling back to SQLite.", e)
        return create_async_engine(SQLITE_URL, echo=False), "sqlite"


_engine, db_backend_type = _get_engine()
_session_maker = async_sessionmaker(_engine, class_=AsyncSession, expire_on_commit=False)


class _EngineProxy:
    """Always delegate to the current engine, even after init_db swaps it.

    Modules that import ``engine`` by value at load time keep working when the
    configured backend is unreachable and we fall back to SQLite at runtime.
    """

    def __getattr__(self, name):
        return getattr(_engine, name)


class _SessionMakerProxy:
    """Always delegate to the current session factory, even after init_db swaps it."""

    def __call__(self, *args, **kwargs):
        return _session_maker(*args, **kwargs)

    def __getattr__(self, name):
        return getattr(_session_maker, name)


engine = _EngineProxy()
async_session_maker = _SessionMakerProxy()


async def get_db_session() -> AsyncSession:
    """Dependency for obtaining database session."""
    async with async_session_maker() as session:
        try:
            yield session
        finally:
            await session.close()


async def sync_column_types(conn):
    """Bring tables created by older versions of the models up to date.

    ``Base.metadata.create_all`` only creates missing tables - it never alters
    an existing table - so column changes on existing tables are applied here.
    """
    if conn.dialect.name != "postgresql":
        return
    res = await conn.execute(
        text(
            "SELECT data_type, character_maximum_length FROM information_schema.columns "
            "WHERE table_name = 'users' AND column_name = 'avatar'"
        )
    )
    row = res.first()
    if row is not None and row[0] != "text":
        await conn.execute(text("ALTER TABLE users ALTER COLUMN avatar TYPE TEXT"))
        logger.info("Widened users.avatar column from VARCHAR(%s) to TEXT.", row[1])

    await conn.execute(text(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'active'"
    ))

    # Subscription / payment state.
    await conn.execute(text(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS plan VARCHAR(32) NOT NULL DEFAULT 'free'"
    ))
    await conn.execute(text(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(32) NOT NULL DEFAULT 'inactive'"
    ))
    await conn.execute(text(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_expires_at DOUBLE PRECISION"
    ))

    # Chat turns gained image attachments; backfill the column on existing tables.
    await conn.execute(text(
        "ALTER TABLE chat_turns ADD COLUMN IF NOT EXISTS images JSON NOT NULL DEFAULT '[]'::json"
    ))

    # News stories gained the publisher's site, the headline language and the feed excerpt,
    # then the article text, the publisher's own link, the photo, when it was last read and
    # the story's videos.
    for column in (
        "source_url TEXT NOT NULL DEFAULT ''",
        "language VARCHAR(8) NOT NULL DEFAULT 'en'",
        "excerpt TEXT NOT NULL DEFAULT ''",
        "article_text TEXT NOT NULL DEFAULT ''",
        "article_url TEXT NOT NULL DEFAULT ''",
        "image_url TEXT NOT NULL DEFAULT ''",
        "fetched_at DOUBLE PRECISION NOT NULL DEFAULT 0",
        "videos TEXT NOT NULL DEFAULT '[]'",
    ):
        await conn.execute(text(f"ALTER TABLE news_stories ADD COLUMN IF NOT EXISTS {column}"))

    # Files gained the AI's own transcription and the owner's permission to use it for training.
    for column in (
        "ai_content JSON",
        "training_consent BOOLEAN NOT NULL DEFAULT FALSE",
        "training_consent_at DOUBLE PRECISION",
    ):
        await conn.execute(text(f"ALTER TABLE workspace_files ADD COLUMN IF NOT EXISTS {column}"))


async def init_db(session_maker=None, bind=None):
    """Create tables, then import the legacy JSON stores once.

    Postgres is preferred, but when it is unreachable (e.g. running with `uv`
    and no Docker/Postgres available) fall back to a local SQLite database so
    the app can still start.
    """
    global _engine, _session_maker, db_backend_type
    bind = bind or engine
    session_maker = session_maker or async_session_maker
    # Probe the configured backend. A silent SQLite fallback in production would
    # split data (or lose it on an ephemeral host), so it is opt-in only.
    try:
        async with bind.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception as e:
        if not settings.allow_sqlite_fallback:
            logger.critical(
                "Database unavailable (%s). Refusing to start because "
                "ALLOW_SQLITE_FALLBACK is false. Set DATABASE_URL to a reachable "
                "database, or enable ALLOW_SQLITE_FALLBACK for local development.",
                e,
            )
            raise
        logger.warning(
            "Configured database unavailable (%s). Falling back to SQLite at %s "
            "(ALLOW_SQLITE_FALLBACK=true).",
            e, SQLITE_URL,
        )
        _engine = create_async_engine(SQLITE_URL, echo=False)
        _session_maker = async_sessionmaker(_engine, class_=AsyncSession, expire_on_commit=False)
        db_backend_type = "sqlite"
        bind = _engine
        session_maker = _session_maker
    async with bind.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await sync_column_types(conn)
    logger.info("Database schema synchronized successfully (Backend: %s).", db_backend_type)

    async with session_maker() as session:
        await _run_once(session, "import:users_json", _import_users_from_json)
        await _run_once(session, "import:chats_json", _import_chats_from_json)
        try:
            await _migrate_providers_from_json(session)
        except Exception as e:  # providers still live in JSON; this copy is best-effort
            logger.warning("Provider JSON copy skipped: %s", e)


async def _run_once(session: AsyncSession, key: str, fn):
    """Run a one-time import and record it in app_meta so it never runs again.

    Re-running would resurrect users an admin has since deleted, or overwrite
    changes made in the database with stale JSON.
    """
    done = await session.get(AppMetaDB, key)
    if done is not None:
        return
    summary = await fn(session)
    session.add(AppMetaDB(key=key, value=json.dumps(summary)))
    await session.commit()
    logger.info("One-time %s finished: %s", key, summary)


async def _import_users_from_json(session: AsyncSession, path: Path = None) -> dict:
    """Import users.json, which was the live store until now, so it wins conflicts.

    Earlier versions copied users into Postgres at startup but kept reading and
    writing the JSON file, so any rows already here may be stale.
    """
    path = path or USERS_FILE
    if not path.exists():
        return {"source": "missing"}
    try:
        users_data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        raise RuntimeError(f"Could not read {path} for import: {e}") from e

    created = updated = failed = 0
    for u in users_data.values():
        email = (u.get("email") or "").strip().lower()
        if not email or not u.get("id") or not u.get("password_hash"):
            logger.error("Skipping incomplete user record during import (email=%r).", email)
            failed += 1
            continue
        fields = {
            "name": u.get("name") or email.split("@")[0],
            "password_hash": u["password_hash"],
            "role": u.get("role", "member"),
            "status": u.get("status", "active"),
            "avatar": u.get("avatar"),
            "created_at": u.get("created_at") or 0.0,
        }
        try:
            existing = (await session.execute(select(UserDB).where(UserDB.email == email))).scalar_one_or_none()
            if existing is None:
                session.add(UserDB(id=u["id"], email=email, **fields))
                created += 1
            else:
                for k, v in fields.items():
                    setattr(existing, k, v)
                updated += 1
            await session.commit()
        except Exception as e:
            await session.rollback()
            logger.error("Failed to import user '%s': %s", email, e)
            failed += 1
    return {"created": created, "updated": updated, "failed": failed}


async def _import_chats_from_json(session: AsyncSession, path: Path = None) -> dict:
    path = path or CHATS_FILE
    if not path.exists():
        return {"source": "missing"}
    try:
        turns = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        raise RuntimeError(f"Could not read {path} for import: {e}") from e

    existing_ids = set((await session.execute(select(ChatTurnDB.id))).scalars())
    rows = []
    for t in turns:
        turn_id = t.get("id")
        if not turn_id or turn_id in existing_ids:
            continue
        existing_ids.add(turn_id)
        rows.append(ChatTurnDB(
            id=turn_id,
            timestamp=t.get("timestamp") or 0.0,
            user_email=(t.get("user_email") or "").strip().lower(),
            session_id=t.get("session_id") or "",
            user_message=t.get("user_message") or "",
            ai_response=t.get("ai_response") or "",
            provider=t.get("provider") or "gemini",
            model=t.get("model") or "",
            tokens_used=int(t.get("tokens_used") or 0),
            tool_calls=t.get("tool_calls") or [],
            has_document=bool(t.get("has_document")),
            # Old sessions lived only in server memory, so they're already gone as context.
            context_cleared=True,
        ))
    session.add_all(rows)
    await session.commit()
    return {"imported": len(rows)}


async def _migrate_providers_from_json(session: AsyncSession):
    """Migrate custom AI providers from the legacy JSON store into PostgreSQL."""
    if not PROVIDERS_FILE.exists():
        return

    try:
        with open(PROVIDERS_FILE, "r", encoding="utf-8") as f:
            provs_data = json.load(f)
    except Exception as e:
        logger.error("Failed to read providers JSON file %s: %s", PROVIDERS_FILE, e)
        return

    migrated, skipped, failed = 0, 0, 0
    for p in provs_data:
        provider_id = p.get("id")
        if not provider_id:
            logger.error("Skipping provider record with no id: %r", p)
            failed += 1
            continue

        try:
            existing = await session.execute(select(CustomProviderDB).where(CustomProviderDB.id == provider_id))
            if existing.scalar_one_or_none() is not None:
                skipped += 1
                continue

            db_prov = CustomProviderDB(
                id=provider_id,
                name=p.get("name"),
                type=p.get("type", "builtin"),
                status=p.get("status", "active"),
                base_url=p.get("base_url"),
                model=p.get("model"),
                api_key=p.get("api_key"),
                latency_ms=p.get("latency_ms", 0.0),
                description=p.get("description"),
            )
            session.add(db_prov)
            await session.commit()
            migrated += 1
        except Exception as e:
            await session.rollback()
            logger.error("Failed to migrate provider '%s' from JSON: %s", provider_id, e)
            failed += 1

    logger.info(
        "Provider JSON migration complete: %d migrated, %d already present, %d failed.",
        migrated, skipped, failed,
    )
