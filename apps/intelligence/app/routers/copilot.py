from fastapi import APIRouter
from app.schemas import CopilotCitation, CopilotQueryRequest, CopilotQueryResponse

router = APIRouter(prefix="/api/v1/copilot", tags=["copilot"])


@router.post("/query", response_model=CopilotQueryResponse)
def query_copilot(payload: CopilotQueryRequest) -> CopilotQueryResponse:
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
        provider="deterministic-mock",
    )
