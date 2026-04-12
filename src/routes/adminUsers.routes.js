const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const { page, escapeHtml } = require('../ui/ui');

// List users & Create Form
router.get('/admin/users', authRequired, requireRoles('admin'), async (req, res) => {
    const pool = getPool();
    const [roles] = await pool.query(`SELECT id,name FROM roles ORDER BY name`);
    const [users] = await pool.query(`
    SELECT u.id,u.name,u.email,u.no_identitas,r.name role, u.role_id
    FROM users u JOIN roles r ON r.id=u.role_id
    ORDER BY u.id DESC LIMIT 500
  `);

    const roleOptions = (selectedId = null) => roles.map(r =>
        `<option value="${r.id}" ${String(selectedId) === String(r.id) ? 'selected' : ''}>${r.name}</option>`
    ).join('');

    const formCreate = `
    <div class="card">
      <h3 style="margin:0 0 8px">Buat User Baru</h3>
      <form method="POST" action="/admin/users/create" aria-label="Form buat user">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama</label><input name="name" required/></div>
          <div><label>Email</label><input type="email" name="email" required/></div>
          <div><label>Password</label><input type="password" name="password" required/></div>
          <div><label>No Identitas</label><input name="no_identitas"/></div>
          <div><label>Role</label><select name="role_id">${roleOptions()}</select></div>
        </div>
        <div style="margin-top:10px"><button class="btn" type="submit">Simpan</button></div>
      </form>
    </div>`;

    const rows = users.map(u => `
    <tr>
      <td>${u.id}</td>
      <td>${escapeHtml(u.name)}</td>
      <td>${escapeHtml(u.email)}</td>
      <td>${escapeHtml(u.role)}</td>
      <td>${escapeHtml(u.no_identitas || '-')}</td>
      <td style="white-space:nowrap">
        <a class="btn secondary" href="/admin/users/${u.id}/edit">Edit</a>
        <form method="POST" action="/admin/users/${u.id}/delete" style="display:inline" onsubmit="return confirm('Hapus user ini?')">
          <button class="btn secondary" type="submit">Hapus</button>
        </form>
      </td>
    </tr>
  `).join('');

    const table = `
    <div class="card" style="margin-top:16px">
      <h3 style="margin:0 0 8px">Daftar User</h3>
      <div style="overflow:auto">
        <table>
          <thead><tr><th>ID</th><th>Nama</th><th>Email</th><th>Role</th><th>No ID</th><th>Aksi</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="6" class="muted">Belum ada data.</td></tr>'}</tbody>
        </table>
      </div>
    </div>`;

    res.send(page('Register & Daftar User', `
    <div class="grid" style="grid-template-columns:1fr">
      ${formCreate}
      ${table}
    </div>
  `, req.user));
});

// Create Logic
router.post('/admin/users/create', authRequired, requireRoles('admin'), async (req, res) => {
    const { name, email, password, role_id, no_identitas } = req.body;
    const pool = getPool();
    try {
        const hash = await bcrypt.hash(password, 12);
        await pool.query(
            `INSERT INTO users (name,email,password,role_id,no_identitas) VALUES (?,?,?,?,?)`,
            [name, email, hash, role_id || 1, no_identitas || null]
        );
        res.redirect('/admin/users');
    } catch (e) {
        res.status(400).send(page('Register & Daftar User', `
      <div class="card">Gagal membuat user: ${escapeHtml(e.message)}
        <div style="margin-top:8px"><a class="btn secondary" href="/admin/users">Kembali</a></div>
      </div>`, req.user));
    }
});

