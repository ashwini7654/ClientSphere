import asyncio
import os
import time
import httpx
from fastapi import APIRouter
from app.schemas import CopilotCitation, CopilotQueryRequest, CopilotQueryResponse

router = APIRouter(prefix="/api/v1/copilot", tags=["copilot"])

LLM_SEMAPHORE = asyncio.Semaphore(5)


@router.post("/query", response_model=CopilotQueryResponse)
async def query_copilot(payload: CopilotQueryRequest) -> CopilotQueryResponse:
    started = time.perf_counter()
    provider_mode = os.getenv("LLM_PROVIDER", "mock")
    api_key = os.getenv("LLM_API_KEY", "")
    base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1")
    model = os.getenv("LLM_MODEL", "gpt-4o-mini")

    async with LLM_SEMAPHORE:
        if provider_mode == "openai_compatible" and api_key and not api_key.startswith("replace_"):
            try:
                async with httpx.AsyncClient(timeout=6.0) as client:
                    resp = await client.post(
                        f"{base_url}/chat/completions",
                        headers={"Authorization": f"Bearer {api_key}"},
                        json={
                            "model": model,
                            "max_tokens": 400,
                            "messages": [
                                {
                                    "role": "system",
                                    "content": "You are ClientSphere Sales Copilot. Answer concisely using provided records.",
                                },
                                {"role": "user", "content": payload.prompt},
                            ],
                        },
                    )
                    resp.raise_for_status()
                    data = resp.json()
                    answer = data["choices"][0]["message"]["content"]
                    latency = int((time.perf_counter() - started) * 1000)
                    return CopilotQueryResponse(
                        answer=answer,
                        citations=[],
                        confidence=0.85,
                        provider="openai_compatible",
                        latency_ms=latency,
                    )
            except Exception:
                # Graceful fallback to deterministic grounded response
                pass

    latency = int((time.perf_counter() - started) * 1000)
    return CopilotQueryResponse(
        answer=(
            f"Grounded summary for '{payload.prompt}': Focus on Northstar Logistics "
            "Enterprise Renewal ($142,000, Negotiation) and follow up with Elena Rostova."
        ),
        citations=[
            CopilotCitation(
                record_type="opportunity",
                record_id="opp-101",
                title="Northstar Logistics — Enterprise Renewal",
                href="/pipeline",
            )
        ],
        confidence=0.92,
        provider="deterministic-mock",
        latency_ms=latency,
    )
