from fastapi import APIRouter
from app.schemas import (
    ForecastBreakdown,
    LeadPriorityRank,
    SalesIntelligenceRequest,
    SalesIntelligenceResponse,
)

router = APIRouter(prefix="/api/v1/analytics", tags=["analytics"])


@router.post("/sales-intelligence", response_model=SalesIntelligenceResponse)
async def compute_sales_intelligence(
    payload: SalesIntelligenceRequest,
) -> SalesIntelligenceResponse:
    opps = payload.opportunities
    open_opps = [o for o in opps if not o.is_closed]
    closed_opps = [o for o in opps if o.is_closed]
    won_opps = [o for o in closed_opps if o.is_won]

    win_rate = (len(won_opps) / len(closed_opps) * 100.0) if closed_opps else 0.0

    stage_counts: dict[str, int] = {}
    for o in opps:
        stage_counts[o.stage] = stage_counts.get(o.stage, 0) + 1

    total_opps = len(opps) or 1
    stage_rates = {
        stage: round((count / total_opps) * 100.0, 2)
        for stage, count in stage_counts.items()
    }

    avg_deal = (sum(o.amount for o in open_opps) / len(open_opps)) if open_opps else 0.0
    avg_cycle = (sum(o.cycle_days for o in opps) / len(opps)) if opps else 30.0
    win_rate_ratio = win_rate / 100.0
    velocity = round((len(open_opps) * avg_deal * win_rate_ratio) / max(1.0, avg_cycle), 2)

    commit = sum(o.amount for o in open_opps if o.probability >= 75)
    best_case = sum(o.amount for o in open_opps if o.probability >= 50)
    upside = sum(o.amount for o in open_opps if o.probability < 50)
    weighted_total = sum(o.amount * (o.probability / 100.0) for o in open_opps)

    rankings = sorted(
        [
            LeadPriorityRank(
                id=lead.id,
                name=lead.name,
                company=lead.company,
                priority_index=round((lead.score * 0.65) + (min(lead.estimated_value, 200000) / 200000 * 35), 2),
            )
            for lead in payload.leads
        ],
        key=lambda r: r.priority_index,
        reverse=True,
    )

    return SalesIntelligenceResponse(
        win_rate_percent=round(win_rate, 2),
        stage_conversion_rates=stage_rates,
        sales_velocity_per_day=velocity,
        forecast=ForecastBreakdown(
            commit=round(commit, 2),
            best_case=round(best_case, 2),
            upside=round(upside, 2),
            weighted_total=round(weighted_total, 2),
        ),
        lead_rankings=rankings,
        assumptions=[
            "Sales Velocity = (Open Opportunities * Avg Open Deal Value * Win Rate) / Avg Cycle Days",
            "Commit Forecast includes open deals with probability >= 75%",
            "Best Case Forecast includes open deals with probability >= 50%",
            "Lead Priority Index = 65% AI Score + 35% Normalized Deal Value (capped at $200k)",
        ],
    )
