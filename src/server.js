const app = require('./app');
const { initDatabase } = require('./db/init');
const { PORT } = require('./config/env');

async function startServer() {
    let dbError = null;
    try {
        // 1. Initialize Database & Migrations
        await initDatabase();
        console.log('Database connected and initialized.');
    } catch (err) {
        console.error('Failed to start database:', err);
        dbError = err; // Simpan error, jangan matikan server
    }

    // 2. Start Listening terlepas DB error atau tidak
    // Jika DB error, tampilkan di layar website
    app.use((req, res, next) => {
        if (dbError) {
            res.status(500).send(`<h1>Database Error:</h1><pre>${dbError.stack}</pre>`);
        } else {
            next();
        }
    });

    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

startServer();
