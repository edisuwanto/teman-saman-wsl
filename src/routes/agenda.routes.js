const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const { page, escapeHtml, fmtDateOnly, fmtTime24Dot } = require('../ui/ui');

// Manage Agenda (List)
router.get('/agenda/manage', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query(`SELECT * FROM agenda_bulan ORDER BY tanggal_event ASC, jam_mulai ASC`);

  const hariNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const bulanNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const getHari = (d) => { if (!d) return '-'; const dt = new Date(d); return hariNames[dt.getDay()] || '-'; };

  // Group rows by month-year
  const grouped = {};
  rows.forEach(r => {
    if (!r.tanggal_event) return;
    const dt = new Date(r.tanggal_event);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    if (!grouped[key]) grouped[key] = { year: dt.getFullYear(), month: dt.getMonth(), rows: [] };
    grouped[key].rows.push(r);
  });

  const sortedKeys = Object.keys(grouped).sort();

  let bodyHtml = '';
  if (sortedKeys.length === 0) {
    bodyHtml = `<div class="card"><p class="muted">Belum ada agenda.</p></div>`;
  } else {
    for (const key of sortedKeys) {
      const g = grouped[key];
      const monthLabel = `${bulanNames[g.month]} ${g.year}`;
      bodyHtml += `
      <div class="card" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <h4 style="margin:0">📅 ${monthLabel}</h4>
          <form method="POST" action="/agenda/delete-month" style="display:inline" onsubmit="return confirm('Hapus SEMUA agenda di bulan ${monthLabel}?')">
            <input type="hidden" name="year" value="${g.year}"/>
            <input type="hidden" name="month" value="${g.month + 1}"/>
            <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 10px;font-size:0.8rem" type="submit">🗑 Hapus Semua Bulan Ini</button>
          </form>
        </div>
        <div style="overflow:auto">
          <table>
            <thead>
              <tr>
                <th>Hari</th>
                <th>Tanggal</th>
                <th>Waktu</th>
                <th>Acara</th>
                <th>Lokasi</th>
                <th>Penyelenggara</th>
                <th>Pendamping</th>
                <th style="width:100px">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${g.rows.map(r => `
              <tr>
                <td>${getHari(r.tanggal_event)}</td>
                <td>${fmtDateOnly(r.tanggal_event)}</td>
                <td>${fmtTime24Dot(r.jam_mulai)} - ${fmtTime24Dot(r.jam_selesai)}</td>
                <td>${escapeHtml(r.acara)}</td>
                <td>${escapeHtml(r.lokasi || '-')}</td>
                <td>${escapeHtml(r.penyelenggara || '-')}</td>
                <td>${escapeHtml(r.pendamping || '-')}</td>
                <td style="white-space:nowrap">
                  <form method="POST" action="/agenda/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus agenda ini?')">
                    <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:0.8rem" type="submit">Hapus</button>
                  </form>
                </td>
              </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
    }
  }

  const pageHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <h3 style="margin:0">Kelola Agenda</h3>
      <a class="btn" href="/agenda/create">+ Tambah Agenda</a>
    </div>
    ${bodyHtml}`;

  res.send(page('Kelola Agenda', pageHtml, req.user));
});

// Create Form
router.get('/agenda/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), (req, res) => {
  const formHtml = `
    <div class="card">
      <h3>Tambah Agenda</h3>
      <form method="POST" action="/agenda/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Tanggal</label><input type="date" name="tanggal_event" required/></div>
          
          <div><label>Jam Mulai</label><input type="time" name="jam_mulai"/>
             <small class="muted" style="display:block;margin-top:4px">Format: HH:mm</small>
          </div>
          <div><label>Jam Selesai</label><input type="time" name="jam_selesai"/>
             <small class="muted" style="display:block;margin-top:4px">Format: HH:mm</small>
          </div>

          <div><label>Nama Acara</label><input name="acara" required/></div>
          <div><label>Lokasi</label><input name="lokasi"/></div>
          <div><label>Penyelenggara</label><input name="penyelenggara"/></div>
          <div><label>Pendamping</label><input name="pendamping"/></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/agenda/manage">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page('Input Agenda', formHtml, req.user));
});

// Create Action
router.post('/agenda/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const { tanggal_event, jam_mulai, jam_selesai, acara, lokasi, penyelenggara, pendamping } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO agenda_bulan (tanggal_event, jam_mulai, jam_selesai, acara, lokasi, penyelenggara, pendamping) VALUES (?,?,?,?,?,?,?)`,
      [tanggal_event, jam_mulai || null, jam_selesai || null, acara, lokasi, penyelenggara, pendamping]
    );
    res.redirect('/agenda/manage');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/agenda/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

// Delete Single Agenda
router.post('/agenda/:id/delete', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM agenda_bulan WHERE id=?`, [req.params.id]);
  res.redirect('/agenda/manage');
});

// Delete All Agenda by Month
router.post('/agenda/delete-month', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const { year, month } = req.body;
  const pool = getPool();
  await pool.query(
    `DELETE FROM agenda_bulan WHERE YEAR(tanggal_event) = ? AND MONTH(tanggal_event) = ?`,
    [year, month]
  );
  res.redirect('/agenda/manage');
});

module.exports = router;
