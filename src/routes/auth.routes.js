const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const { getPool } = require('../db/pool');
const { signToken, getUserFromReq } = require('../middlewares/auth');
const { loginLimiter, loginSlowdown } = require('../middlewares/security');
const { page } = require('../ui/ui');

router.get('/login', (req, res) => {
    const u = getUserFromReq(req);
    if (u) return res.redirect('/dashboard');

    res.send(page('Masuk', `
    <div class="card" style="max-width:460px">
      <form method="POST" action="/api/login" aria-label="Form Login">
        <div style="display:grid;gap:10px">
          <div><label for="email">Email</label><input id="email" name="email" type="email" required autocomplete="username" placeholder="Masukkan email anda yang sudah terdaftar pada sistem."/></div>
          <div><label for="password">Password</label><input id="password" name="password" type="password" required autocomplete="current-password" placeholder="••••••••"/></div>
          <button class="btn" type="submit" aria-label="Masuk">Masuk</button>
          <p class="muted">Keamanan data adalah prioritas kami. Portal ini didedikasikan sepenuhnya untuk operasional dan komunikasi tim Sam\\'an. Untuk melindungi informasi sensitif, hanya pengguna internal yang memiliki otorisasi yang diizinkan untuk masuk.</p>
          <p class="muted">Pastikan Anda memasukkan email dan kata sandi resmi untuk akses yang aman.</p>

        </div>
      </form>
    </div>
  `));
});

router.post('/api/login', loginLimiter, loginSlowdown, async (req, res) => {
    const { email, password } = req.body;
    const pool = getPool();

    const [rows] = await pool.query(`
    SELECT u.id,u.name,u.email,u.password,r.name role
    FROM users u JOIN roles r ON r.id=u.role_id WHERE u.email=? LIMIT 1`, [email]);

    if (!rows[0]) return res.status(401).send(page('Login Gagal', `<div class="card">Email tidak ditemukan. <a href="/login">Kembali</a></div>`));

    const ok = await bcrypt.compare(password, rows[0].password);
    if (!ok) return res.status(401).send(page('Login Gagal', `<div class="card">Password salah. <a href="/login">Kembali</a></div>`));

    const token = signToken({ id: rows[0].id, name: rows[0].name, email: rows[0].email, role: rows[0].role });
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 });
    res.redirect('/dashboard');
});

router.get('/logout', (req, res) => {
    res.clearCookie('token');
    res.redirect('/login');
});

module.exports = router;
