const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const requireInventarisWrite = requireRoles('admin', 'pengurus', 'staff_admin');
const { page, escapeHtml, fmtDateOnly } = require('../ui/ui');

router.get('/inventaris', authRequired, async (req, res) => {
  const cantWrite = ['karyawan_asatidz', 'staff_hr'].includes(req.user?.role);
  const pool = getPool();
  const [rows] = await pool.query(`SELECT * FROM inventaris_aset ORDER BY id ASC`);

  const tableHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>Inventaris Aset</h3>
        ${!cantWrite ? `<a class="btn" href="/inventaris/create">+ Tambah Aset</a>` : ''}
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama Aset</th>
              <th>Merek/Tahun</th>
              <th>Jumlah</th>
              <th>Kondisi</th>
              <th>Lokasi</th>
              <th>Keterangan</th>
              ${!cantWrite ? `<th style="width:100px">Aksi</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
            <tr>
              <td>${escapeHtml(r.kode_barang || '-')}</td>
              <td>${escapeHtml(r.nama_aset)}</td>
              <td>${escapeHtml(r.merek || '-')} / ${r.tahun || '-'}</td>
              <td>${r.jumlah}</td>
              <td><span class="chip" style="background:${r.kondisi === 'baik' ? '#d1fae5' : '#fee2e2'};color:${r.kondisi === 'baik' ? '#065f46' : '#991b1b'}">${r.kondisi}</span></td>
              <td>${escapeHtml(r.lokasi || '-')}</td>
              <td>${escapeHtml(r.keterangan || '-')}</td>
              ${!cantWrite ? `<td style="white-space:nowrap">
                <a class="btn secondary" href="/inventaris/${r.id}/edit">Edit</a>
                <form method="POST" action="/inventaris/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus aset ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger)" type="submit">Hapus</button>
                </form>
              </td>` : ''}
            </tr>
            `).join('') || '<tr><td colspan="8" class="muted">Belum ada aset.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;
  res.send(page('Inventaris Aset', tableHtml, req.user));
});

router.get('/inventaris/create', requireInventarisWrite, (req, res) => {
  const formHtml = `
    <div class="card">
      <h3>Tambah Aset</h3>
      <form method="POST" action="/inventaris/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Kode Barang (Unik)</label><input name="kode_barang" required/></div>
          <div><label>Nama Aset</label><input name="nama_aset" required/></div>
          <div><label>Merek</label><input name="merek"/></div>
          <div><label>Tahun Perolehan</label><input type="number" name="tahun" placeholder="2025"/></div>
          <div><label>Asal Perolehan</label><input name="asal_perolehan"/></div>
          <div><label>Jumlah</label><input type="number" name="jumlah" value="1"/></div>
          <div><label>Kondisi</label>
            <select name="kondisi">
              <option value="baik">Baik</option>
              <option value="rusak">Rusak</option>
            </select>
          </div>
          <div><label>Lokasi</label><input name="lokasi"/></div>
          <div><label>Tanggal Input</label><input type="date" name="tanggal_input" value="${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })}"/></div>
          <div style="grid-column:span 2"><label>Keterangan</label><textarea name="keterangan"></textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/inventaris">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page('Tambah Aset', formHtml, req.user));
});

router.post('/inventaris/create', requireInventarisWrite, async (req, res) => {
  const { kode_barang, nama_aset, merek, tahun, asal_perolehan, jumlah, kondisi, lokasi, tanggal_input, keterangan } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO inventaris_aset (kode_barang, nama_aset, merek, tahun, asal_perolehan, jumlah, kondisi, lokasi, tanggal_input, keterangan) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [kode_barang, nama_aset, merek, tahun, asal_perolehan, jumlah, kondisi, lokasi, tanggal_input, keterangan]
    );
    res.redirect('/inventaris');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/inventaris/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/inventaris/:id/delete', requireInventarisWrite, async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM inventaris_aset WHERE id=?`, [req.params.id]);
  res.redirect('/inventaris');
});

router.get('/inventaris/:id/edit', requireInventarisWrite, async (req, res) => {
  const pool = getPool();
  const [[row]] = await pool.query(`SELECT * FROM inventaris_aset WHERE id=?`, [req.params.id]);
  if (!row) return res.status(404).send(page('Not Found', 'Aset tidak ditemukan', req.user));

  const formHtml = `
    <div class="card">
      <h3>Edit Aset</h3>
      <form method="POST" action="/inventaris/${row.id}/update">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Kode Barang (Unik)</label><input name="kode_barang" value="${escapeHtml(row.kode_barang)}" required/></div>
          <div><label>Nama Aset</label><input name="nama_aset" value="${escapeHtml(row.nama_aset)}" required/></div>
          <div><label>Merek</label><input name="merek" value="${escapeHtml(row.merek || '')}"/></div>
          <div><label>Tahun Perolehan</label><input type="number" name="tahun" value="${row.tahun || ''}"/></div>
          <div><label>Asal Perolehan</label><input name="asal_perolehan" value="${escapeHtml(row.asal_perolehan || '')}"/></div>
          <div><label>Jumlah</label><input type="number" name="jumlah" value="${row.jumlah}"/></div>
          <div><label>Kondisi</label>
            <select name="kondisi">
              <option value="baik" ${row.kondisi === 'baik' ? 'selected' : ''}>Baik</option>
              <option value="rusak" ${row.kondisi === 'rusak' ? 'selected' : ''}>Rusak</option>
            </select>
          </div>
          <div><label>Lokasi</label><input name="lokasi" value="${escapeHtml(row.lokasi || '')}"/></div>
          <div><label>Tanggal Input</label><input type="date" name="tanggal_input" value="${row.tanggal_input ? new Date(row.tanggal_input).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }) : ''}"/></div>
          <div style="grid-column:span 2"><label>Keterangan</label><textarea name="keterangan">${escapeHtml(row.keterangan || '')}</textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan Perubahan</button>
          <a class="btn secondary" href="/inventaris">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page('Edit Aset', formHtml, req.user));
});

router.post('/inventaris/:id/update', requireInventarisWrite, async (req, res) => {
  const { kode_barang, nama_aset, merek, tahun, asal_perolehan, jumlah, kondisi, lokasi, tanggal_input, keterangan } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `UPDATE inventaris_aset SET kode_barang=?, nama_aset=?, merek=?, tahun=?, asal_perolehan=?, jumlah=?, kondisi=?, lokasi=?, tanggal_input=?, keterangan=? WHERE id=?`,
      [kode_barang, nama_aset, merek, tahun, asal_perolehan, jumlah, kondisi, lokasi, tanggal_input, keterangan, req.params.id]
    );
    res.redirect('/inventaris');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/inventaris/${req.params.id}/edit" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

module.exports = router;
