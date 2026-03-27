const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const { page, escapeHtml } = require('../ui/ui');

const ALLOWED = ['admin', 'pengurus', 'staff_admin', 'staff_hr'];

const JENIS_LABEL = { 'uang': 'Uang', 'barang': 'Barang', 'uang_barang': 'Uang & Barang' };

// Manage Donasi (List)
router.get('/donasi/manage', authRequired, requireRoles(...ALLOWED), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query(`SELECT * FROM donasi_beranda ORDER BY id DESC LIMIT 100`);

  const tableHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">Kelola Donasi</h3>
        <a class="btn" href="/donasi/create">+ Tambah Donasi</a>
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Nama Donatur</th>
              <th>Kontak</th>
              <th>Jenis</th>
              <th>Metode</th>
              <th>Penerima</th>
              <th>Bank Tujuan</th>
              <th>Keterangan</th>
              <th style="width:100px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length > 0 ? rows.map(r => `
            <tr>
              <td>${escapeHtml(r.nama_donatur || '-')}</td>
              <td>${escapeHtml(r.kontak || '-')}</td>
              <td>${escapeHtml(JENIS_LABEL[r.jenis] || r.jenis || '-')}</td>
              <td>${escapeHtml(r.metode || '-')}</td>
              <td>${escapeHtml(r.penerima || '-')}</td>
              <td>${escapeHtml(r.bank_tujuan || '-')}</td>
              <td>${escapeHtml(r.keterangan || '-')}</td>
              <td style="white-space:nowrap">
                <form method="POST" action="/donasi/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus data donasi ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:0.8rem" type="submit">Hapus</button>
                </form>
              </td>
            </tr>
            `).join('') : '<tr><td colspan="8" class="muted">Belum ada data donasi.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  res.send(page('Kelola Donasi', tableHtml, req.user));
});

// Create Form
router.get('/donasi/create', authRequired, requireRoles(...ALLOWED), (req, res) => {
  const formHtml = `
    <div class="card">
      <h3>Tambah Donasi</h3>
      <form method="POST" action="/donasi/create" id="formDonasi">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama Donatur</label><input name="nama_donatur" required/></div>
          <div><label>Kontak</label><input name="kontak" placeholder="No HP / Email"/></div>
          <div style="grid-column:span 2">
            <label>Jenis Donasi</label>
            <div style="display:flex;gap:20px;margin-top:4px">
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:normal">
                <input type="radio" name="jenis" value="uang" required class="jenis-radio"/> Uang
              </label>
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:normal">
                <input type="radio" name="jenis" value="barang" class="jenis-radio"/> Barang
              </label>
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:normal">
                <input type="radio" name="jenis" value="uang_barang" class="jenis-radio"/> Uang & Barang
              </label>
            </div>
          </div>
          <div id="metode-wrap">
            <label>Metode</label>
            <select name="metode">
              <option value="">-- Pilih --</option>
              <option value="cash">Cash</option>
              <option value="transfer">Transfer</option>
            </select>
          </div>
          <div><label>Penerima</label><input name="penerima"/></div>
          <div id="bank-wrap">
            <label>Bank Tujuan</label>
            <select name="bank_tujuan">
              <option value="">-- Pilih (Jika Transfer) --</option>
              <option value="BSI">BSI</option>
              <option value="Mandiri">Mandiri</option>
              <option value="BCA">BCA</option>
            </select>
          </div>
          <div style="grid-column:span 2"><label>Keterangan</label><textarea name="keterangan" rows="3"></textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/donasi/manage">Batal</a>
        </div>
      </form>
    </div>
    <script>
    (function(){
      var radios = document.querySelectorAll('.jenis-radio');
      var metodeWrap = document.getElementById('metode-wrap');
      var bankWrap = document.getElementById('bank-wrap');
      var metodeSelect = document.querySelector('select[name="metode"]');
      var bankSelect = document.querySelector('select[name="bank_tujuan"]');

      function toggle() {
        var checked = document.querySelector('input[name="jenis"]:checked');
        if (checked && checked.value === 'barang') {
          metodeWrap.style.display = 'none';
          bankWrap.style.display = 'none';
          if (metodeSelect) metodeSelect.value = '';
          if (bankSelect) bankSelect.value = '';
        } else {
          metodeWrap.style.display = '';
          bankWrap.style.display = '';
        }
      }

      for (var i = 0; i < radios.length; i++) {
        radios[i].addEventListener('change', toggle);
      }
      toggle();
    })();
    </script>`;
  res.send(page('Tambah Donasi', formHtml, req.user));
});

// Create Action
router.post('/donasi/create', authRequired, requireRoles(...ALLOWED), async (req, res) => {
  const { nama_donatur, kontak, jenis, metode, penerima, bank_tujuan, keterangan } = req.body;
  const pool = getPool();
  // If jenis is 'barang', clear metode and bank_tujuan
  const finalMetode = jenis === 'barang' ? null : (metode || null);
  const finalBank = jenis === 'barang' ? null : (bank_tujuan || null);
  try {
    await pool.query(
      `INSERT INTO donasi_beranda (nama_donatur, kontak, jenis, metode, penerima, bank_tujuan, keterangan) VALUES (?,?,?,?,?,?,?)`,
      [nama_donatur, kontak || null, jenis, finalMetode, penerima || null, finalBank, keterangan || null]
    );
    res.redirect('/donasi/manage');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/donasi/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

// Delete Action
router.post('/donasi/:id/delete', authRequired, requireRoles(...ALLOWED), async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM donasi_beranda WHERE id=?`, [req.params.id]);
  res.redirect('/donasi/manage');
});

module.exports = router;
