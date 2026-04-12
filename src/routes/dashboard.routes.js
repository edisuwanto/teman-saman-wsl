const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired } = require('../middlewares/auth');
const { page, escapeHtml, fmtDateOnly } = require('../ui/ui');

const NOTIF_ROLES = ['admin', 'pengurus', 'staff_admin', 'staff_hr'];

router.get('/dashboard', authRequired, async (req, res) => {
  const pool = getPool();
  const [[u]] = await pool.query(`SELECT u.id,u.name,u.email,r.name role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?`, [req.user.id]);

  // Dashboard menu items: [title, href, icon, description]
  const sections = {
    admin: [
      ['Register & Daftar User', '/admin/users', '👥', 'Kelola akun pengguna dan registrasi baru'],
      ['Presensi', '/presensi/manage', '✅', 'Pantau dan kelola kehadiran harian'],
      ['Agenda', '/agenda/manage', '📅', 'Atur jadwal kegiatan dan acara pesantren'],
      ['Kritik & Saran', '/kritik-saran/manage', '💬', 'Lihat masukan dari warga pesantren'],
      ['Izin Penelitian', '/izin-penelitian/manage', '📋', 'Kelola permohonan izin penelitian'],
      ['Tamu', '/tamu/manage', '🤝', 'Data kunjungan tamu pesantren'],
      ['Donasi', '/donasi/manage', '💝', 'Kelola donasi dan bantuan masuk']
    ],
    pengurus: [
      ['Meeting Zoom', 'https://us06web.zoom.us/j/82149988684?pwd=VWNHcjNkdDBzTkpzSGt1bmtocllMdz09', '📹', 'Gabung rapat daring via Zoom'],
      ['Presensi', '/presensi/manage', '✅', 'Pantau dan kelola kehadiran harian'],
      ['Agenda', '/agenda/manage', '📅', 'Atur jadwal kegiatan dan acara pesantren'],
      ['Kritik & Saran', '/kritik-saran/manage', '💬', 'Lihat masukan dari warga pesantren'],
      ['Izin Penelitian', '/izin-penelitian/manage', '📋', 'Kelola permohonan izin penelitian'],
      ['Tamu', '/tamu/manage', '🤝', 'Data kunjungan tamu pesantren'],
      ['Donasi', '/donasi/manage', '💝', 'Kelola donasi dan bantuan masuk']
    ],
    staff_admin: [
      ['Presensi', '/presensi/manage', '✅', 'Pantau dan kelola kehadiran harian'],
      ['Agenda', '/agenda/manage', '📅', 'Atur jadwal kegiatan dan acara'],
      ['Izin Penelitian', '/izin-penelitian/manage', '📋', 'Kelola permohonan izin penelitian'],
      ['Tamu', '/tamu/manage', '🤝', 'Data kunjungan tamu pesantren'],
      ['Donasi', '/donasi/manage', '💝', 'Kelola donasi dan bantuan masuk']
    ],
    staff_hr: [
      ['Presensi', '/presensi/manage', '✅', 'Pantau dan kelola kehadiran harian'],
      ['Izin Penelitian', '/izin-penelitian/manage', '📋', 'Kelola permohonan izin penelitian'],
      ['Tamu', '/tamu/manage', '🤝', 'Data kunjungan tamu pesantren'],
      ['Donasi', '/donasi/manage', '💝', 'Kelola donasi dan bantuan masuk']
    ],
    karyawan_asatidz: [
      ['Presensi', '/presensi/manage', '✅', 'Catat dan lihat riwayat kehadiran Anda']
    ],
    santri: [
      ['Progress Saya', '/akademik/progress', '📊', 'Lihat perkembangan akademik dan hafalan'],
      ['Rapor Saya', `/akademik/rapor/santri/${u.id}`, '📝', 'Akses rapor dan nilai semester']
    ]
  }[u.role] || [];

  // Build card-grid HTML for menu items
  const menuCardsHtml = sections.length > 0 ? sections.map(([title, href, icon, desc]) => {
    const isExternal = href.startsWith('http');
    return `
      <a href="${href}" ${isExternal ? 'target="_blank" rel="noopener"' : ''} style="
        display:flex; flex-direction:column; align-items:center; text-align:center;
        padding:24px 16px 20px; border-radius:var(--radius); border:1px solid var(--line);
        background:var(--bg-elev); text-decoration:none; color:var(--text);
        box-shadow:0 4px 14px rgba(7,48,28,.06);
        transition:transform 200ms, box-shadow 200ms, border-color 200ms;
        position:relative; overflow:hidden;
      " onmouseover="this.style.transform='translateY(-4px)';this.style.boxShadow='0 12px 28px rgba(31,158,105,.15)';this.style.borderColor='var(--brand)'"
         onmouseout="this.style.transform='';this.style.boxShadow='0 4px 14px rgba(7,48,28,.06)';this.style.borderColor='var(--line)'">
        <div style="
          font-size:2.2rem; width:56px; height:56px; display:flex; align-items:center; justify-content:center;
          border-radius:16px; background:linear-gradient(135deg, var(--brand-soft), #e0f5eb);
          margin-bottom:12px; box-shadow:0 4px 12px rgba(31,158,105,.1);
        ">${icon}</div>
        <div style="font-weight:700; font-size:0.95rem; margin-bottom:4px; color:var(--brand-700)">${title}</div>
        <div style="font-size:0.82rem; color:var(--muted); line-height:1.4">${desc}</div>
      </a>`;
  }).join('') : '<div style="grid-column:1/-1;text-align:center;padding:20px" class="muted">Tidak ada menu khusus.</div>';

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

  // Role label mapping for nicer display
  const roleLabels = {
    admin: 'Administrator',
    pengurus: 'Pengurus',
    staff_admin: 'Staff Admin',
    staff_hr: 'Staff HR',
    karyawan_asatidz: 'Karyawan / Asatidz',
    santri: 'Santri'
  };

  res.send(page('Dashboard', `
    <div class="card" style="margin-bottom:20px">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
        <div style="width:50px;height:50px;border-radius:50%;background:linear-gradient(135deg,var(--brand),var(--brand-600));display:flex;align-items:center;justify-content:center;font-size:1.5rem;color:#fff;font-weight:bold;flex-shrink:0">${(u.name || '?')[0].toUpperCase()}</div>
        <div>
          <p style="margin:0;font-size:1.15rem"><strong>Assalamualaikum, ${escapeHtml(u.name)}</strong></p>
          <p style="margin:2px 0 0;font-size:0.88rem" class="muted">${roleLabels[u.role] || u.role} — Semoga harimu penuh keberkahan 🤲</p>
        </div>
      </div>
    </div>

    <div style="display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));margin-bottom:8px">
      ${menuCardsHtml}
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
