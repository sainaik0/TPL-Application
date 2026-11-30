const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

function parseMysqlUrl(rawUrl) {
  if (!rawUrl) return {};
  try {
    const parsed = new URL(rawUrl);
    return {
      host: parsed.hostname || undefined,
      port: parsed.port ? Number(parsed.port) : undefined,
      user: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      database: parsed.pathname ? parsed.pathname.replace(/^\//, '') : undefined,
    };
  } catch {
    return {};
  }
}

function getDbConfig() {
  const fromUrl = parseMysqlUrl(process.env.MYSQL_URL || process.env.DATABASE_URL);
  const sslConfig =
    process.env.DB_SSL === 'true'
      ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } }
      : {};

  return {
    host: process.env.DB_HOST || process.env.MYSQLHOST || fromUrl.host || 'localhost',
    port: Number(process.env.DB_PORT || process.env.MYSQLPORT || fromUrl.port || 3306),
    user: process.env.DB_USER || process.env.MYSQLUSER || fromUrl.user || 'root',
    password:
      process.env.DB_PASSWORD ??
      process.env.MYSQLPASSWORD ??
      fromUrl.password ??
      '',
    database:
      process.env.DB_NAME || process.env.MYSQLDATABASE || fromUrl.database || 'tpl_cricket',
    ...sslConfig,
  };
}

const dbConfig = getDbConfig();

const pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
});

async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

module.exports = {
  pool,
  query,
  withTransaction,
  testConnection,
  getDbConfig,
};
