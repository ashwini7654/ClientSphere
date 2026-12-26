## Summary
Describe the change, motivation, and linked issue.

## Verification Checklist
- [ ] **Schema Migrations**: Any database changes are added as forward-only versioned migrations under `infra/migrations/` and tested cleanly.
- [ ] **Security & RBAC**: Tenant isolation, role permissions, input validation, and field-level redaction are preserved; no secrets committed.
- [ ] **Prompt & Agent Governance**: Any prompt/tool/schema changes update `docs/prompt-registry.md` with version, rationale, and before/after examples.
- [ ] **Automated Tests & Evals**: Unit/integration tests and `npm run eval:ai` pass locally.

## Rollback Notes
Describe how to revert safely (e.g., `git revert <sha>`, feature flag `AI_ENABLED=false`, or prompt version pin).
