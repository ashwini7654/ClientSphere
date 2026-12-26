# ClientSphere Production Deployment Guide

## 1. Network Topology & Security
- **TLS / HTTPS**: Terminate TLS 1.3 at a reverse proxy (Caddy, Nginx, or cloud load balancer) forwarding to `web:3000` and `api:4000`.
- **Private Database & Cache**: `postgres` (port 5432) and `redis` (port 6379) remain on the isolated `clientsphere_net` Docker network with no public ingress.
- **Secrets Management**: Inject `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `POSTGRES_PASSWORD`, and `LLM_API_KEY` via a secret manager or runtime `.env` file (never committed to git).

## 2. Containerized Stack Startup
```bash
cp infra/.env.example infra/.env
docker compose -f infra/docker-compose.yml up -d --build
```
Verify health endpoints:
- `GET http://localhost:4000/health` and `/ready` and `/metrics`
- `GET http://localhost:8000/health` and `/ready`

## 3. Feature Flags & Graceful AI Degradation
- Set `AI_ENABLED=false` (API) and `NEXT_PUBLIC_AI_ENABLED=false` (Web) to disable AI features cleanly while keeping all core CRM workflows operational.
- Set `LLM_PROVIDER=mock` for deterministic offline/staging runs without external model API calls.

## 4. Backup & Restore
- **Backup**: `./infra/scripts/backup.sh ./backups`
- **Restore**: `./infra/scripts/restore.sh ./backups/clientsphere_<timestamp>.sql.gz`
