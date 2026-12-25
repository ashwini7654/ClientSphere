-- ClientSphere AI Embeddings, Retrieval, Observability & Approvals
-- Requires pgvector extension

CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TABLE IF NOT EXISTS ai_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_type VARCHAR(60) NOT NULL,
  source_id UUID NOT NULL,
  title VARCHAR(255) NOT NULL,
  access_scope VARCHAR(40) NOT NULL DEFAULT 'team'
    CHECK (access_scope IN ('public_org', 'team', 'owner_only', 'restricted')),
  allowed_roles user_role[] NOT NULL DEFAULT ARRAY['sales_rep', 'sales_manager', 'crm_admin']::user_role[],
  embedding_version VARCHAR(40) NOT NULL DEFAULT 'v1',
  retention_until TIMESTAMPTZ,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, source_type, source_id)
);

CREATE TABLE IF NOT EXISTS ai_chunks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID NOT NULL REFERENCES ai_documents(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  access_scope VARCHAR(40) NOT NULL DEFAULT 'team',
  allowed_roles user_role[] NOT NULL,
  source_type VARCHAR(60) NOT NULL,
  source_id UUID NOT NULL,
  embedding_version VARCHAR(40) NOT NULL DEFAULT 'v1',
  retention_until TIMESTAMPTZ,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  chunk_index INT NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_chunks_tenant_active
  ON ai_chunks(tenant_id, is_deleted, access_scope);

CREATE INDEX IF NOT EXISTS idx_ai_chunks_embedding_ivfflat
  ON ai_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

CREATE TABLE IF NOT EXISTS ai_request_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  correlation_id VARCHAR(120) NOT NULL,
  prompt_version VARCHAR(60) NOT NULL,
  model VARCHAR(100) NOT NULL,
  prompt_tokens INT NOT NULL DEFAULT 0,
  completion_tokens INT NOT NULL DEFAULT 0,
  latency_ms INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL CHECK (status IN ('success', 'blocked', 'fallback', 'error')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_approvals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  tool_name VARCHAR(100) NOT NULL,
  proposed_action JSONB NOT NULL,
  decision VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (decision IN ('pending', 'approved', 'rejected')),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_approvals_tenant_decision
  ON ai_approvals(tenant_id, decision);
