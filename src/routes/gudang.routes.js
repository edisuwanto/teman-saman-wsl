const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const requireGudangWrite = requireRoles('admin', 'pengurus', 'staff_admin');
const { page, escapeHtml, fmtDateOnly, monthOptions } = require('../ui/ui');

// Generic handler for Gudang
async function handleGudangList(req, res, kategori, title, urlBase) {
  const cantWrite = ['karyawan_asatidz', 'staff_hr'].includes(req.user?.role);
  const pool = getPool();
  const [rows] = await pool.query(`SELECT * FROM stok_gudang WHERE kategori=? ORDER BY nama_barang`, [kategori]);

  // Calculate total items?

  const tableHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>${title}</h3>
        ${!cantWrite ? `<a class="btn" href="${urlBase}/create">+ Tambah Barang</a>` : ''}
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Nama Barang</th>
              <th>Jumlah</th>
              <th>Satuan</th>
              <th>Kondisi</th>
              <th>Lokasi</th>
              <th>Update Terakhir</th>
              <th>Deskripsi</th>
              ${!cantWrite ? `<th style="width:100px">Aksi</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
            <tr>
              <td>${escapeHtml(r.nama_barang)}</td>
              <td style="font-weight:bold">${r.jumlah}</td>
              <td>${escapeHtml(r.satuan || '-')}</td>
              <td><span class="chip" style="background:${r.kondisi === 'baik' ? '#d1fae5' : '#fee2e2'};color:${r.kondisi === 'baik' ? '#065f46' : '#991b1b'}">${r.kondisi}</span></td>
              <td>${escapeHtml(r.lokasi || '-')}</td>
              <td>${fmtDateOnly(r.tanggal_update)}</td>
              <td>${escapeHtml(r.deskripsi || '-')}</td>
              ${!cantWrite ? `<td style="white-space:nowrap">
                <a class="btn secondary" href="${urlBase}/${r.id}/edit">Edit</a>
                <form method="POST" action="${urlBase}/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus barang ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger)" type="submit">Hapus</button>
                </form>
              </td>` : ''}
            </tr>
            `).join('') || '<tr><td colspan="8" class="muted">Belum ada data stok.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;
  res.send(page(title, tableHtml, req.user));
}

async function handleGudangCreate(req, res, kategori, title, urlBase) {
  const formHtml = `
    <div class="card">
      <h3>Tambah Barang (${title})</h3>
      <form method="POST" action="${urlBase}/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama Barang</label><input name="nama_barang" required/></div>
          <div><label>Jumlah</label><input type="number" name="jumlah" value="0" required/></div>
          <div><label>Satuan</label><input name="satuan" placeholder="Pcs/Unit/Box"/></div>
          <div><label>Kondisi</label>
            <select name="kondisi">
              <option value="baik">Baik</option>
              <option value="rusak">Rusak</option>
            </select>
          </div>
          <div><label>Lokasi Penyimpanan</label><input name="lokasi"/></div>
          <div><label>Tanggal Update</label><input type="date" name="tanggal_update" value="${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })}"/></div>
          <div style="grid-column:span 2"><label>Deskripsi</label><textarea name="deskripsi"></textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="${urlBase}">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page(`Tambah ${title}`, formHtml, req.user));
}

async function handleGudangPost(req, res, kategori, urlBase) {
  const { nama_barang, jumlah, satuan, kondisi, lokasi, tanggal_update, deskripsi } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO stok_gudang (kategori, nama_barang, jumlah, satuan, kondisi, lokasi, tanggal_update, deskripsi) VALUES (?,?,?,?,?,?,?,?)`,
      [kategori, nama_barang, jumlah, satuan, kondisi, lokasi, tanggal_update, deskripsi]
    );
    res.redirect(urlBase);
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="${urlBase}/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
}

async function handleGudangDelete(req, res, urlBase) {
  const pool = getPool();
  await pool.query(`DELETE FROM stok_gudang WHERE id=?`, [req.params.id]);
  res.redirect(urlBase);
}

