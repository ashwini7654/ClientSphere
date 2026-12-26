import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.API_PORT || 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || '',
  intelligenceUrl: process.env.INTELLIGENCE_URL || 'http://localhost:8000',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_in_prod',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_prod',
  jwtAccessTtl: process.env.JWT_ACCESS_TTL || '15m',
  jwtRefreshTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS || 7),
  aiEnabled: process.env.AI_ENABLED !== 'false',
  llmProvider: (process.env.LLM_PROVIDER || 'mock') as 'mock' | 'openai_compatible',
  llmBaseUrl: process.env.LLM_BASE_URL || 'https://api.openai.com/v1',
  llmModel: process.env.LLM_MODEL || 'gpt-4o-mini',
  llmApiKey: process.env.LLM_API_KEY || '',
  llmTimeoutMs: Number(process.env.LLM_TIMEOUT_MS || 8000),
  llmMaxRetries: Number(process.env.LLM_MAX_RETRIES || 2),
};
