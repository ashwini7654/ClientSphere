from fastapi import APIRouter
from app.schemas import LeadScoreFactor, LeadScoreRequest, LeadScoreResponse

router = APIRouter(prefix="/api/v1/leads", tags=["leads"])


@router.post("/score", response_model=LeadScoreResponse)
def score_lead(payload: LeadScoreRequest) -> LeadScoreResponse:
    base = 40
    factors: list[LeadScoreFactor] = []

    if payload.company_size >= 200:
        base += 25
        factors.append(LeadScoreFactor(label="Enterprise Fit", impact=25, reason="200+ employees"))
    if payload.engagement_events >= 3:
        base += 20
        factors.append(LeadScoreFactor(label="High Engagement", impact=20, reason="3+ recent touchpoints"))
    if payload.has_budget_confirmed:
        base += 15
        factors.append(LeadScoreFactor(label="Budget Confirmed", impact=15, reason="Confirmed buyer budget"))

    return LeadScoreResponse(lead_id=payload.lead_id, score=min(base, 100), factors=factors)
