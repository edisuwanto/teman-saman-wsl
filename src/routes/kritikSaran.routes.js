const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { page, escapeHtml, fmtDateOnly } = require('../ui/ui');
const { authRequired, requireRoles } = require('../middlewares/auth');

const MANAGE_ROLES = ['admin', 'pengurus', 'staff_admin', 'staff_hr'];

// Manage page — table view for authorized roles
router.get('/kritik-saran/manage', authRequired, requireRoles(...MANAGE_ROLES), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query(`SELECT * FROM kritik_saran ORDER BY created_at DESC`);

  const bodyHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">Kelola Kritik & Saran</h3>
        <span class="muted">${rows.length} pesan</span>
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Nama</th>
              <th>Kontak</th>
              <th>Isi Pesan</th>
              <th style="width:80px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length > 0 ? rows.map(r => `
            <tr>
              <td style="white-space:nowrap">${fmtDateOnly(r.created_at)}</td>
              <td>${escapeHtml(r.nama || '-')}</td>
              <td>${escapeHtml(r.kontak || '-')}</td>
              <td>${escapeHtml(r.isi || '-')}</td>
              <td style="white-space:nowrap">
                <form method="POST" action="/kritik-saran/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus pesan ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:0.8rem" type="submit">Hapus</button>
                </form>
              </td>
            </tr>
            `).join('') : '<tr><td colspan="5" class="muted">Belum ada kritik & saran.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  res.send(page('Kelola Kritik & Saran', bodyHtml, req.user));
});

// Public Form & List (if admin)
router.get('/kritik-saran', async (req, res) => {
  const pool = getPool();
  // Check if user is admin/pengurus to show list
  let isAdmin = false;
  if (req.user && ['admin', 'pengurus', 'staff_admin'].includes(req.user.role)) {
    isAdmin = true;
  }

  let listHtml = '';
  if (isAdmin) {
    const [rows] = await pool.query(`SELECT * FROM kritik_saran ORDER BY created_at DESC LIMIT 50`);
    const rowsHtml = rows.map(r => `
          <div class="card" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between">
              <strong>${escapeHtml(r.nama)} <span class="muted">(${escapeHtml(r.kontak)})</span></strong>
              <small class="muted">${fmtDateOnly(r.created_at)}</small>
            </div>
            <p style="margin:8px 0">${escapeHtml(r.isi)}</p>
            <form method="POST" action="/kritik-saran/${r.id}/delete" onsubmit="return confirm('Hapus pesan ini?')">
               <button class="btn secondary" style="padding:4px 8px;font-size:0.8rem;color:var(--danger)" type="submit">Hapus</button>
            </form>
          </div>
        `).join('') || '<p class="muted">Belum ada kritik & saran.</p>';

    listHtml = `
        <div style="margin-top:32px">
          <div class="hr"></div>
          <h3>Daftar Masuk (Admin View)</h3>
          ${rowsHtml}
        </div>`;
  }

  const formHtml = `
    <div class="card">
      <h3 style="margin-top:0">Kirim Kritik & Saran</h3>
      <p class="muted">Masukan Anda sangat berharga bagi kemajuan Pesantren Sam'an.</p>
      <form method="POST" action="/kritik-saran">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama (Opsional)</label><input name="nama" placeholder="Hamba Allah"/></div>
          <div><label>Kontak (Opsional)</label><input name="kontak" placeholder="No HP / Email"/></div>
          <div style="grid-column:span 2"><label>Isi Pesan</label><textarea name="isi" required rows="4"></textarea></div>
        </div>
        <div style="margin-top:16px">
          <button class="btn" type="submit">Kirim Pesan</button>
        </div>
      </form>
    </div>
    ${listHtml}
    `;

  res.send(page('Kritik & Saran', formHtml, req.user));
});

router.post('/kritik-saran', async (req, res) => {
  const { nama, kontak, isi } = req.body;
  const pool = getPool();
  try {
    await pool.query(`INSERT INTO kritik_saran (nama, kontak, isi) VALUES (?,?,?)`, [nama || 'Tanpa Nama', kontak || '-', isi]);
    res.send(page('Terima Kasih', `
          <div class="card" style="text-align:center">
            <h3>Pesan Terkirim</h3>
            <p>Terima kasih atas kritik dan saran yang Anda berikan.</p>
            <a class="btn" href="/kritik-saran">Kembali</a>
          </div>
        `, req.user));
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal mengirim: ${escapeHtml(e.message)}<br><a href="/kritik-saran" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/kritik-saran/:id/delete', authRequired, requireRoles(...MANAGE_ROLES), async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM kritik_saran WHERE id=?`, [req.params.id]);
  res.redirect('/kritik-saran/manage');
});

module.exports = router;
