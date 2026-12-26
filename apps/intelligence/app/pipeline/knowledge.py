from __future__ import annotations

import hashlib
import math
import time
from typing import Callable, Optional
from pydantic import BaseModel


class KnowledgeDocumentInput(BaseModel):
    idempotency_key: str
    source_id: str
    title: str
    content: str


class KnowledgeChunkRecord(BaseModel):
    source_id: str
    chunk_index: int
    content: str
    embedding: list[float]


class KnowledgeBatchReport(BaseModel):
    processed: int
    skipped_duplicate: int
    failed: int
    chunks: list[KnowledgeChunkRecord]
    errors: list[str]


def chunk_text(text: str, chunk_size: int = 300, overlap: int = 50) -> list[str]:
    cleaned = " ".join(text.split())
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    step = max(1, chunk_size - overlap)
    while start < len(cleaned):
        chunks.append(cleaned[start : start + chunk_size])
        if start + chunk_size >= len(cleaned):
            break
        start += step
    return chunks


def deterministic_embedding(text: str, dim: int = 16) -> list[float]:
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    raw = [((digest[i % len(digest)] / 255.0) * 2.0 - 1.0) for i in range(dim)]
    norm = math.sqrt(sum(v * v for v in raw)) or 1.0
    return [round(v / norm, 6) for v in raw]


def process_knowledge_batch(
    docs: list[KnowledgeDocumentInput],
    seen_keys: Optional[set[str]] = None,
    embed_fn: Callable[[str], list[float]] = deterministic_embedding,
    max_retries: int = 2,
) -> KnowledgeBatchReport:
    registry = seen_keys if seen_keys is not None else set()
    processed = 0
    skipped = 0
    failed = 0
    chunks_out: list[KnowledgeChunkRecord] = []
    errors: list[str] = []

    for doc in docs:
        if doc.idempotency_key in registry:
            skipped += 1
            continue

        if not doc.content.strip():
            failed += 1
            errors.append(f"{doc.source_id}: empty content")
            continue

        text_chunks = chunk_text(doc.content)
        doc_chunks: list[KnowledgeChunkRecord] = []
        ok = True

        for idx, chunk in enumerate(text_chunks):
            attempt = 0
            while True:
                try:
                    vec = embed_fn(chunk)
                    doc_chunks.append(
                        KnowledgeChunkRecord(
                            source_id=doc.source_id,
                            chunk_index=idx,
                            content=chunk,
                            embedding=vec,
                        )
                    )
                    break
                except Exception as exc:
                    attempt += 1
                    if attempt > max_retries:
                        ok = False
                        errors.append(f"{doc.source_id}: embedding failed after retries ({exc})")
                        break
                    time.sleep(0.01 * attempt)
            if not ok:
                break

        if ok:
            registry.add(doc.idempotency_key)
            chunks_out.extend(doc_chunks)
            processed += 1
        else:
            failed += 1

    return KnowledgeBatchReport(
        processed=processed,
        skipped_duplicate=skipped,
        failed=failed,
        chunks=chunks_out,
        errors=errors,
    )
