# ClientSphere REST API Specification

Base URL: `/api/v1`

## Health & Readiness
- `GET /health` — Liveness probe returning service status and uptime.
- `GET /ready` — Readiness probe verifying downstream dependencies.

## Core CRM Resources
- `POST /auth/login` — Authenticate user and issue session/JWT tokens.
- `POST /auth/signup` — Register user with role (`Sales Representative`, `Sales Manager`, `Marketing User`, `Support User`, `CRM Administrator`).
- `GET /leads` | `POST /leads` | `POST /leads/:id/convert` — Manage and convert leads.
- `GET /contacts` | `POST /contacts` | `GET /contacts/:id` — Contacts with many-to-many company affiliations.
- `GET /companies` | `POST /companies` | `GET /companies/:id` — Companies with affiliated contacts and opportunities.
- `GET /opportunities` | `PATCH /opportunities/:id/stage` — Pipeline deals and stage transitions.
- `GET /activities` | `POST /activities` — Calls, emails, meetings, and follow-up tasks.
- `POST /imports/preview` | `POST /imports/commit` — CSV ingestion, field mapping, and deduplication.

## Error Envelope
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable description",
    "requestId": "req_01J..."
  }
}
```
