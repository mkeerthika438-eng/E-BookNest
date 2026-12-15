// MySQL connection pool for E-BookNest Digital Library Platform
require('dotenv').config();
const mysql = require('mysql2/promise');

function buildDbConfig() {
  const connectionUrl =
    process.env.DB_URL ||
    process.env.MYSQL_URL ||
    process.env.DATABASE_URL ||
    '';

  const useSsl =
    process.env.DB_SSL === 'true' ||
    (connectionUrl && connectionUrl.includes('ssl-mode=REQUIRED'));

  const sslConfig = useSsl
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
    : undefined;

  if (connectionUrl) {
    const parsed = new URL(connectionUrl);
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, '') || 'ebooknest',
      ssl: sslConfig,
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
      queueLimit: 0,
      dateStrings: true,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      connectTimeout: 15000,
      multipleStatements: true
    };
  }

  return {
    host: process.env.DB_HOST || process.env.MYSQLHOST || 'localhost',
    user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
    password:
      process.env.DB_PASSWORD !== undefined
        ? process.env.DB_PASSWORD
        : process.env.MYSQLPASSWORD || '',
    database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'ebooknest',
    port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
    ssl: sslConfig,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
    queueLimit: 0,
    dateStrings: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    connectTimeout: 15000,
    multipleStatements: true
  };
}

const pool = mysql.createPool(buildDbConfig());

async function checkDbHealth() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return { ok: true };
  } finally {
    conn.release();
  }
}

// Non-blocking boot sanity check
if (process.env.NODE_ENV !== 'test') {
  checkDbHealth()
    .then(() => console.log('✅ MySQL connected: ebooknest pool ready'))
    .catch((err) => {
      console.error('❌ MySQL connection failed:', err.message);
      console.error('   Check DB_URL or DB_HOST/DB_USER/DB_PASSWORD/DB_NAME/DB_SSL values.');
    });
}

pool.checkDbHealth = checkDbHealth;
module.exports = pool;
