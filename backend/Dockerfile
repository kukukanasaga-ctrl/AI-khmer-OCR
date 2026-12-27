# SASTRA AI backend (FastAPI).
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    # Embedding model cache lives in the data directory so it survives restarts.
    HF_HOME=/app/data/.cache/huggingface

WORKDIR /app

# Headless Chromium prints PDFs (Files workspace exports and chat documents): Khmer
# needs a real text shaper, and the ReportLab fallback can't stack Khmer letters.
# The printed pages load their own Khmer fonts; DejaVu covers anything else offline.
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-dejavu-core tesseract-ocr tesseract-ocr-khm \
 && rm -rf /var/lib/apt/lists/*

# Install exactly the versions pinned in uv.lock. PyTorch comes from the
# CPU-only index: the default Linux wheels pull ~3 GB of CUDA libraries that a
# container without a GPU can't use, so those are filtered out.
COPY --from=ghcr.io/astral-sh/uv:0.13.5 /uv /usr/local/bin/uv
COPY pyproject.toml uv.lock ./
RUN uv export --frozen --no-dev --no-hashes --no-emit-project -o /tmp/requirements.txt \
 && grep -vE '^(nvidia-|triton|cuda-)' /tmp/requirements.txt > /tmp/requirements-cpu.txt \
 && pip install --extra-index-url https://download.pytorch.org/whl/cpu -r /tmp/requirements-cpu.txt \
 && rm /tmp/requirements*.txt

# Run as an unprivileged user. UID 1000 matches the usual first Linux user, so
# files written to a bind-mounted data directory stay editable on the host.
ARG APP_UID=1000
RUN useradd --create-home --uid ${APP_UID} app && chown app:app /app
COPY --chown=app:app . .

# Keep the tracked seed files outside /app/data: a mounted data volume (Docker
# volume, host disk) hides the image's /app/data. The entrypoint copies them in
# only when they are missing.
RUN mkdir -p /app/seed-data \
 && cp -r /app/data/cambodia_encyclopedia.json /app/data/kh_tech_directory.json /app/data/fonts /app/data/katex /app/seed-data/ \
 && chown -R app:app /app/seed-data

COPY --chown=app:app docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# The entrypoint starts as root only to make /app/data writable, then drops to
# the app user before running the command.
EXPOSE 8001
HEALTHCHECK --interval=15s --timeout=5s --start-period=180s --retries=5 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.environ.get('PORT', '8001') + '/health', timeout=4)"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
# PORT is set by hosts such as Railway; 8001 is the default for Docker Compose.
CMD ["sh", "-c", "exec uvicorn app:app --host 0.0.0.0 --port ${PORT:-8001}"]
