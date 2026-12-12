import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { normalizeDatabaseUrl } from './databaseUrl.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DB_SSL: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('7d'),
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  TICK_CRON: z.string().default('*/5 * * * *'),
  TICK_MINUTES: z.coerce.number().int().positive().default(5),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Cấu hình môi trường chưa hợp lệ:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const normalizedDatabaseUrl = normalizeDatabaseUrl(parsed.data.DATABASE_URL, parsed.data.DB_SSL);
process.env.DATABASE_URL = normalizedDatabaseUrl;

export const env = {
  ...parsed.data,
  DATABASE_URL: normalizedDatabaseUrl,
};
