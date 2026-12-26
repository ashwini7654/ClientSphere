import crypto from 'node:crypto';
import { getPgPool, isPgEnabled, withPgTransaction } from '../db/pool';
import { store } from '../db/store';
import type { AiDocument } from '../db/types';
import type { AuthContext } from '../middleware/auth';

const EMBEDDING_DIM = 1536;

/**
 * Generates a deterministic unit-normalized 1536-dim embedding vector
 * from token hashes so pgvector similarity search works deterministically
 * offline and in tests without external embedding API keys.
 */
export function generateDeterministicEmbedding(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1);

  for (const token of tokens) {
    const hash = crypto.createHash('sha256').update(token).digest();
    const idx = hash.readUInt16BE(0) % EMBEDDING_DIM;
    const sign = (hash[2] & 1) === 0 ? 1 : -1;
    vec[idx] += sign;
  }

  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (norm > 0) {
    for (let i = 0; i < EMBEDDING_DIM; i += 1) {
      vec[i] = Number((vec[i] / norm).toFixed(6));
    }
  } else {
    vec[0] = 1;
  }
  return vec;
}

export function formatVectorLiteral(vec: number[]): string {
  return `[${vec.join(',')}]`;
}

export async function indexAuthorizedDocument(doc: AiDocument): Promise<void> {
  if (!isPgEnabled()) {
    const idx = store.aiDocuments.findIndex(
      (d) =>
        d.tenantId === doc.tenantId &&
        d.sourceType === doc.sourceType &&
        d.sourceId === doc.sourceId,
    );
    if (idx >= 0) {
      store.aiDocuments[idx] = doc;
    } else {
      store.aiDocuments.unshift(doc);
    }
    return;
  }

  const embedding = formatVectorLiteral(
    generateDeterministicEmbedding(`${doc.title} ${doc.content}`),
  );

  await withPgTransaction(async (client) => {
    const docRes = await client.query(
      `INSERT INTO ai_documents
         (id, tenant_id, source_type, source_id, title, access_scope, allowed_roles, embedding_version, retention_until, is_deleted)
       VALUES ($1, $2, $3, $4, $5, $6, $7::user_role[], $8, $9, $10)
       ON CONFLICT (tenant_id, source_type, source_id)
       DO UPDATE SET
         title = EXCLUDED.title,
         access_scope = EXCLUDED.access_scope,
         allowed_roles = EXCLUDED.allowed_roles,
         embedding_version = EXCLUDED.embedding_version,
         retention_until = EXCLUDED.retention_until,
         is_deleted = EXCLUDED.is_deleted,
         updated_at = NOW()
       RETURNING id`,
      [
        doc.id,
        doc.tenantId,
        doc.sourceType,
        doc.sourceId,
        doc.title,
        doc.accessScope,
        doc.allowedRoles,
        doc.embeddingVersion,
        doc.retentionUntil,
        doc.isDeleted,
      ],
    );

    const docId = String(docRes.rows[0].id);
    await client.query('DELETE FROM ai_chunks WHERE document_id = $1', [docId]);

    await client.query(
      `INSERT INTO ai_chunks
         (id, document_id, tenant_id, access_scope, allowed_roles, source_type, source_id, embedding_version, retention_until, is_deleted, chunk_index, content, embedding)
       VALUES ($1, $2, $3, $4, $5::user_role[], $6, $7, $8, $9, $10, 0, $11, $12::vector)`,
      [
        crypto.randomUUID(),
        docId,
        doc.tenantId,
        doc.accessScope,
        doc.allowedRoles,
        doc.sourceType,
        doc.sourceId,
        doc.embeddingVersion,
        doc.retentionUntil,
        doc.isDeleted,
        doc.content,
        embedding,
      ],
    );
  });
}

export async function retrieveAuthorizedDocuments(
  auth: AuthContext,
  query: string,
  limit = 4,
): Promise<AiDocument[]> {
  if (isPgEnabled()) {
    const pool = getPgPool();
    if (pool) {
      const queryVec = formatVectorLiteral(generateDeterministicEmbedding(query));
      const { rows } = await pool.query(
        `SELECT d.id, d.tenant_id, d.source_type, d.source_id, d.title, d.access_scope,
                d.allowed_roles, d.embedding_version, d.retention_until, d.is_deleted,
                c.content
         FROM ai_chunks c
         JOIN ai_documents d ON d.id = c.document_id
         WHERE c.tenant_id = $2
           AND c.is_deleted = FALSE
           AND d.is_deleted = FALSE
           AND (c.retention_until IS NULL OR c.retention_until > NOW())
           AND $3::user_role = ANY(c.allowed_roles)
         ORDER BY c.embedding <=> $1::vector ASC
         LIMIT $4`,
        [queryVec, auth.organizationId, auth.role, limit],
      );

      if (rows.length > 0) {
        return rows.map((r) => ({
          id: String(r.id),
          tenantId: String(r.tenant_id),
          sourceType: r.source_type as AiDocument['sourceType'],
          sourceId: String(r.source_id),
          title: String(r.title),
          content: String(r.content),
          accessScope: r.access_scope as AiDocument['accessScope'],
          allowedRoles: r.allowed_roles as AiDocument['allowedRoles'],
          embeddingVersion: String(r.embedding_version),
          retentionUntil: r.retention_until ? new Date(String(r.retention_until)).toISOString() : null,
          isDeleted: Boolean(r.is_deleted),
        }));
      }
    }
  }

  const now = new Date();
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2);

  const authorized = store.aiDocuments.filter((doc) => {
    if (doc.tenantId !== auth.organizationId) return false;
    if (doc.isDeleted) return false;
    if (doc.retentionUntil && new Date(doc.retentionUntil) <= now) return false;
    if (!doc.allowedRoles.includes(auth.role)) return false;
    return true;
  });

  if (terms.length === 0) {
    return authorized.slice(0, limit);
  }

  const scored = authorized
    .map((doc) => {
      const hay = `${doc.title} ${doc.content}`.toLowerCase();
      const hits = terms.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0);
      return { doc, hits };
    })
    .sort((a, b) => b.hits - a.hits);

  return scored.slice(0, limit).map((s) => s.doc);
}
