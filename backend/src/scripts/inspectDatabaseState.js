import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import mysql from 'mysql2/promise';
import { Prisma } from '@prisma/client';
import { buildMysql2SslConfig } from '../config/databaseUrl.js';

loadEnv({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('[DATABASE_INCOMPLETE] Khong tim thay DATABASE_URL trong backend/.env.');
  process.exit(20);
}

const parsed = new URL(databaseUrl);
const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
const ssl = buildMysql2SslConfig(databaseUrl, process.env.DB_SSL);
let connection;

try {
  connection = await mysql.createConnection({
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
    charset: 'utf8mb4',
    connectTimeout: 10_000,
    ...(ssl ? { ssl } : {}),
  });

  const [tableRows] = await connection.query(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = ?',
    ['BASE TABLE'],
  );
  const actualTables = new Map(tableRows.map((row) => [String(row.TABLE_NAME).toLowerCase(), row.TABLE_NAME]));
  const models = Prisma.dmmf.datamodel.models;
  const coreTables = ['user', 'thanh'];
  const hasCoreData = coreTables.some((name) => actualTables.has(name));

  if (!hasCoreData && actualTables.size === 0) {
    console.log('[DATABASE_EMPTY] Database chua co bang; setup se tao schema va nap du lieu mau.');
    process.exit(10);
  }

  const missingTables = models
    .map((model) => model.dbName || model.name)
    .filter((name) => !actualTables.has(name.toLowerCase()));

  const [columnRows] = await connection.query(
    'SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()',
  );
  const columnsByTable = new Map();
  for (const row of columnRows) {
    const table = String(row.TABLE_NAME).toLowerCase();
    if (!columnsByTable.has(table)) columnsByTable.set(table, new Set());
    columnsByTable.get(table).add(String(row.COLUMN_NAME).toLowerCase());
  }

  const missingColumns = [];
  for (const model of models) {
    const table = (model.dbName || model.name).toLowerCase();
    const actualColumns = columnsByTable.get(table);
    if (!actualColumns) continue;
    for (const field of model.fields.filter((item) => item.kind === 'scalar' || item.kind === 'enum')) {
      const column = field.dbName || field.name;
      if (!actualColumns.has(column.toLowerCase())) missingColumns.push(`${model.name}.${column}`);
    }
  }

  if (missingTables.length || missingColumns.length) {
    console.error('[DATABASE_INCOMPLETE] Database da co du lieu nhung chua khop schema hien tai.');
    if (missingTables.length) console.error(`Thieu bang: ${missingTables.slice(0, 20).join(', ')}`);
    if (missingColumns.length) console.error(`Thieu cot: ${missingColumns.slice(0, 30).join(', ')}`);
    console.error('Khong chay prisma db push de tranh xung dot khoa ngoai. Hay dung bo cap nhat dung phien ban.');
    process.exit(20);
  }

  console.log(`[DATABASE_READY] ${models.length} model da co du bang va cot. Bo qua db push/seed de bao toan du lieu.`);
} catch (error) {
  console.error(`[DATABASE_INCOMPLETE] Khong kiem tra duoc schema: ${error.message}`);
  process.exit(20);
} finally {
  await connection?.end();
}
