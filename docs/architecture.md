# ClientSphere Architecture

## System Overview
ClientSphere is structured as a modular monorepo with clear service boundaries:

1. **`apps/web` (Next.js App Router + TypeScript)**
   - User interface, client-side state (TanStack Query), form validation (React Hook Form + Zod), and responsive CRM views.
   - Communicates with `apps/api` for transactional CRM operations and `apps/intelligence` for AI copilot/scoring features.
   - Includes a typed API client with graceful fallback to deterministic fixtures when backend services are unavailable or AI is disabled.

2. **`apps/api` (Node.js + Express + TypeScript)**
   - System-of-record REST API for authentication/RBAC, leads, contacts, companies, many-to-many relationships, opportunities, pipelines, activities, data imports, and workflow automation rules.
   - Enforces server-side validation, tenant isolation, concurrency control, and audit logging.

3. **`apps/intelligence` (Python 3 + FastAPI + Pydantic)**
   - Bounded domain service for CSV lead normalization, deduplication candidate scoring, explainable lead scoring, sales velocity/forecasting analytics, and grounded AI retrieval/copilot responses.

4. **Infrastructure (`infra/`)**
   - PostgreSQL 16 with `pgvector` for relational CRM data and role-aware embeddings.
   - Redis 7 for caching, rate limiting, and asynchronous job queues.

## Security & Reliability Principles
- Server-side RBAC and tenant scoping on all endpoints.
- No secrets committed to source control; `.env.example` templates define required variables.
- Graceful degradation: core CRM workflows remain fully functional if the AI/intelligence service is disabled or unreachable.

## AI & Agentic Request Flow
```mermaid
sequenceDiagram
  autonumber
  participant User as CRM User (Next.js)
  participant API as Core API (Express)
  participant DB as PostgreSQL + pgvector
  participant LLM as LLM Provider / Mock
  participant Mgr as Sales Manager (HITL)

  User->>API: POST /api/v1/ai/query or /workflows/lead-qualification
  API->>API: Authenticate JWT, Check Rate Limit & Prompt Guardrails
  API->>DB: Vector Similarity Query (tenant_id, allowed_roles, is_deleted=false)
  DB-->>API: Authorized Context Chunks
  API->>LLM: Versioned Prompt + Redacted Context (timeout + bounded retry)
  LLM-->>API: Grounded Answer or Proposed Tool Plan
  alt Consequential Write Action
    API->>DB: Create Pending ai_approvals Record
    API-->>User: Checkpoint State (await_approval)
    Mgr->>API: POST /api/v1/ai/approvals/:id/decide (approved)
    API->>DB: Execute Action + Record Audit Log
  end
  API-->>User: Final Response + Source Citations + Correlation ID
```
