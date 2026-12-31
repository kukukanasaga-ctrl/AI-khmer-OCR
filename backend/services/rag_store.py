"""Per-document RAG store with simple chunking and cosine-similarity retrieval.

Layout on disk (under settings.rag_dir_path):
    <doc_id>/
        meta.json     - {id, name, source_type, size_bytes, chunks, created_at, metadata}
        chunks.jsonl  - one JSON object per line: {chunk_id, text, source_label}
        embeddings.npz- numpy array (N, D) float32, L2-normalized

Why not FAISS: keeps zero native deps, ~thousands of chunks per doc is plenty
for a chat UI, and we can swap in faiss later behind the same interface.
"""
from __future__ import annotations
import json
import re
import shutil
import threading
import uuid
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Iterable, Tuple

import numpy as np

from config import settings

# Document ids reach the store straight from request bodies, so they are confined to a
# single safe path segment: no separators, no traversal, no absolute paths.
_DOC_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")

# A document's vectors and chunks are re-read on every query, so they are cached and revalidated
# against the files' mtimes. Bounded: a workspace with many documents must not pin them all.
_INDEX_CACHE: Dict[str, Tuple[Tuple[float, float], np.ndarray, List[dict]]] = {}
_INDEX_CACHE_LOCK = threading.Lock()
_INDEX_CACHE_MAX = 32


# ---- chunking ----

# Where a sentence ends in scripts that don't separate words with spaces (Chinese, Khmer).
_SENTENCE_END = re.compile(r"(?<=[。！？!?；;\n])")


def _char_chunks(text: str, chunk_size: int, overlap: int) -> List[str]:
    """Character windows for text with no spaces to cut at, preferring sentence boundaries."""
    sentences = [s for s in _SENTENCE_END.split(text) if s]
    chunks: List[str] = []
    current = ""
    for sentence in sentences:
        while len(sentence) > chunk_size:  # a single sentence longer than the window
            if current.strip():
                chunks.append(current.strip())
                current = ""
            chunks.append(sentence[:chunk_size].strip())
            sentence = sentence[max(1, chunk_size - overlap):]
        if not current:
            current = sentence
        elif len(current) + len(sentence) <= chunk_size:
            current += sentence
        else:
            chunks.append(current.strip())
            current = (current[-overlap:] if overlap else "") + sentence
    if current.strip():
        chunks.append(current.strip())
    return [c for c in chunks if c]


