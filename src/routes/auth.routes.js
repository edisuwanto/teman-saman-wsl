const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { getPool } = require('../db/pool');
const { signToken, getUserFromReq } = require('../middlewares/auth');
const { loginLimiter, loginSlowdown } = require('../middlewares/security');
const { page } = require('../ui/ui');

router.get('/login', (req, res) => {
    const u = getUserFromReq(req);
    if (u) return res.redirect('/dashboard');

    res.send(page('Masuk', `
    <div style="display:flex;justify-content:center;padding:20px 0">
    <div class="card" style="max-width:440px;width:100%;padding:32px">
      <div style="text-align:center;margin-bottom:24px">
        <div style="width:56px;height:56px;border-radius:50%;background:var(--brand-soft);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:1.6rem">🔐</div>
        <h2 style="margin:0 0 4px;font-size:1.3rem;color:var(--text)">Masuk ke Akun Anda</h2>
        <p class="muted" style="margin:0;font-size:.88rem">Silakan masuk dengan akun yang sudah terdaftar</p>
      </div>
      <form method="POST" action="/api/login" aria-label="Form Login">
        <div class="form-group">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" required autocomplete="username" placeholder="Masukkan email resmi anda yang terdapat pada sistem."/>
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" required autocomplete="current-password" placeholder="••••••••"/>
        </div>
        <button class="btn w-full" type="submit" style="width:100%;justify-content:center;padding:12px" aria-label="Masuk">Masuk</button>
      </form>
      <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line)">
        <p class="muted" style="font-size:.82rem;line-height:1.6;margin:0;text-align:center">Portal ini didedikasikan untuk operasional dan komunikasi tim Sam'an. Hanya pengguna internal yang memiliki otorisasi yang diizinkan untuk masuk.</p>
      </div>
    </div>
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
