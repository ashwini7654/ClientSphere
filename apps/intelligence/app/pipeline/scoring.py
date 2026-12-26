from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field


class LeadScoringConfig(BaseModel):
    max_company_fit: int = Field(default=30, ge=0, le=100)
    max_engagement: int = Field(default=30, ge=0, le=100)
    max_seniority: int = Field(default=25, ge=0, le=100)
    max_source_quality: int = Field(default=15, ge=0, le=100)


class LeadScoreFactor(BaseModel):
    label: str
    impact: int
    reason: str


class LeadScoreInput(BaseModel):
    lead_id: str
    title: str = ""
    source: str = "Inbound"
    company_size: int = Field(default=50, ge=1)
    engagement_events: int = Field(default=0, ge=0)
    has_budget_confirmed: bool = False


class LeadScoreResult(BaseModel):
    lead_id: str
    score: int = Field(..., ge=0, le=100)
    factors: list[LeadScoreFactor]


HIGH_INTENT_SOURCES = {"partner referral", "inbound webinar", "demo request"}
EXECUTIVE_TITLES = ("vp", "vice president", "director", "head", "chief", "cxo", "cto", "cro")


def score_lead(
    payload: LeadScoreInput,
    config: Optional[LeadScoringConfig] = None,
) -> LeadScoreResult:
    cfg = config or LeadScoringConfig()
    factors: list[LeadScoreFactor] = []

    # 1. Company fit
    if payload.company_size >= 500:
        fit = cfg.max_company_fit
        fit_reason = f"Enterprise scale ({payload.company_size} employees)"
    elif payload.company_size >= 150:
        fit = round(cfg.max_company_fit * 0.7)
        fit_reason = f"Mid-market scale ({payload.company_size} employees)"
    else:
        fit = round(cfg.max_company_fit * 0.35)
        fit_reason = f"Growth segment ({payload.company_size} employees)"
    factors.append(LeadScoreFactor(label="Company Fit", impact=fit, reason=fit_reason))

    # 2. Engagement + budget
    eng_ratio = min(1.0, payload.engagement_events / 4.0)
    eng = round(cfg.max_engagement * eng_ratio)
    if payload.has_budget_confirmed:
        eng = min(cfg.max_engagement, eng + 8)
    factors.append(
        LeadScoreFactor(
            label="Engagement & Intent",
            impact=eng,
            reason=f"{payload.engagement_events} touchpoints"
            + (", budget confirmed" if payload.has_budget_confirmed else ""),
        )
    )

    # 3. Role seniority
    title_lower = payload.title.lower()
    is_senior = any(tok in title_lower for tok in EXECUTIVE_TITLES)
    seniority = cfg.max_seniority if is_senior else round(cfg.max_seniority * 0.4)
    factors.append(
        LeadScoreFactor(
            label="Role Seniority",
            impact=seniority,
            reason="Decision-maker title" if is_senior else "Individual contributor / analyst",
        )
    )

    # 4. Source quality
    src_lower = payload.source.strip().lower()
    is_high_intent = src_lower in HIGH_INTENT_SOURCES
    src_score = cfg.max_source_quality if is_high_intent else round(cfg.max_source_quality * 0.5)
    factors.append(
        LeadScoreFactor(
            label="Source Quality",
            impact=src_score,
            reason=f"Channel: {payload.source}",
        )
    )

    total = max(0, min(100, sum(f.impact for f in factors)))
    return LeadScoreResult(lead_id=payload.lead_id, score=total, factors=factors)
