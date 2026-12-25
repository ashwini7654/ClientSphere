from pydantic import BaseModel, Field


class LeadScoreFactor(BaseModel):
    label: str
    impact: int = Field(..., ge=-50, le=50)
    reason: str


class LeadScoreRequest(BaseModel):
    lead_id: str
    company_size: int = Field(default=50, ge=1)
    engagement_events: int = Field(default=0, ge=0)
    has_budget_confirmed: bool = False


class LeadScoreResponse(BaseModel):
    lead_id: str
    score: int = Field(..., ge=0, le=100)
    factors: list[LeadScoreFactor]


class CopilotCitation(BaseModel):
    record_type: str
    record_id: str
    title: str
    href: str


class CopilotQueryRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=2000)
    role: str = "Sales Representative"


class CopilotQueryResponse(BaseModel):
    answer: str
    citations: list[CopilotCitation]
    provider: str
