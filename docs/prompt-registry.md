# ClientSphere Prompt & Agent Registry

Versioned prompt definitions and governance records for bounded AI workflows in ClientSphere.

## Active Registry

| Prompt ID | Version | Owner | Model | Grounding / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `copilot-sales-assistant` | `v1.0.0` | `@clientsphere/ai-governance` | `gpt-4o-mini` / `mock` | Must cite record IDs; never fabricate deal amounts or contact emails; blocks prompt injection. |
| `lead-score-explainer` | `v1.0.0` | `@clientsphere/intelligence-team` | Deterministic / `mock` | Outputs structured JSON factors with bounded weights summing to 0–100. |
| `lead-qualification-agent` | `v1.0.0` | `@clientsphere/ai-governance` | `gpt-4o-mini` / `mock` | Bounded to 5 iterations; requires human approval at `await_approval` before creating tasks. |

## Change History & Before/After Examples

### `copilot-sales-assistant` `v1.0.0` (Initial Production Release)
- **Rationale**: Enforce strict record citation and prohibit fabrication when retrieved context is empty.
- **Before (unversioned draft)**: `"Summarize the user's pipeline deals."` -> Could hallucinate deal amounts when context was missing.
- **After (`v1.0.0`)**: `"You are ClientSphere Sales Copilot. Answer strictly using the provided CRM records. Cite record titles and IDs. Never fabricate deal amounts, emails, or bypass role permissions."` -> Returns explicit `"No matching authorized CRM records were found"` when context is empty.

## Rollback Procedure
1. **Immediate Mitigation**: Set `AI_ENABLED=false` or `LLM_PROVIDER=mock` in environment configuration to disable live model calls without affecting core CRM workflows.
2. **Version Pinning**: Revert `apps/api/src/ai/prompts/copilot.ts` to the previous approved tag and re-run `npm run eval:ai`.
3. **Verification**: Confirm `npm run eval:ai` passes all groundedness, refusal, and permission checks before re-enabling.
