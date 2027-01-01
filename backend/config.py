"""Application configuration loaded from environment variables."""
import logging
import re
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger("cambo.config")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    # --- Gemini ---
    gemini_api_key: str = ""
    # Extra Gemini keys for rotation when one is rate-limited (comma-separated).
    # The primary gemini_api_key is always tried first, then these in order.
    gemini_api_keys: str = ""

    # --- Image generation (Pollinations) ---
    # Without a key the free tier makes one picture every 45 seconds per server. A server key (sk_…)
    # from https://enter.pollinations.ai uses gen.pollinations.ai, with no wait.
    pollinations_api_key: str = ""
    gemini_model: str = "gemini-4-hydrogen"
    gemini_temperature: float = 0.3
    gemini_max_tokens: int = 32768
    # Thinking level for Gemini 4 models: low, medium, high, or xhigh ("minimal" is unsupported).
    gemini_thinking_level: str = "medium"

    stream_default: bool = True
    stream_fallback_timeout_ms: int = 1200

    # --- Ollama (local) ---
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "gemma4:latest"

    # --- Ollama Cloud ---
    ollama_cloud_base_url: str = "http://localhost:11434"
    ollama_api_key: str = ""
    ollama_cloud_model: str = "minimax-m3:cloud"

    # --- Coarena (OpenAI-compatible API) ---
    coarena_api_key: str = ""
    coarena_base_url: str = "https://coarena.ai/api/v1"
    coarena_model: str = "gpt-6-luna"

    # --- App ---
    app_name: str = "SASTRA AI Assistant"
    app_version: str = "0.2.0"
    # Off by default so a deployment never runs with debug logging + auto-reload.
    # Set DEBUG=true in backend/.env for local development.
    debug: bool = False
    default_provider: str = "gemini"

    # --- Database (PostgreSQL) ---
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/cambo_ai"
    # Local convenience only: when false (the default), an unreachable database
    # stops startup instead of silently switching to a local SQLite file (which
    # would split or lose data on an ephemeral production host).
    allow_sqlite_fallback: bool = False

    # --- CORS ---
    # Production frontends must be listed explicitly in ALLOWED_ORIGINS
    # (e.g. https://sastra.example.com). Same-origin deployments behind the
    # bundled nginx proxy don't need CORS at all.
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173,https://sastra-five.vercel.app"
    # Local development and LAN testing (phones on the same Wi-Fi), plus this
    # project's own Vercel frontend (production and preview deployments such as
    # sastra-five.vercel.app). Anyone else's app on *.vercel.app is still
    # blocked — the host must start with "sastra".
    cors_origin_regex: str = (
        r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|"
        r"172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|"
        r"sastra(-[a-zA-Z0-9-]+)?\.vercel\.app)(:\d+)?$"
    )

    # --- RAG / Embeddings ---
    rag_dir: str = "./data/rag"
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    # Pre-load the embedding model at startup. False on 512 MB hosts (Render
    # free): PyTorch plus the model go over the memory limit. The model still
    # loads on first use when this is false.
    embedding_warmup_enabled: bool = True
    rag_chunk_size: int = 800  # chars per chunk
    rag_chunk_overlap: int = 120
    rag_top_k: int = 5
    # Chunks scoring below this cosine similarity are not offered to the model as references.
    rag_min_score: float = 0.25

    # --- Upload limits ---
    max_image_mb: int = 8
    max_document_mb: int = 25

    # --- Rate limiting (per-IP) ---
    rate_limit_per_minute: int = 30

    # --- Web fetch (used by tools) ---
    web_fetch_timeout_seconds: float = 15.0
    web_fetch_max_chars: int = 60_000
    web_fetch_user_agent: str = "SASTRA-AI/0.2 (+https://sastra-ai.local)"

    # --- Tavily web research ---
    tavily_api_key: str = ""
    tavily_search_depth: str = "basic"
    tavily_max_results: int = 5

    # --- Agent (autonomous coding mode) ---
    # Disabled by default: the agent reads local files and executes commands, so
    # it must never be reachable on a public deployment.
    agent_enabled: bool = False
    agent_workspace_root: str = ""
    agent_max_rounds: int = 24
    agent_command_timeout: float = 90.0
    # Comma-separated executables the agent may run. Empty = built-in safe default.
    agent_allowed_commands: str = ""
    # Require an authenticated admin for every agent endpoint.
    agent_require_admin: bool = True

    # --- Payments (ABA PayWay) ---
    # Merchant ID and API key from ABA PayWay. Empty = online payment is off.
    payway_merchant_id: str = ""
    payway_api_key: str = ""
    # "sandbox" (checkout-sandbox.payway.com.kh) or "production" (checkout.payway.com.kh).
    payway_env: str = "sandbox"
    # Public URLs of this backend and the frontend. PayWay sends payment callbacks
    # to BACKEND_PUBLIC_URL/api/subscription/payway/callback and redirects the buyer
    # back to FRONTEND_PUBLIC_URL. Ask ABA PayWay to whitelist both domains.
    backend_public_url: str = "http://localhost:8001"
    frontend_public_url: str = "http://localhost:5173"
    # --- Manual subscription payments ---
    telegram_bot_token: str = ""
    telegram_admin_chat_id: str = ""
    telegram_admin_user_ids: str = ""
    telegram_webhook_secret: str = ""

    # --- SMTP email notifications ---
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_use_ssl: bool = False

    # --- JWT Auth ---
    jwt_secret: str = ""
    # Google OAuth Web client ID (from Google Cloud Console). The frontend uses
    # the same value as VITE_GOOGLE_CLIENT_ID. Empty = Google sign-in is off.
    google_client_id: str = ""

    # --- Generated images ---
    # Where generated images are written; served by the backend at /generated.
    # Empty = frontend/public/generated (so the Vite dev server can serve them too).
    generated_images_dir: str = ""

    # --- Files workspace ---
    # Where uploaded originals are stored (<dir>/<owner>/<file>/original.<ext>).
    # Empty = backend/data/workspace.
    workspace_dir: str = ""
    # Keep local storage as the development default; production can use S3-compatible storage.
    workspace_storage_backend: Literal["local", "s3"] = "local"
    workspace_object_storage_bucket: str = ""
    workspace_storage_endpoint_url: str = ""
    workspace_storage_region: str = ""
    workspace_storage_access_key_id: str = ""
    workspace_storage_secret_access_key: str = ""
    # Gemini model that transcribes pages. Empty = GEMINI_MODEL. A model tuned on Google Cloud is
    # set by its endpoint (projects/<project>/locations/<region>/endpoints/<id>) and is called with
    # Google Cloud credentials (GOOGLE_APPLICATION_CREDENTIALS) instead of GEMINI_API_KEY; pages it
    # can't read are retried on GEMINI_MODEL.
    transcription_model: str = ""
    # Where Files transcription runs: "gemini" (Google's API with GEMINI_API_KEY, TRANSCRIPTION_MODEL)
    # or "coarena" (COARENA_API_KEY; PDF pages are sent as images, since Coarena only reads images)
    # Default to gemini.
    transcription_provider: str = "gemini"
    # Coarena model that transcribes pages. Empty = COARENA_MODEL, which is also the one pages are
    # retried on when this model fails.
    coarena_transcription_model: str = ""
    # Gemini model that writes news summaries. Empty = GEMINI_MODEL.
    news_summary_model: str = ""
    # Gemini model that suggests follow-up questions and quick actions under chat replies:
    # a light, low-cost one is enough. Empty = GEMINI_MODEL.
    suggestions_model: str = ""
    # Languages the hourly news collector writes summaries in ahead of time (comma-separated,
    # e.g. "km,en"), so opening a story is instant. Others are written when a reader asks.
    # Empty = none ahead of time.
    news_prepare_languages: str = "km"
    # Run the hourly news collector inside the API process. Hosts with one free
    # service (such as Render) cannot run the separate worker, so turn this on
    # there. The dedicated worker (python -m news_collector) stays the default.
    news_collector_enabled: bool = False

    @property
    def payway_enabled(self) -> bool:
        return bool(self.payway_merchant_id.strip() and self.payway_api_key.strip())

    @property
    def payway_base_url(self) -> str:
        if self.payway_env.strip().lower() == "production":
            return "https://checkout.payway.com.kh"
        return "https://checkout-sandbox.payway.com.kh"

    @property
    def origins_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def gemini_key_list(self) -> list[str]:
        """All Gemini API keys to try, primary first, then extras, de-duplicated."""
        keys: list[str] = []
        for raw in (self.gemini_api_key, self.gemini_api_keys):
            for k in (raw or "").split(","):
                k = k.strip()
                if k and k not in keys:
                    keys.append(k)
        return keys

    @property
    def generated_images_path(self) -> Path:
        if self.generated_images_dir:
            p = Path(self.generated_images_dir)
        else:
            p = Path(__file__).resolve().parent.parent / "frontend" / "public" / "generated"
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def rag_dir_path(self) -> Path:
        p = Path(self.rag_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def workspace_path(self) -> Path:
        if self.workspace_dir:
            return Path(self.workspace_dir).resolve()
        return Path(__file__).resolve().parent / "data" / "workspace"

    @property
    def transcription_model_name(self) -> str:
        return self.transcription_model or self.gemini_model

    @property
    def transcribes_with_coarena(self) -> bool:
        return self.transcription_provider.strip().lower() == "coarena"

    @property
    def coarena_transcription_model_name(self) -> str:
        return self.coarena_transcription_model or self.coarena_model

    @property
    def max_image_bytes(self) -> int:
        return self.max_image_mb * 1024 * 1024

    @property
    def max_document_bytes(self) -> int:
        return self.max_document_mb * 1024 * 1024


settings = Settings()


_ENV_KEY_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def update_env_variable(key: str, value: str) -> None:
    """Update a setting in memory and persist it to backend/.env when writable."""
    if not _ENV_KEY_RE.fullmatch(key):
        raise ValueError(f"Invalid environment variable name: {key!r}")
    if any(ch in value for ch in ("\n", "\r", "\x00")):
        raise ValueError(f"Value for {key} must be a single line.")
    setattr(settings, key.lower(), value)
    try:
        env_file = Path(__file__).resolve().parent / ".env"
        line = f"{key}={value}"
        if not env_file.exists():
            env_file.write_text(f"{line}\n", encoding="utf-8")
            return

        content = env_file.read_text(encoding="utf-8")
        pattern = re.compile(rf"^{re.escape(key)}=.*$", re.MULTILINE)
        if pattern.search(content):
            # A callable replacement keeps backslashes in API keys literal.
            new_content = pattern.sub(lambda _m: line, content)
        else:
            new_content = content.rstrip() + f"\n{line}\n"
        env_file.write_text(new_content, encoding="utf-8")
    except Exception as e:
        logger.warning("Could not persist %s to .env: %s", key, e)

