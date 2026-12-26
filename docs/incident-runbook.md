# ClientSphere Incident Response & RCA Runbook

## Triage Checklist
1. Capture `x-correlation-id` from affected HTTP responses.
2. Inspect `/health`, `/ready`, and `/metrics` (`errorCount`, `avgLatencyMs`, `aiFallbackCount`).
3. Review structured JSON logs for `apps/api` and `apps/intelligence`.

---

## Scenario Playbooks & RCA Templates

### 1. Duplicate Imports
- **Root Cause**: Missing or non-deterministic `idempotencyKey` on retry, or unnormalized email casing/whitespace.
- **Remediation**: Verify `imports.idempotency_key` unique constraint and run `apps/intelligence` `/api/v1/leads/import-analyze` deduplication preview before commit.
- **Regression Test**: `apps/api/src/tests/edgeCases.test.ts` (idempotent import test) + `apps/intelligence/tests/test_intelligence.py`.

### 2. Wrong Lead Assignment
- **Root Cause**: Incorrect `teamId` or `ownerId` mapping in automation rule conditions.
- **Remediation**: Pause affected rule via `PATCH /api/v1/automations/:id/toggle`, inspect `audit_logs` (`sales_manager` / `crm_admin`), and reassign owners.
- **Regression Test**: `apps/api/src/test/api.test.ts` (RBAC & team visibility assertions).

### 3. Failed Automation / Infinite Loop
- **Root Cause**: Downstream transient error or cyclic trigger (`lead.created` -> update -> re-trigger).
- **Remediation**: Confirm `Skipped_LoopGuard` entries in `automation_runs` (`depth >= 3` or duplicate dedup key); adjust rule conditions before re-enabling.
- **Regression Test**: `apps/api/src/test/automationMcp.test.ts` (loop guard & depth limit tests).

### 4. Inaccurate Forecast / Slow Reporting
- **Root Cause**: Stale opportunity `probability` after stage change or unindexed `organization_id, stage_id` queries.
- **Remediation**: Recompute stage probabilities via `POST /api/v1/analytics/sales-intelligence` and verify `idx_opportunities_org_stage` index usage.
- **Regression Test**: `apps/intelligence/tests/test_intelligence.py` (`test_sales_intelligence_analytics`).

### 5. AI Provider Outage or Runaway Tool Calls
- **Root Cause**: Upstream LLM timeout/5xx or repeated write-tool invocations.
- **Remediation**:
  1. Verify automatic fallback to `MockLlmProvider` (`aiFallbackCount` in `/metrics`), or set `AI_ENABLED=false` immediately.
  2. Revoke pending `ai_approvals` and verify `MCP_TOOLS` allowlist & `idempotencyKey` enforcement.
- **Regression Test**: `npm run eval:ai` (`evals/golden_dataset.json`) and `apps/api/src/test/automationMcp.test.ts`.
