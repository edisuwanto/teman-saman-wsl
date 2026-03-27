const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const { page, escapeHtml, fmtDateOnly } = require('../ui/ui');

const ALLOWED = ['admin', 'pengurus', 'staff_admin', 'staff_hr'];
const BULAN_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Manage Tamu (List) — grouped by month, filterable by year & month
router.get('/tamu/manage', authRequired, requireRoles(...ALLOWED), async (req, res) => {
  const pool = getPool();
  const selYear = req.query.year || '';
  const selMonth = req.query.month || '';

  let query = `SELECT * FROM tamu`;
  const params = [];
  const conditions = [];
  if (selYear) { conditions.push(`YEAR(tanggal_kunjungan) = ?`); params.push(selYear); }
  if (selMonth) { conditions.push(`MONTH(tanggal_kunjungan) = ?`); params.push(selMonth); }
  if (conditions.length) query += ` WHERE ` + conditions.join(' AND ');
  query += ` ORDER BY tanggal_kunjungan ASC, id ASC`;

  const [rows] = await pool.query(query, params);

  // Get distinct years for filter
  const [yearRows] = await pool.query(`SELECT DISTINCT YEAR(tanggal_kunjungan) AS y FROM tamu WHERE tanggal_kunjungan IS NOT NULL ORDER BY y DESC`);
  const years = yearRows.map(r => r.y);

  // Group rows by month-year
  const grouped = {};
  rows.forEach(r => {
    if (!r.tanggal_kunjungan) return;
    const dt = new Date(r.tanggal_kunjungan);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    if (!grouped[key]) grouped[key] = { year: dt.getFullYear(), month: dt.getMonth(), rows: [] };
    grouped[key].rows.push(r);
  });
  const sortedKeys = Object.keys(grouped).sort();

  // Filter form
  const filterHtml = `
    <div class="card" style="margin-bottom:16px">
      <form method="GET" action="/tamu/manage" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">
        <div>
          <label>Tahun</label>
          <select name="year" style="min-width:100px">
            <option value="">Semua</option>
            ${years.map(y => `<option value="${y}" ${String(y) === selYear ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
        </div>
        <div>
          <label>Bulan</label>
          <select name="month" style="min-width:140px">
            <option value="">Semua</option>
            ${BULAN_NAMES.map((b, i) => `<option value="${i + 1}" ${String(i + 1) === selMonth ? 'selected' : ''}>${b}</option>`).join('')}
          </select>
        </div>
        <button class="btn" type="submit">Tampilkan</button>
        <a class="btn secondary" href="/tamu/manage">Reset</a>
      </form>
    </div>`;

  // Grouped tables
  let bodyHtml = '';
  if (sortedKeys.length === 0) {
    bodyHtml = `<div class="card"><p class="muted">Belum ada data tamu.</p></div>`;
  } else {
    for (const key of sortedKeys) {
      const g = grouped[key];
      const monthLabel = `${BULAN_NAMES[g.month]} ${g.year}`;
      bodyHtml += `
      <div class="card" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <h4 style="margin:0">📋 ${monthLabel} (${g.rows.length} tamu)</h4>
          <a class="btn secondary" style="padding:4px 10px;font-size:0.8rem" href="/tamu/download?year=${g.year}&month=${g.month + 1}">📥 Download CSV</a>
        </div>
        <div style="overflow:auto">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Tujuan</th>
                <th>Kontak</th>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th style="width:100px">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${g.rows.map(r => `
              <tr>
                <td>${escapeHtml(r.nama || '-')}</td>
                <td>${escapeHtml(r.tujuan || '-')}</td>
                <td>${escapeHtml(r.kontak || '-')}</td>
                <td>${r.tanggal_kunjungan ? fmtDateOnly(r.tanggal_kunjungan) : '-'}</td>
                <td>${escapeHtml(r.keterangan || '-')}</td>
                <td style="white-space:nowrap">
                  <form method="POST" action="/tamu/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus data tamu ini?')">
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
      <h3 style="margin:0">Kelola Tamu</h3>
      <a class="btn" href="/tamu/create">+ Tambah Tamu</a>
    </div>
    ${filterHtml}
    ${bodyHtml}`;

  res.send(page('Kelola Tamu', pageHtml, req.user));
});

// Download CSV per Month
router.get('/tamu/download', authRequired, requireRoles(...ALLOWED), async (req, res) => {
  const { year, month } = req.query;
  if (!year || !month) return res.redirect('/tamu/manage');
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT * FROM tamu WHERE YEAR(tanggal_kunjungan) = ? AND MONTH(tanggal_kunjungan) = ? ORDER BY tanggal_kunjungan ASC`,
    [year, month]
  );

  const monthName = BULAN_NAMES[parseInt(month) - 1] || month;
  const filename = `Tamu_${monthName}_${year}.csv`;

  // Build CSV
  const csvEscape = (v) => {
    if (!v) return '';
    const s = String(v);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const header = 'Nama,Tujuan,Kontak,Tanggal Kunjungan,Keterangan';
  const lines = rows.map(r => {
    const tgl = r.tanggal_kunjungan ? fmtDateOnly(r.tanggal_kunjungan) : '';
    return [
      csvEscape(r.nama),
      csvEscape(r.tujuan),
      csvEscape(r.kontak),
      csvEscape(tgl),
      csvEscape(r.keterangan)
    ].join(',');
  });

  const csv = '\uFEFF' + header + '\n' + lines.join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

// Create Form
router.get('/tamu/create', authRequired, requireRoles(...ALLOWED), (req, res) => {
  const formHtml = `
    <div class="card">
      <h3>Tambah Tamu</h3>
      <form method="POST" action="/tamu/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama</label><input name="nama" required/></div>
          <div><label>Kontak</label><input name="kontak" placeholder="No HP / Email"/></div>
          <div><label>Tujuan Kunjungan</label><input name="tujuan" required/></div>
          <div><label>Tanggal Kunjungan</label><input type="date" name="tanggal_kunjungan" required/></div>
          <div style="grid-column:span 2"><label>Keterangan</label><textarea name="keterangan" rows="2"></textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/tamu/manage">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page('Tambah Tamu', formHtml, req.user));
});

// Create Action
router.post('/tamu/create', authRequired, requireRoles(...ALLOWED), async (req, res) => {
  const { nama, tujuan, kontak, tanggal_kunjungan, keterangan } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO tamu (nama, tujuan, kontak, tanggal_kunjungan, keterangan) VALUES (?,?,?,?,?)`,
      [nama, tujuan, kontak || null, tanggal_kunjungan, keterangan || null]
    );
    res.redirect('/tamu/manage');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/tamu/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

// Delete Action
router.post('/tamu/:id/delete', authRequired, requireRoles(...ALLOWED), async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM tamu WHERE id=?`, [req.params.id]);
  res.redirect('/tamu/manage');
});

module.exports = router;
