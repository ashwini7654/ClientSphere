import { Pool, type PoolClient } from 'pg';
import { env } from '../config/env';

let pool: Pool | null = null;

export function getPgPool(): Pool | null {
  if (!env.databaseUrl) return null;
  if (!pool) {
    const useSsl =
      env.databaseUrl.includes('rds.amazonaws.com') ||
      env.databaseUrl.includes('sslmode=require');
    pool = new Pool({
      connectionString: env.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }
  return pool;
}

export function isPgEnabled(): boolean {
  return Boolean(env.databaseUrl);
}

export async function withPgTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const pgPool = getPgPool();
  if (!pgPool) {
    throw new Error('PostgreSQL pool is not configured (DATABASE_URL missing).');
  }
  const client = await pgPool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closePgPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
