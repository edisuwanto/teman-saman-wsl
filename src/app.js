const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
const { setupSecurity } = require('./middlewares/security');

// Initialize Express App
const app = express();

// 1. Security Middlewares (Helmet, RateLimit, HPP, etc.)
setupSecurity(app);

// 2. Parsers
app.use(cookieParser());

// 3. Static Folders
const ASSETS_DIR = path.join(__dirname, '../assets');
if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR);
app.use('/assets', express.static(ASSETS_DIR, { maxAge: '30d', immutable: true }));

const UPLOAD_DIR = path.join(__dirname, '../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));

// 4. Routes (Imported)
// We will require them here. Note that some routes need `app` or specific middlewares.
// For modularity, we'll try to use express.Router() in the route files, 
// but since the original code was one big file, we'll start by requiring them and passing `app`.

// Auto-register routes strategy or manual? Manual for now for control.
const homeRoutes = require('./routes/home.routes');
const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const adminUsersRoutes = require('./routes/adminUsers.routes');
const dataRoutes = require('./routes/data.routes');
const akademikRoutes = require('./routes/akademik.routes');
const keuanganRoutes = require('./routes/keuangan.routes');
const gudangRoutes = require('./routes/gudang.routes');
const inventarisRoutes = require('./routes/inventaris.routes');
const kritikSaranRoutes = require('./routes/kritikSaran.routes');
const kontakRoutes = require('./routes/kontak.routes');
const presensiRoutes = require('./routes/presensi.routes');
const izinPenelitianRoutes = require('./routes/izinPenelitian.routes');
const agendaRoutes = require('./routes/agenda.routes');
const tamuRoutes = require('./routes/tamu.routes');
const donasiRoutes = require('./routes/donasi.routes');

// Mount Routes
app.use('/', homeRoutes);
app.use('/', authRoutes);
app.use('/', dashboardRoutes);
app.use('/', adminUsersRoutes);
app.use('/', dataRoutes);
app.use('/', akademikRoutes);
app.use('/', keuanganRoutes);
app.use('/', gudangRoutes);
app.use('/', inventarisRoutes);
app.use('/', kritikSaranRoutes);
app.use('/', kontakRoutes);
app.use('/', presensiRoutes);
app.use('/', izinPenelitianRoutes);
app.use('/', agendaRoutes);
app.use('/', tamuRoutes);
app.use('/', donasiRoutes);

// Fallback / 404 (optional, but good practice)
app.use((req, res) => {
    res.status(404).send('Not Found'); // Or custom page()
});

module.exports = app;
