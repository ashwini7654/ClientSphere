from difflib import SequenceMatcher
from pydantic import BaseModel


class NormalizedLeadCandidate(BaseModel):
    row_index: int
    name: str
    email: str
    company: str
    normalized_company: str
    domain: str


class DuplicateCandidate(BaseModel):
    row_index: int
    matched_row_index: int
    confidence: float
    reason: str


def _similarity(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a.lower(), b.lower()).ratio()


def detect_duplicates(candidates: list[NormalizedLeadCandidate]) -> list[DuplicateCandidate]:
    duplicates: list[DuplicateCandidate] = []
    seen_by_email: dict[str, int] = {}
    prior: list[NormalizedLeadCandidate] = []

    for item in candidates:
        if item.email in seen_by_email:
            duplicates.append(
                DuplicateCandidate(
                    row_index=item.row_index,
                    matched_row_index=seen_by_email[item.email],
                    confidence=1.0,
                    reason="exact_normalized_email",
                )
            )
            continue

        matched = False
        for existing in prior:
            if item.domain and item.domain == existing.domain:
                comp_sim = _similarity(item.normalized_company, existing.normalized_company)
                name_sim = _similarity(item.name, existing.name)
                if comp_sim >= 0.85 and name_sim >= 0.75:
                    duplicates.append(
                        DuplicateCandidate(
                            row_index=item.row_index,
                            matched_row_index=existing.row_index,
                            confidence=round((comp_sim + name_sim) / 2, 2),
                            reason="domain_and_fuzzy_name_match",
                        )
                    )
                    matched = True
                    break

        if not matched:
            seen_by_email[item.email] = item.row_index
            prior.append(item)

    return duplicates
