const mysql = require('mysql2/promise');
const { DB_HOST, DB_PORT, DB_USER, DB_PASS, DB_NAME } = require('../config/env');

// We utilize a simple object holder to allow 'initDatabase' to initialize the pool 
// and other modules to import it.
const db = {
    pool: null
};

// Accessor to ensure pool is initialized before use
function getPool() {
    if (!db.pool) {
        throw new Error('Database pool not initialized. Call initDatabase() first.');
    }
    return db.pool;
}

async function createPoolConnection() {
    db.pool = await mysql.createPool({
        host: DB_HOST,
        port: DB_PORT,
        user: DB_USER,
        password: DB_PASS,
        database: DB_NAME,
        waitForConnections: true,
        connectionLimit: 10
    });
    return db.pool;
}

module.exports = {
    db,
    getPool,
    createPoolConnection
};
