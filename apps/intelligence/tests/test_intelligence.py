from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app
from app.pipeline.knowledge import KnowledgeDocumentInput, process_knowledge_batch
from app.pipeline.normalizer import (
    extract_domain,
    normalize_company_name,
    normalize_email,
    normalize_phone,
)

client = TestClient(app)


def test_normalizers():
    assert normalize_email("  Elena.Rostova@NorthstarLogistics.IO ") == "elena.rostova@northstarlogistics.io"
    assert normalize_email("invalid-email") is None
    assert normalize_phone("+1 (312) 555-0148") == "+13125550148"
    assert extract_domain("user@acme.io") == "acme.io"
    assert normalize_company_name("Northstar Logistics Inc.") == "northstar logistics"


def test_csv_import_analyze_with_sample_dataset():
    csv_path = Path(__file__).resolve().parents[1] / "data" / "sample_leads.csv"
    csv_text = csv_path.read_text(encoding="utf-8")

    res = client.post("/api/v1/leads/import-analyze", json={"csv_text": csv_text})
    assert res.status_code == 200
    body = res.json()
    assert body["total_rows"] == 5
    assert body["valid_count"] == 3
    assert body["duplicate_count"] == 1
    assert body["error_count"] == 1
    assert body["duplicates"][0]["reason"] == "exact_normalized_email"
    assert body["validation_errors"][0]["field"] == "email"
    assert len(body["valid_leads"][0]["score"]["factors"]) == 4


def test_import_analyze_rejects_empty_dataset():
    res = client.post("/api/v1/leads/import-analyze", json={"rows": []})
    assert res.status_code == 400


def test_configurable_lead_scoring():
    res = client.post(
        "/api/v1/leads/score",
        json={
            "lead_id": "lead-custom",
            "title": "VP of Engineering",
            "source": "Partner Referral",
            "company_size": 900,
            "engagement_events": 5,
            "has_budget_confirmed": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["score"] == 100
    assert len(data["factors"]) == 4


def test_knowledge_pipeline_idempotency_and_retries():
    attempts = {"count": 0}

    def flaky_embed(text: str) -> list[float]:
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise RuntimeError("transient provider throttle")
        return [0.1, 0.2, 0.3]

    seen: set[str] = set()
    docs = [
        KnowledgeDocumentInput(
            idempotency_key="doc-1:v1",
            source_id="doc-1",
            title="Northstar Note",
            content="Enterprise renewal discussion with legal.",
        ),
        KnowledgeDocumentInput(
            idempotency_key="doc-1:v1",
            source_id="doc-1-dup",
            title="Duplicate",
            content="Should be skipped.",
        ),
        KnowledgeDocumentInput(
            idempotency_key="doc-2:v1",
            source_id="doc-2",
            title="Empty",
            content="   ",
        ),
    ]

    report = process_knowledge_batch(docs, seen_keys=seen, embed_fn=flaky_embed)
    assert report.processed == 1
    assert report.skipped_duplicate == 1
    assert report.failed == 1
    assert len(report.chunks) == 1


def test_sales_intelligence_analytics():
    res = client.post(
        "/api/v1/analytics/sales-intelligence",
        json={
            "opportunities": [
                {"id": "o1", "title": "Deal A", "stage": "Negotiation", "amount": 100000, "probability": 80, "is_closed": False, "is_won": False, "cycle_days": 40},
                {"id": "o2", "title": "Deal B", "stage": "Proposal", "amount": 50000, "probability": 60, "is_closed": False, "is_won": False, "cycle_days": 30},
                {"id": "o3", "title": "Deal C", "stage": "Closed Won", "amount": 80000, "probability": 100, "is_closed": True, "is_won": True, "cycle_days": 20},
                {"id": "o4", "title": "Deal D", "stage": "Closed Lost", "amount": 40000, "probability": 0, "is_closed": True, "is_won": False, "cycle_days": 30},
            ],
            "leads": [
                {"id": "l1", "name": "Elena", "company": "Northstar", "score": 92, "estimated_value": 140000},
                {"id": "l2", "name": "Priya", "company": "Lumina", "score": 78, "estimated_value": 64000},
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["win_rate_percent"] == 50.0
    assert body["forecast"]["commit"] == 100000.0
    assert body["forecast"]["best_case"] == 150000.0
    assert body["forecast"]["weighted_total"] == 110000.0
    assert body["sales_velocity_per_day"] > 0
    assert body["lead_rankings"][0]["id"] == "l1"


def test_copilot_query_mock_fallback():
    res = client.post(
        "/api/v1/copilot/query",
        json={"prompt": "Summarize Northstar deal", "role": "Sales Manager"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["provider"] == "deterministic-mock"
    assert len(body["citations"]) >= 1
