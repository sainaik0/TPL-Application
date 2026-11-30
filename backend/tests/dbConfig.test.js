const test = require('node:test');
const assert = require('node:assert/strict');
const { getDbConfig } = require('../src/config/database');

test('getDbConfig supports Railway MYSQL* variables when DB_* are unset', () => {
  const prev = { ...process.env };
  try {
    delete process.env.DB_HOST;
    delete process.env.DB_PORT;
    delete process.env.DB_USER;
    delete process.env.DB_PASSWORD;
    delete process.env.DB_NAME;
    process.env.MYSQLHOST = 'mysql.railway.internal';
    process.env.MYSQLPORT = '3306';
    process.env.MYSQLUSER = 'root';
    process.env.MYSQLPASSWORD = 'secret-value';
    process.env.MYSQLDATABASE = 'railway';

    const cfg = getDbConfig();
    assert.equal(cfg.host, 'mysql.railway.internal');
    assert.equal(cfg.port, 3306);
    assert.equal(cfg.user, 'root');
    assert.equal(cfg.password, 'secret-value');
    assert.equal(cfg.database, 'railway');
  } finally {
    process.env = prev;
  }
});

test('getDbConfig parses MYSQL_URL fallback', () => {
  const prev = { ...process.env };
  try {
    delete process.env.DB_HOST;
    delete process.env.DB_PORT;
    delete process.env.DB_USER;
    delete process.env.DB_PASSWORD;
    delete process.env.DB_NAME;
    delete process.env.MYSQLHOST;
    delete process.env.MYSQLPORT;
    delete process.env.MYSQLUSER;
    delete process.env.MYSQLPASSWORD;
    delete process.env.MYSQLDATABASE;
    process.env.MYSQL_URL = 'mysql://root:pass123@example.proxy.rlwy.net:12345/railway';

    const cfg = getDbConfig();
    assert.equal(cfg.host, 'example.proxy.rlwy.net');
    assert.equal(cfg.port, 12345);
    assert.equal(cfg.user, 'root');
    assert.equal(cfg.password, 'pass123');
    assert.equal(cfg.database, 'railway');
  } finally {
    process.env = prev;
  }
});
