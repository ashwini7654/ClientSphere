from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field
from app.pipeline.dedup import DuplicateCandidate
from app.pipeline.scoring import LeadScoreInput, LeadScoreResult, LeadScoringConfig


class RawLeadRow(BaseModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    company: str = ""
    title: str = ""
    source: str = "Inbound"
    company_size: int = Field(default=50, ge=1)
    engagement_events: int = Field(default=0, ge=0)
    has_budget_confirmed: bool = False


class ImportAnalyzeRequest(BaseModel):
    csv_text: Optional[str] = None
    rows: Optional[list[RawLeadRow]] = None
    scoring_config: Optional[LeadScoringConfig] = None


class ValidationIssue(BaseModel):
    row_index: int
    field: str
    message: str


class AnalyzedLeadRecord(BaseModel):
    row_index: int
    name: str
    email: str
    phone: str
    company: str
    normalized_company: str
    domain: str
    score: LeadScoreResult


class ImportAnalyzeResponse(BaseModel):
    total_rows: int
    valid_count: int
    duplicate_count: int
    error_count: int
    valid_leads: list[AnalyzedLeadRecord]
    duplicates: list[DuplicateCandidate]
    validation_errors: list[ValidationIssue]


class BatchLeadScoreRequest(BaseModel):
    leads: list[LeadScoreInput]
    config: Optional[LeadScoringConfig] = None


class BatchLeadScoreResponse(BaseModel):
    results: list[LeadScoreResult]


class OpportunityMetricInput(BaseModel):
    id: str
    title: str
    stage: str
    amount: float = Field(..., ge=0)
    probability: int = Field(..., ge=0, le=100)
    is_closed: bool = False
    is_won: bool = False
    cycle_days: int = Field(default=30, ge=1)


class LeadPriorityInput(BaseModel):
    id: str
    name: str
    company: str
    score: int = Field(..., ge=0, le=100)
    estimated_value: float = Field(..., ge=0)


class SalesIntelligenceRequest(BaseModel):
    opportunities: list[OpportunityMetricInput]
    leads: list[LeadPriorityInput] = Field(default_factory=list)


class ForecastBreakdown(BaseModel):
    commit: float
    best_case: float
    upside: float
    weighted_total: float


class LeadPriorityRank(BaseModel):
    id: str
    name: str
    company: str
    priority_index: float


class SalesIntelligenceResponse(BaseModel):
    win_rate_percent: float
    stage_conversion_rates: dict[str, float]
    sales_velocity_per_day: float
    forecast: ForecastBreakdown
    lead_rankings: list[LeadPriorityRank]
    assumptions: list[str]


class CopilotCitation(BaseModel):
    record_type: str
    record_id: str
    title: str
    href: str


class CopilotQueryRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=2000)
    role: str = "Sales Representative"
    context_records: list[str] = Field(default_factory=list)


class CopilotQueryResponse(BaseModel):
    answer: str
    citations: list[CopilotCitation]
    confidence: float = Field(..., ge=0.0, le=1.0)
    provider: str
    latency_ms: int
