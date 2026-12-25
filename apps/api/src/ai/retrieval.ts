import { store } from '../db/store';
import type { AiDocument } from '../db/types';
import type { AuthContext } from '../middleware/auth';

export function retrieveAuthorizedDocuments(
  auth: AuthContext,
  query: string,
  limit = 4,
): AiDocument[] {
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
