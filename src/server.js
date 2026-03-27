const app = require('./app');
const { initDatabase } = require('./db/init');
const { PORT } = require('./config/env');

async function startServer() {
    try {
        // 1. Initialize Database & Migrations
        await initDatabase();
        console.log('Database connected and initialized.');

        // 2. Start Listening
        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}

startServer();