async function handleGudangEdit(req, res, kategori, title, urlBase) {
  const pool = getPool();
  const [[row]] = await pool.query(`SELECT * FROM stok_gudang WHERE id=?`, [req.params.id]);
  if (!row) return res.status(404).send(page('Not Found', 'Data tidak ditemukan', req.user));

  const formHtml = `
    <div class="card">
      <h3>Edit Barang (${title})</h3>
      <form method="POST" action="${urlBase}/${row.id}/update">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama Barang</label><input name="nama_barang" value="${escapeHtml(row.nama_barang)}" required/></div>
          <div><label>Jumlah</label><input type="number" name="jumlah" value="${row.jumlah}" required/></div>
          <div><label>Satuan</label><input name="satuan" value="${escapeHtml(row.satuan || '')}"/></div>
          <div><label>Kondisi</label>
            <select name="kondisi">
              <option value="baik" ${row.kondisi === 'baik' ? 'selected' : ''}>Baik</option>
              <option value="rusak" ${row.kondisi === 'rusak' ? 'selected' : ''}>Rusak</option>
            </select>
          </div>
          <div><label>Lokasi Penyimpanan</label><input name="lokasi" value="${escapeHtml(row.lokasi || '')}"/></div>
          <div><label>Tanggal Update</label><input type="date" name="tanggal_update" value="${row.tanggal_update ? new Date(row.tanggal_update).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }) : ''}"/></div>
          <div style="grid-column:span 2"><label>Deskripsi</label><textarea name="deskripsi">${escapeHtml(row.deskripsi || '')}</textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan Perubahan</button>
          <a class="btn secondary" href="${urlBase}">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page(`Edit ${title}`, formHtml, req.user));
}

async function handleGudangUpdate(req, res, urlBase) {
  const { nama_barang, jumlah, satuan, kondisi, lokasi, tanggal_update, deskripsi } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `UPDATE stok_gudang SET nama_barang=?, jumlah=?, satuan=?, kondisi=?, lokasi=?, tanggal_update=?, deskripsi=? WHERE id=?`,
      [nama_barang, jumlah, satuan, kondisi, lokasi, tanggal_update, deskripsi, req.params.id]
    );
    res.redirect(urlBase);
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="${urlBase}/${req.params.id}/edit" class="btn secondary">Kembali</a></div>`, req.user));
  }
}

// IKHWAN
const URL_IKHWAN = '/gudang/ikhwan';
const TITLE_IKHWAN = 'Gudang Pondok Ikhwan';
const KAT_IKHWAN = 'pondok_ikhwan';

router.get(URL_IKHWAN, authRequired, (req, res) => handleGudangList(req, res, KAT_IKHWAN, TITLE_IKHWAN, URL_IKHWAN));
router.get(URL_IKHWAN + '/create', requireGudangWrite, (req, res) => handleGudangCreate(req, res, KAT_IKHWAN, TITLE_IKHWAN, URL_IKHWAN));
router.post(URL_IKHWAN + '/create', requireGudangWrite, (req, res) => handleGudangPost(req, res, KAT_IKHWAN, URL_IKHWAN));
router.get(URL_IKHWAN + '/:id/edit', requireGudangWrite, (req, res) => handleGudangEdit(req, res, KAT_IKHWAN, TITLE_IKHWAN, URL_IKHWAN));
router.post(URL_IKHWAN + '/:id/update', requireGudangWrite, (req, res) => handleGudangUpdate(req, res, URL_IKHWAN));
router.post(URL_IKHWAN + '/:id/delete', requireGudangWrite, (req, res) => handleGudangDelete(req, res, URL_IKHWAN));

// AKHWAT
const URL_AKHWAT = '/gudang/akhwat';
const TITLE_AKHWAT = 'Gudang Pondok Akhwat';
const KAT_AKHWAT = 'pondok_akhwat';

router.get(URL_AKHWAT, authRequired, (req, res) => handleGudangList(req, res, KAT_AKHWAT, TITLE_AKHWAT, URL_AKHWAT));
router.get(URL_AKHWAT + '/create', requireGudangWrite, (req, res) => handleGudangCreate(req, res, KAT_AKHWAT, TITLE_AKHWAT, URL_AKHWAT));
router.post(URL_AKHWAT + '/create', requireGudangWrite, (req, res) => handleGudangPost(req, res, KAT_AKHWAT, URL_AKHWAT));
router.get(URL_AKHWAT + '/:id/edit', requireGudangWrite, (req, res) => handleGudangEdit(req, res, KAT_AKHWAT, TITLE_AKHWAT, URL_AKHWAT));
router.post(URL_AKHWAT + '/:id/update', requireGudangWrite, (req, res) => handleGudangUpdate(req, res, URL_AKHWAT));
router.post(URL_AKHWAT + '/:id/delete', requireGudangWrite, (req, res) => handleGudangDelete(req, res, URL_AKHWAT));

module.exports = router;
