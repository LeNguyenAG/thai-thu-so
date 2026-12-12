import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { PrismaClient } from '@prisma/client';

loadEnv({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.__thaiThuSoPrisma || new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__thaiThuSoPrisma = prisma;
}

export default prisma;
