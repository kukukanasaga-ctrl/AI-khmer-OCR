"""Database URL normalization: cloud-provider connection strings for asyncpg."""
from database.session import _normalize_db_url


def test_neon_url_gets_asyncpg_driver_ssl_and_no_channel_binding():
    url, connect_args = _normalize_db_url(
        "postgresql://neondb_owner:pw@ep-cool-rice.ap-southeast-1.aws.neon.tech"
        "/neondb?sslmode=require&channel_binding=require"
    )
    assert url == (
        "postgresql+asyncpg://neondb_owner:pw@ep-cool-rice.ap-southeast-1.aws.neon.tech"
        "/neondb"
    )
    assert connect_args == {"ssl": True}


def test_postgres_scheme_is_upgraded():
    url, connect_args = _normalize_db_url("postgres://user:pw@host/db")
    assert url == "postgresql+asyncpg://user:pw@host/db"
    assert connect_args == {}


def test_sslmode_disable_turns_ssl_off():
    url, connect_args = _normalize_db_url(
        "postgresql+asyncpg://user:pw@host/db?sslmode=disable"
    )
    assert url == "postgresql+asyncpg://user:pw@host/db"
    assert connect_args == {"ssl": False}