// Edit Form
router.get('/admin/users/:id/edit', authRequired, requireRoles('admin'), async (req, res) => {
    const userId = req.params.id;
    const pool = getPool();
    const [[u]] = await pool.query(`
    SELECT u.id,u.name,u.email,u.no_identitas,u.role_id,r.name role
    FROM users u JOIN roles r ON r.id=u.role_id
    WHERE u.id=?`, [userId]);
    if (!u) return res.status(404).send(page('Edit User', `<div class="card">User tidak ditemukan. <a class="btn secondary" href="/admin/users">Kembali</a></div>`, req.user));

    const [roles] = await pool.query(`SELECT id,name FROM roles ORDER BY name`);
    const roleOptions = roles.map(r => `<option value="${r.id}" ${String(u.role_id) === String(r.id) ? 'selected' : ''}>${r.name}</option>`).join('');

    res.send(page('Edit User', `
    <div class="card" style="max-width:700px">
      <form method="POST" action="/admin/users/${u.id}/update" aria-label="Form edit user">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama</label><input name="name" value="${escapeHtml(u.name)}" required/></div>
          <div><label>Email</label><input type="email" name="email" value="${escapeHtml(u.email)}" required/></div>
          <div><label>Password (opsional – isi jika ingin diganti)</label><input type="password" name="password" placeholder="Biarkan kosong jika tidak ganti"/></div>
          <div><label>No Identitas</label><input name="no_identitas" value="${escapeHtml(u.no_identitas || '')}"/></div>
          <div><label>Role</label><select name="role_id">${roleOptions}</select></div>
        </div>
        <div style="margin-top:12px;display:flex;gap:8px">
          <button class="btn" type="submit">Simpan Perubahan</button>
          <a class="btn secondary" href="/admin/users">Batal</a>
        </div>
      </form>
    </div>
  `, req.user));
});

// Update Logic
router.post('/admin/users/:id/update', authRequired, requireRoles('admin'), async (req, res) => {
    const userId = req.params.id;
    const { name, email, password, role_id, no_identitas } = req.body;
    const pool = getPool();
    try {
        if (password && password.trim() !== '') {
            const hash = await bcrypt.hash(password, 12);
            await pool.query(
                `UPDATE users SET name=?, email=?, password=?, role_id=?, no_identitas=? WHERE id=?`,
                [name, email, hash, role_id || 1, no_identitas || null, userId]
            );
        } else {
            await pool.query(
                `UPDATE users SET name=?, email=?, role_id=?, no_identitas=? WHERE id=?`,
                [name, email, role_id || 1, no_identitas || null, userId]
            );
        }
        res.redirect('/admin/users');
    } catch (e) {
        res.status(400).send(page('Edit User', `
      <div class="card">Gagal mengubah user: ${escapeHtml(e.message)}
        <div style="margin-top:8px"><a class="btn secondary" href="/admin/users/${userId}/edit">Kembali</a></div>
      </div>`, req.user));
    }
});

// Delete Logic
router.post('/admin/users/:id/delete', authRequired, requireRoles('admin'), async (req, res) => {
    const userId = Number(req.params.id);
    const pool = getPool();
    try {
        if (userId === Number(req.user.id)) {
            return res.status(400).send(page('Daftar User', `
        <div class="card">Tidak bisa menghapus akun Anda sendiri.
          <div style="margin-top:8px"><a class="btn secondary" href="/admin/users">Kembali</a></div>
        </div>`, req.user));
        }
        const [[{ cnt: adminCount }]] = await pool.query(`
      SELECT COUNT(*) cnt FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='admin'`);
        const [[row]] = await pool.query(`SELECT r.name AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`, [userId]);
        if (row && row.role === 'admin' && adminCount <= 1) {
            return res.status(400).send(page('Daftar User', `
        <div class="card">Tidak bisa menghapus admin terakhir.
          <div style="margin-top:8px"><a class="btn secondary" href="/admin/users">Kembali</a></div>
        </div>`, req.user));
        }
        await pool.query(`DELETE FROM users WHERE id=?`, [userId]);
        res.redirect('/admin/users');
    } catch (e) {
        res.status(400).send(page('Daftar User', `
      <div class="card">Gagal menghapus user: ${escapeHtml(e.message)}
        <div style="margin-top:8px"><a class="btn secondary" href="/admin/users">Kembali</a></div>
      </div>`, req.user));
    }
});

module.exports = router;