def chunk_text(
    text: str,
    chunk_size: Optional[int] = None,
    overlap: Optional[int] = None,
) -> List[str]:
    """Word-bounded sliding window over text. Avoids mid-word cuts."""
    chunk_size = chunk_size or settings.rag_chunk_size
    overlap = max(0, min(overlap if overlap is not None else settings.rag_chunk_overlap, chunk_size // 2))
    text = text.strip()
    if not text:
        return []
    words = text.split()
    if len(words) <= 1:
        # Chinese and Khmer documents have no spaces to slide over; without this the whole
        # document was one chunk, and only its beginning could ever be retrieved.
        return _char_chunks(text, chunk_size, overlap)
    # Approximate: 1 word ~= 1.3 chars; map chunk_size/overlap from chars to words
    approx_word_len = max(1, len(text) // max(1, len(words)))
    win = max(1, chunk_size // approx_word_len)
    step = max(1, win - max(1, overlap // approx_word_len))
    chunks: List[str] = []
    i = 0
    while i < len(words):
        piece = words[i:i + win]
        chunks.append(" ".join(piece))
        if i + win >= len(words):
            break
        i += step
    return chunks


# ---- per-document store ----

@dataclass
class DocumentMeta:
    id: str
    name: str
    source_type: str
    size_bytes: int
    chunks: int
    created_at: str
    metadata: dict

    def to_dict(self) -> dict:
        return asdict(self)


class RagStore:
    """File-backed per-document RAG index. Thread-unsafe (FastAPI sync handler OK
    if we wrap in `run_in_threadpool`; for our endpoints we call from sync paths
    after the embedding model is loaded)."""

    def __init__(self, root: Optional[Path] = None):
        self.root: Path = root or settings.rag_dir_path

    # ---- paths ----
    def _doc_dir(self, doc_id: str) -> Path:
        """A document's directory. Pure: it never creates anything on disk."""
        if not isinstance(doc_id, str) or not _DOC_ID_RE.match(doc_id):
            raise ValueError(f"Invalid document id: {doc_id!r}")
        return self.root / doc_id

    def _safe_dir(self, doc_id: str) -> Optional[Path]:
        """The directory for a read, or None when the id is not a valid one."""
        try:
            return self._doc_dir(doc_id)
        except ValueError:
            return None

    # ---- CRUD ----
    def list(self) -> List[DocumentMeta]:
        out: List[DocumentMeta] = []
        if not self.root.is_dir():
            return out
        for d in sorted(self.root.iterdir()):
            if not d.is_dir() or d.name.startswith("."):  # ".tmp-*" is an index being written
                continue
            meta_p = d / "meta.json"
            if not meta_p.exists():
                continue
            try:
                data = json.loads(meta_p.read_text())
                out.append(DocumentMeta(**data))
            except Exception:
                continue
        return out

    def get(self, doc_id: str) -> Optional[DocumentMeta]:
        d = self._safe_dir(doc_id)
        if d is None:
            return None
        meta_p = d / "meta.json"
        if not meta_p.exists():
            return None
        try:
            return DocumentMeta(**json.loads(meta_p.read_text()))
        except Exception:
            return None

    def delete(self, doc_id: str) -> bool:
        d = self._safe_dir(doc_id)
        if d is None or not d.is_dir():
            return False
        for p in d.iterdir():
            p.unlink()
        d.rmdir()
        return True

    def chunks(self, doc_id: str) -> List[dict]:
        d = self._safe_dir(doc_id)
        if d is None:
            return []
        p = d / "chunks.jsonl"
        if not p.exists():
            return []
        return [json.loads(line) for line in p.read_text().splitlines() if line.strip()]

    def create(
        self,
        name: str,
        source_type: str,
        size_bytes: int,
        chunks: List[str],
        embeddings: np.ndarray,
        metadata: Optional[dict] = None,
        source_label: str = "",
        doc_id: Optional[str] = None,
    ) -> DocumentMeta:
        from services.embeddings import embed as _embed  # local import to avoid cycles
        if embeddings is None or len(embeddings) == 0:
            embeddings = _embed(chunks)
        if embeddings.shape[0] != len(chunks):
            raise ValueError("embeddings / chunks length mismatch")
        doc_id = doc_id or uuid.uuid4().hex[:12]
        meta = DocumentMeta(
            id=doc_id,
            name=name,
            source_type=source_type,
            size_bytes=size_bytes,
            chunks=len(chunks),
            created_at=datetime.now(timezone.utc).isoformat(),
            metadata=metadata or {},
        )
        d = self._doc_dir(doc_id)
        # Written to a sibling temp directory and moved into place, so an interrupted ingest
        # never leaves a half-indexed document that searches would read as complete.
        tmp = self.root / f".tmp-{uuid.uuid4().hex[:12]}"
        tmp.mkdir(parents=True, exist_ok=True)
        try:
            (tmp / "meta.json").write_text(json.dumps(meta.to_dict(), indent=2))
            with (tmp / "chunks.jsonl").open("w") as f:
                for i, text in enumerate(chunks):
                    f.write(json.dumps({
                        "chunk_id": f"{doc_id}:{i:04d}",
                        "text": text,
                        "source_label": source_label or name,
                    }) + "\n")
            np.savez_compressed(tmp / "embeddings.npz", vectors=embeddings)
            if d.exists():
                shutil.rmtree(d)
            tmp.rename(d)
        except Exception:
            shutil.rmtree(tmp, ignore_errors=True)
            raise
        return meta

    def _load_index(self, d: Path) -> Optional[Tuple[np.ndarray, List[dict]]]:
        """A document's vectors and chunks, from the cache when the files haven't changed."""
        emb_p = d / "embeddings.npz"
        chunks_p = d / "chunks.jsonl"
        if not (emb_p.exists() and chunks_p.exists()):
            return None
        try:
            stamp = (emb_p.stat().st_mtime, chunks_p.stat().st_mtime)
        except OSError:
            return None
        key = str(d)
        with _INDEX_CACHE_LOCK:
            cached = _INDEX_CACHE.get(key)
            if cached and cached[0] == stamp:
                return cached[1], cached[2]
        try:
            with np.load(emb_p) as data:
                vecs = data["vectors"]
            chunks = [json.loads(line) for line in chunks_p.read_text().splitlines() if line.strip()]
        except Exception:
            return None
        with _INDEX_CACHE_LOCK:
            if len(_INDEX_CACHE) >= _INDEX_CACHE_MAX:
                _INDEX_CACHE.clear()
            _INDEX_CACHE[key] = (stamp, vecs, chunks)
        return vecs, chunks

    # ---- retrieval ----
    def search(self, doc_ids: Iterable[str], query: str, top_k: Optional[int] = None) -> List[dict]:
        """Returns [{chunk_id, text, source_label, score, document_id}, ...]

        Hits scoring below `settings.rag_min_score` are dropped: an unrelated passage injected
        as a "reference passage" is worse than no passage at all.
        """
        from services.embeddings import embed_one
        top_k = top_k or settings.rag_top_k
        if not query.strip():
            return []
        q_vec = embed_one(query)
        scored: List[dict] = []
        for doc_id in doc_ids:
            d = self._safe_dir(doc_id)
            if d is None:
                continue
            loaded = self._load_index(d)
            if loaded is None:
                continue
            vecs, chunks = loaded
            # cosine similarity (vectors are L2-normalized)
            sims = vecs @ q_vec
            order = np.argsort(-sims)[:top_k]
            for idx in order:
                idx_i = int(idx)
                score = float(sims[idx_i])
                if idx_i >= len(chunks) or score < settings.rag_min_score:
                    continue
                c = chunks[idx_i]
                scored.append({
                    "document_id": doc_id,
                    "chunk_id": c["chunk_id"],
                    "text": c["text"],
                    "source_label": c.get("source_label", ""),
                    "score": score,
                })
        scored.sort(key=lambda r: r["score"], reverse=True)
        return scored[:top_k]


# Backwards-friendly alias used by route handlers.
DocumentMetadata = DocumentMeta

# Singleton — module-level so it's shared across requests.
rag_store = RagStore()
