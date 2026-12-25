import csv
import io
from fastapi import APIRouter, HTTPException
from app.pipeline.dedup import NormalizedLeadCandidate, detect_duplicates
from app.pipeline.normalizer import (
    extract_domain,
    normalize_company_name,
    normalize_email,
    normalize_phone,
)
from app.pipeline.scoring import LeadScoreInput, LeadScoreResult, score_lead
from app.schemas import (
    AnalyzedLeadRecord,
    BatchLeadScoreRequest,
    BatchLeadScoreResponse,
    ImportAnalyzeRequest,
    ImportAnalyzeResponse,
    RawLeadRow,
    ValidationIssue,
)

router = APIRouter(prefix="/api/v1/leads", tags=["leads"])


def _parse_csv_rows(csv_text: str) -> list[RawLeadRow]:
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    rows: list[RawLeadRow] = []
    for raw in reader:
        try:
            size = int(raw.get("company_size") or 50)
        except ValueError:
            size = 50
        try:
            events = int(raw.get("engagement_events") or 0)
        except ValueError:
            events = 0
        budget = str(raw.get("has_budget_confirmed") or "").strip().lower() in ("true", "1", "yes")
        rows.append(
            RawLeadRow(
                name=(raw.get("name") or "").strip(),
                email=(raw.get("email") or "").strip(),
                phone=(raw.get("phone") or "").strip(),
                company=(raw.get("company") or "").strip(),
                title=(raw.get("title") or "").strip(),
                source=(raw.get("source") or "Inbound").strip(),
                company_size=max(1, size),
                engagement_events=max(0, events),
                has_budget_confirmed=budget,
            )
        )
    return rows


@router.post("/import-analyze", response_model=ImportAnalyzeResponse)
async def import_analyze(payload: ImportAnalyzeRequest) -> ImportAnalyzeResponse:
    if payload.csv_text is not None:
        raw_rows = _parse_csv_rows(payload.csv_text)
    elif payload.rows is not None:
        raw_rows = payload.rows
    else:
        raise HTTPException(status_code=400, detail="Provide either csv_text or rows.")

    if not raw_rows:
        raise HTTPException(status_code=400, detail="Input dataset contains no rows.")

    validation_errors: list[ValidationIssue] = []
    candidates: list[NormalizedLeadCandidate] = []
    row_lookup: dict[int, tuple[RawLeadRow, str]] = {}

    for idx, row in enumerate(raw_rows, start=1):
        if not row.name.strip():
            validation_errors.append(ValidationIssue(row_index=idx, field="name", message="Missing lead name"))
            continue
        norm_email = normalize_email(row.email)
        if not norm_email:
            validation_errors.append(ValidationIssue(row_index=idx, field="email", message="Invalid or missing email"))
            continue
        if not row.company.strip():
            validation_errors.append(ValidationIssue(row_index=idx, field="company", message="Missing company name"))
            continue

        norm_phone = normalize_phone(row.phone)
        domain = extract_domain(norm_email)
        norm_company = normalize_company_name(row.company)

        candidates.append(
            NormalizedLeadCandidate(
                row_index=idx,
                name=row.name.strip(),
                email=norm_email,
                company=row.company.strip(),
                normalized_company=norm_company,
                domain=domain,
            )
        )
        row_lookup[idx] = (row, norm_phone)

    duplicates = detect_duplicates(candidates)
    dup_indices = {d.row_index for d in duplicates}

    valid_leads: list[AnalyzedLeadRecord] = []
    for cand in candidates:
        if cand.row_index in dup_indices:
            continue
        raw_row, norm_phone = row_lookup[cand.row_index]
        scored = score_lead(
            LeadScoreInput(
                lead_id=f"row-{cand.row_index}",
                title=raw_row.title,
                source=raw_row.source,
                company_size=raw_row.company_size,
                engagement_events=raw_row.engagement_events,
                has_budget_confirmed=raw_row.has_budget_confirmed,
            ),
            config=payload.scoring_config,
        )
        valid_leads.append(
            AnalyzedLeadRecord(
                row_index=cand.row_index,
                name=cand.name,
                email=cand.email,
                phone=norm_phone,
                company=cand.company,
                normalized_company=cand.normalized_company,
                domain=cand.domain,
                score=scored,
            )
        )

    return ImportAnalyzeResponse(
        total_rows=len(raw_rows),
        valid_count=len(valid_leads),
        duplicate_count=len(duplicates),
        error_count=len(validation_errors),
        valid_leads=valid_leads,
        duplicates=duplicates,
        validation_errors=validation_errors,
    )


@router.post("/score", response_model=LeadScoreResult)
async def score_single_lead(payload: LeadScoreInput) -> LeadScoreResult:
    return score_lead(payload)


@router.post("/score/batch", response_model=BatchLeadScoreResponse)
async def score_batch_leads(payload: BatchLeadScoreRequest) -> BatchLeadScoreResponse:
    results = [score_lead(item, config=payload.config) for item in payload.leads]
    return BatchLeadScoreResponse(results=results)
