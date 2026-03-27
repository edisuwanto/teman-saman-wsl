const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired } = require('../middlewares/auth');
const { page, escapeHtml, fmtDateOnly } = require('../ui/ui');

const NOTIF_ROLES = ['admin', 'pengurus', 'staff_admin', 'staff_hr'];

router.get('/dashboard', authRequired, async (req, res) => {
  const pool = getPool();
  const [[u]] = await pool.query(`SELECT u.id,u.name,u.email,r.name role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`, [req.user.id]);

  const sections = {
    admin: [
      ['Register & Daftar User', '/admin/users'],
      ['Presensi', '/presensi/manage'],
      ['Agenda', '/agenda/manage'],
      ['Data: Pengurus', '/data/pengurus'], ['Data: Karyawan/Asatidz', '/data/karyawan-asatidz'], ['Data: Santri', '/data/santri'], ['Data: Alumni', '/data/alumni'], ['Data: Keluarga Sam\'an', '/data/keluarga-saman'], ['Data: Donatur', '/data/donatur'],
      ['Akademik: Jadwal', '/akademik/jadwal'], ['Akademik: Progress', '/akademik/progress'], ['Akademik: Rapor', '/akademik/rapor'],
      ['Keuangan: Smart', '/keuangan/smart/manage'], ['Keuangan: Coffee Shop', '/keuangan/coffee-shop/manage'], ['Keuangan: Pesantren', '/keuangan/pesantren/manage'],
      ['Stok Gudang', '/gudang/manage'], ['Inventaris Aset', '/inventaris/manage'],
      ['Kritik & Saran', '/kritik-saran/manage'], ['Kontak', '/kontak/manage'],
      ['Izin Penelitian (Kelola)', '/izin-penelitian/manage'],
      ['Tamu', '/tamu/manage'], ['Donasi', '/donasi/manage']
    ],
    pengurus: [
      ['Presensi', '/presensi/manage'],
      ['Agenda', '/agenda/manage'],
      ['Data: Pengurus', '/data/pengurus'], ['Data: Karyawan/Asatidz', '/data/karyawan-asatidz'], ['Data: Santri', '/data/santri'], ['Data: Alumni', '/data/alumni'], ['Data: Keluarga Sam\'an', '/data/keluarga-saman'], ['Data: Donatur', '/data/donatur'],
      ['Akademik: Jadwal', '/akademik/jadwal'], ['Akademik: Progress', '/akademik/progress'], ['Akademik: Rapor', '/akademik/rapor'],
      ['Keuangan: Smart', '/keuangan/smart/manage'], ['Keuangan: Coffee Shop', '/keuangan/coffee-shop/manage'], ['Keuangan: Pesantren', '/keuangan/pesantren/manage'],
      ['Stok Gudang', '/gudang/manage'], ['Inventaris Aset', '/inventaris/manage'],
      ['Kritik & Saran', '/kritik-saran/manage'], ['Kontak', '/kontak/manage'],
      ['Izin Penelitian (Kelola)', '/izin-penelitian/manage'],
      ['Tamu', '/tamu/manage'], ['Donasi', '/donasi/manage']
    ],
    staff_admin: [
      ['Presensi', '/presensi/manage'],
      ['Agenda', '/agenda/manage'],
      ['Data: Pengurus', '/data/pengurus'], ['Data: Karyawan/Asatidz', '/data/karyawan-asatidz'], ['Data: Santri', '/data/santri'], ['Data: Alumni', '/data/alumni'], ['Data: Keluarga Sam\'an', '/data/keluarga-saman'], ['Data: Donatur', '/data/donatur'],
      ['Akademik: Jadwal', '/akademik/jadwal'], ['Akademik: Progress', '/akademik/progress'], ['Akademik: Rapor', '/akademik/rapor'],
      ['Keuangan: Smart', '/keuangan/smart/manage'], ['Keuangan: Coffee Shop', '/keuangan/coffee-shop/manage'], ['Keuangan: Pesantren', '/keuangan/pesantren/manage'],
      ['Stok Gudang', '/gudang/manage'], ['Inventaris Aset', '/inventaris/manage'],
      ['Kritik & Saran', '/kritik-saran/manage'], ['Kontak', '/kontak/manage'],
      ['Izin Penelitian (Kelola)', '/izin-penelitian/manage'],
      ['Tamu', '/tamu/manage'], ['Donasi', '/donasi/manage']
    ],
    staff_hr: [
      ['Presensi', '/presensi/manage'],
      ['Data: Pengurus', '/data/pengurus'], ['Data: Karyawan/Asatidz', '/data/karyawan-asatidz'], ['Data: Santri', '/data/santri'], ['Data: Alumni', '/data/alumni'], ['Data: Keluarga Sam\'an', '/data/keluarga-saman'], ['Data: Donatur', '/data/donatur'],
      ['Akademik: Jadwal', '/akademik/jadwal'], ['Akademik: Progress', '/akademik/progress'], ['Akademik: Rapor', '/akademik/rapor'],
      ['Keuangan: Smart', '/keuangan/smart/manage'], ['Keuangan: Coffee Shop', '/keuangan/coffee-shop/manage'], ['Keuangan: Pesantren', '/keuangan/pesantren/manage'],
      ['Stok Gudang', '/gudang/manage'], ['Inventaris Aset', '/inventaris/manage'],
      ['Kritik & Saran', '/kritik-saran/manage'], ['Kontak', '/kontak/manage'],
      ['Izin Penelitian (Kelola)', '/izin-penelitian/manage'],
      ['Tamu', '/tamu/manage'], ['Donasi', '/donasi/manage']
    ],
    karyawan_asatidz: [
      ['Presensi', '/presensi/manage'],
      ['Tamu', '/tamu/manage']
    ],
    santri: [
      ['Progress Saya', '/akademik/progress'], ['Rapor Saya', '/akademik/rapor']
    ]
  }[u.role] || [];

  // Unified Inbox for authorized roles
  let inboxHtml = '';
  if (NOTIF_ROLES.includes(u.role)) {
    // Fetch all items from both tables
    const [izinRows] = await pool.query(
      `SELECT id, 'izin' AS tipe, nama_lengkap AS pengirim, judul_penelitian AS subjek, is_read, created_at FROM izin_penelitian ORDER BY created_at DESC LIMIT 50`
    );
    const [ksRows] = await pool.query(
      `SELECT id, 'kritik' AS tipe, nama AS pengirim, isi AS subjek, is_read, created_at FROM kritik_saran ORDER BY created_at DESC LIMIT 50`
    );

    // Merge and sort by date descending
    const allItems = [...izinRows, ...ksRows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const unreadCount = allItems.filter(i => Number(i.is_read) !== 1).length;

    const tipeBadge = (tipe) => tipe === 'izin'
      ? '<span style="background:#e67e22;color:#fff;padding:2px 8px;border-radius:10px;font-size:0.75rem;white-space:nowrap">Izin Penelitian</span>'
      : '<span style="background:#8e44ad;color:#fff;padding:2px 8px;border-radius:10px;font-size:0.75rem;white-space:nowrap">Kritik & Saran</span>';

    const rowsHtml = allItems.length > 0 ? allItems.map(item => {
      const isUnread = Number(item.is_read) !== 1;
      const rowStyle = isUnread ? 'background:var(--bg2,#f0f4ff);font-weight:bold' : '';
      const statusBadge = isUnread
        ? '<span style="display:inline-flex;align-items:center;gap:3px;background:#3498db;color:#fff;padding:2px 8px;border-radius:10px;font-size:0.75rem;white-space:nowrap">✉ Baru</span>'
        : '<span style="display:inline-flex;align-items:center;gap:3px;background:#2ecc71;color:#fff;padding:2px 8px;border-radius:10px;font-size:0.75rem;white-space:nowrap">✓ Dibaca</span>';
      const subjekPreview = (item.subjek || '').length > 60 ? item.subjek.substring(0, 60) + '…' : (item.subjek || '-');
      const linkUrl = item.tipe === 'izin' ? '/inbox/read/izin/' + item.id : '/inbox/read/kritik/' + item.id;
      return `
      <tr style="${rowStyle}">
        <td style="text-align:center">${statusBadge}</td>
        <td>${tipeBadge(item.tipe)}</td>
        <td>${escapeHtml(item.pengirim || 'Tanpa Nama')}</td>
        <td><a href="${linkUrl}" style="text-decoration:none;color:inherit">${escapeHtml(subjekPreview)}</a></td>
        <td style="white-space:nowrap;font-size:0.85rem;font-weight:normal" class="muted">${fmtDateOnly(item.created_at)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="5" class="muted">Tidak ada pesan masuk.</td></tr>';

    inboxHtml = `
    <div class="card" style="margin-top:16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
        <h3 style="margin:0">📬 Inbox ${unreadCount > 0 ? `<span style="background:var(--danger,#e74c3c);color:#fff;padding:2px 10px;border-radius:12px;font-size:0.8rem;font-weight:bold;margin-left:6px">${unreadCount} baru</span>` : ''}</h3>
        ${unreadCount > 0 ? `
        <form method="POST" action="/inbox/read-all" style="display:inline">
          <button class="btn secondary" style="padding:4px 12px;font-size:0.8rem" type="submit">✓ Tandai Semua Dibaca</button>
        </form>` : ''}
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th style="width:80px">Status</th>
              <th>Tipe</th>
              <th>Pengirim</th>
              <th>Subjek / Isi</th>
              <th>Tanggal</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>`;
  }

  res.send(page('Dashboard', `
    <div class="card">
      <p>Assalamualaikum, <strong>${escapeHtml(u.name)}</strong> <span class="muted">(${escapeHtml(u.role)})</span></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
        ${sections.map(([t, h]) => `<a class="btn secondary" href="${h}">${t}</a>`).join(' ') || '<span class="muted">Tidak ada menu khusus.</span>'}
      </div>
    </div>
    ${inboxHtml}
  `, u));
});

// Mark as read + redirect to manage page
router.get('/inbox/read/izin/:id', authRequired, async (req, res) => {
  if (!NOTIF_ROLES.includes(req.user.role)) return res.redirect('/dashboard');
  const pool = getPool();
  await pool.query(`UPDATE izin_penelitian SET is_read = 1 WHERE id = ?`, [req.params.id]);
  res.redirect('/izin-penelitian/manage');
});

router.get('/inbox/read/kritik/:id', authRequired, async (req, res) => {
  if (!NOTIF_ROLES.includes(req.user.role)) return res.redirect('/dashboard');
  const pool = getPool();
  await pool.query(`UPDATE kritik_saran SET is_read = 1 WHERE id = ?`, [req.params.id]);
  res.redirect('/kritik-saran/manage');
});

// Mark all as read
router.post('/inbox/read-all', authRequired, async (req, res) => {
  if (!NOTIF_ROLES.includes(req.user.role)) return res.redirect('/dashboard');
  const pool = getPool();
  await pool.query(`UPDATE izin_penelitian SET is_read = 1 WHERE is_read = 0`);
  await pool.query(`UPDATE kritik_saran SET is_read = 1 WHERE is_read = 0`);
  res.redirect('/dashboard');
});

module.exports = router;
