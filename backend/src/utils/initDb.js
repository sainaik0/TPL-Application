const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { getDbConfig } = require('../config/database');

function resolveSchemaPath() {
  const candidates = [
    path.resolve(__dirname, '../config/schema.sql'),
    path.resolve(__dirname, '../../../database/schema.sql'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Could not locate schema.sql in backend/src/config or database/');
}

async function initDb() {
  const schemaPath = resolveSchemaPath();
  const rawSql = fs.readFileSync(schemaPath, 'utf8');
  const config = getDbConfig();
  const dbName = config.database || 'tpl_cricket';
  const skipCreateDb =
    process.env.DB_SKIP_CREATE_DB === 'true' ||
    Boolean(process.env.MYSQLDATABASE || process.env.MYSQL_URL);

  let sql = rawSql;
  if (skipCreateDb) {
    sql = sql
      .replace(/CREATE DATABASE IF NOT EXISTS[^;]+;/i, '')
      .replace(/USE\s+tpl_cricket\s*;/i, '');
  } else if (dbName !== 'tpl_cricket' && /^[a-zA-Z0-9_]+$/.test(dbName)) {
    sql = sql.replace(/\btpl_cricket\b/g, dbName);
  }

  const { database: _omitDb, ...baseConfig } = config;

  let connection;
  try {
    connection = await mysql.createConnection({
      ...baseConfig,
      ...(skipCreateDb ? { database: dbName } : {}),
      multipleStatements: true,
    });
  } catch (err) {
    if (skipCreateDb && err.code === 'ER_BAD_DB_ERROR') {
      sql =
        dbName !== 'tpl_cricket' && /^[a-zA-Z0-9_]+$/.test(dbName)
          ? rawSql.replace(/\btpl_cricket\b/g, dbName)
          : rawSql;
      connection = await mysql.createConnection({
        ...baseConfig,
        multipleStatements: true,
      });
    } else {
      throw err;
    }
  }

  try {
    await connection.query(sql);
    console.log(`Database and tables initialized successfully (database: ${dbName})`);
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  initDb()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Failed to initialize database:', err.message);
      process.exit(1);
    });
}

module.exports = initDb;
