# ClientSphere

**Enterprise CRM, Sales Pipeline & Workflow Automation Platform**

ClientSphere is a modular, multi-tenant enterprise CRM platform built for sales, marketing, and customer success teams to manage leads, contacts, companies (including many-to-many relationships), opportunities, sales pipelines, activities, data imports, workflow automations, and AI-assisted sales intelligence.

## Monorepo Architecture

```
06_clientsphere/
├── apps/
│   ├── web/            # Next.js App Router, TypeScript, Tailwind CSS, TanStack Query
│   ├── api/            # Node.js, Express, TypeScript modular REST API
│   └── intelligence/   # Python 3, FastAPI, Pydantic lead processing & sales intelligence
├── infra/              # Docker Compose, environment templates, database init
└── docs/               # Architecture notes, ER diagram, API specs, prompt registry
```

## Quick Start

### Prerequisites
- Node.js >= 20
- npm >= 10
- Python >= 3.11 (for `apps/intelligence`)
- Docker & Docker Compose (optional, for PostgreSQL/Redis stack)

### 1. Environment Setup
```bash
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
```

### 2. Install & Run Frontend (`apps/web`)
```bash
npm install
npm run dev:web
```
Open [http://localhost:3000](http://localhost:3000).

> The frontend uses a typed API client with graceful fallback to deterministic local fixtures when the backend services are offline, and supports disabling AI features via `NEXT_PUBLIC_AI_ENABLED=false`.

### 3. Run Verification Checks
```bash
npm run typecheck:web
npm run lint:web
npm run test:web
npm run build:web
```

### 4. Backend & Intelligence Skeletons
- **API (`apps/api`)**: `npm run dev:api` (runs on port `4000` with `/health` and `/ready` endpoints)
- **Intelligence (`apps/intelligence`)**:
  ```bash
  cd apps/intelligence
  pip install -r requirements.txt
  uvicorn app.main:app --reload --port 8000
  ```

## Documentation
- [Architecture Notes](docs/architecture.md)
- [Entity-Relationship Diagram](docs/er-diagram.md)
- [API Specification](docs/api-spec.md)
- [Prompt Registry](docs/prompt-registry.md)
