import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { normalizeDatabaseUrl } from './databaseUrl.js';

loadEnv({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const normalizedDatabaseUrl = normalizeDatabaseUrl(process.env.DATABASE_URL, process.env.DB_SSL);
if (normalizedDatabaseUrl) {
  process.env.DATABASE_URL = normalizedDatabaseUrl;
}

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.__thaiThuSoPrisma || new PrismaClient({
  ...(normalizedDatabaseUrl ? { datasources: { db: { url: normalizedDatabaseUrl } } } : {}),
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__thaiThuSoPrisma = prisma;
}

export default prisma;
