import mysql from 'mysql2/promise';
import { buildMysql2SslConfig } from '../config/databaseUrl.js';

const config = {
  host: process.env.SETUP_DB_HOST || '127.0.0.1',
  port: Number(process.env.SETUP_DB_PORT || 3306),
  user: process.env.SETUP_DB_USER || 'root',
  password: process.env.SETUP_DB_PASSWORD || '',
  database: process.env.SETUP_DB_NAME || 'thai_thu_so',
};

if (!/^[A-Za-z0-9_]+$/.test(config.database)) {
  console.error('Tên database chỉ được chứa chữ, số và dấu gạch dưới.');
  process.exit(1);
}

const syntheticUrl = `mysql://${encodeURIComponent(config.user)}@${config.host}:${config.port}/${config.database}`;
const ssl = buildMysql2SslConfig(process.env.DATABASE_URL || syntheticUrl, process.env.DB_SSL);

let connection;
try {
  connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    connectTimeout: 10_000,
    charset: 'utf8mb4',
    ...(ssl ? { ssl } : {}),
  });

  const escapedName = `\`${config.database}\``;
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS ${escapedName} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  const [rows] = await connection.query('SELECT VERSION() AS version');
  console.log(`MySQL ${rows[0].version}: database ${config.database} đã sẵn sàng.`);
} catch (error) {
  const messages = {
    ECONNREFUSED: 'Không kết nối được MySQL Server. Hãy mở MySQL Workbench và bảo đảm dịch vụ MySQL đang chạy.',
    ER_ACCESS_DENIED_ERROR: 'MySQL từ chối đăng nhập. Kiểm tra lại User và mật khẩu đang dùng trong Workbench.',
    ER_DBACCESS_DENIED_ERROR: 'Tài khoản MySQL không có quyền tạo database.',
  };
  console.error(messages[error.code] || `Không thể tạo database: ${error.message}`);
  process.exit(1);
} finally {
  await connection?.end();
}
