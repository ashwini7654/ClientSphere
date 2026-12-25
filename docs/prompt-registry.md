# ClientSphere Prompt & Agent Registry

Versioned prompt definitions for bounded AI workflows in ClientSphere.

| Prompt ID | Version | Purpose | Grounding / Constraints |
| :--- | :--- | :--- | :--- |
| `copilot-sales-assistant` | `v1.0.0` | Contextual CRM Q&A, deal summaries, and follow-up drafting | Must cite record IDs; never fabricate deal amounts or contact emails; supports deterministic fallback. |
| `lead-score-explainer` | `v1.0.0` | Explainable lead scoring rationale based on firmographic and engagement signals | Outputs structured JSON factors with bounded weights summing to 0–100. |
