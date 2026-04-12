const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const requireKeuanganWrite = requireRoles('admin', 'pengurus', 'staff_admin');
const { page, escapeHtml, fmtDateOnly, monthOptions, MONTHS } = require('../ui/ui');

// --- SMART & COFFEE SHOP SHARED LOGIC ---

async function handleFinanceList(req, res, title, table, urlBase) {
  const isHr = req.user?.role === 'staff_hr';
  const pool = getPool();
  const [rawRows] = await pool.query(`SELECT * FROM ${table} LIMIT 200`);
  // Sort by month order (Januari → Desember), then by tanggal ASC within same month
  const rows = rawRows.sort((a, b) => {
    const ma = MONTHS.indexOf(a.bulan);
    const mb = MONTHS.indexOf(b.bulan);
    if (ma !== mb) return ma - mb;
    return new Date(a.tanggal) - new Date(b.tanggal);
  });

  // Calculate yearly totals
  const yearlyData = {};
  rows.forEach(r => {
    const year = r.tanggal ? new Date(r.tanggal).getFullYear() : 'Tanpa Tahun';
    if (!yearlyData[year]) yearlyData[year] = { pemasukan: 0, pengeluaran: 0, lastKas: 0 };
    yearlyData[year].pemasukan += Number(r.pemasukan) || 0;
    yearlyData[year].pengeluaran += Number(r.pengeluaran) || 0;
    // Use the latest total_uang_kas per year (rows sorted DESC, so first encountered = latest)
    if (!yearlyData[year]._kasSet) {
      yearlyData[year].lastKas = Number(r.total_uang_kas) || 0;
      yearlyData[year]._kasSet = true;
    }
  });

  const years = Object.keys(yearlyData).sort((a, b) => b - a);
  const yearlyCards = years.map(year => {
    const d = yearlyData[year];
    const saldo = d.pemasukan - d.pengeluaran;
    const saldoColor = saldo >= 0 ? 'var(--success,#27ae60)' : 'var(--danger,#e74c3c)';
    return `
      <div style="flex:1;min-width:220px;padding:16px;border-radius:10px;border:1px solid var(--line,#e5e5e5);background:var(--bg2,#f8f9fa)">
        <h4 style="margin:0 0 10px;font-size:1rem;text-align:center">📅 Tahun ${year}</h4>
        <div style="display:flex;flex-direction:column;gap:6px;font-size:0.9rem">
          <div style="display:flex;justify-content:space-between"><span>Pemasukan</span><strong style="color:var(--success,#27ae60)">Rp ${d.pemasukan.toLocaleString('id-ID')}</strong></div>
          <div style="display:flex;justify-content:space-between"><span>Pengeluaran</span><strong style="color:var(--danger,#e74c3c)">Rp ${d.pengeluaran.toLocaleString('id-ID')}</strong></div>
          <div style="border-top:1px solid var(--line,#ddd);padding-top:6px;margin-top:2px;display:flex;justify-content:space-between"><span>Saldo (Masuk - Keluar)</span><strong style="color:${saldoColor}">Rp ${saldo.toLocaleString('id-ID')}</strong></div>
          <div style="display:flex;justify-content:space-between"><span>Total Kas Terakhir</span><strong>Rp ${d.lastKas.toLocaleString('id-ID')}</strong></div>
        </div>
      </div>`;
  }).join('');

  const summaryHtml = `
    <div class="card" style="margin-bottom:16px">
      <h3 style="margin:0 0 12px">💰 Total Kas Per Tahun</h3>
      ${years.length > 0 ? `<div style="display:flex;gap:12px;flex-wrap:wrap">${yearlyCards}</div>` : '<p class="muted">Belum ada data keuangan.</p>'}
    </div>`;

  const tableHtml = `
    ${summaryHtml}
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>${title}</h3>
        ${!isHr ? `<a class="btn" href="${urlBase}/create">+ Input Data</a>` : ''}
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Bulan</th>
              <th>Pemasukan</th>
              <th>Pengeluaran</th>
              <th>Total Kas</th>
              <th>Keterangan</th>
              ${!isHr ? `<th style="width:100px">Aksi</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
            <tr>
              <td>${fmtDateOnly(r.tanggal)}</td>
              <td>${escapeHtml(r.bulan || '-')}</td>
              <td style="color:var(--success)">${Number(r.pemasukan).toLocaleString('id-ID')}</td>
              <td style="color:var(--danger)">${Number(r.pengeluaran).toLocaleString('id-ID')}</td>
              <td><strong>${(Number(r.pemasukan) - Number(r.pengeluaran)).toLocaleString('id-ID')}</strong></td>
              <td>${escapeHtml(r.keterangan || '-')}</td>
              ${!isHr ? `<td style="white-space:nowrap">
                <a class="btn secondary" href="${urlBase}/${r.id}/edit">Edit</a>
                <form method="POST" action="${urlBase}/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus data ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger)" type="submit">Hapus</button>
                </form>
              </td>` : ''}
            </tr>
            `).join('') || '<tr><td colspan="7" class="muted">Belum ada data.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;
  res.send(page(title, tableHtml, req.user));
}

async function handleFinanceCreate(req, res, title, urlBase) {
  const formHtml = `
    <div class="card">
      <h3>Input ${title}</h3>
      <form method="POST" action="${urlBase}/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Tanggal</label><input type="date" name="tanggal" required/></div>
          <div><label>Bulan</label>
            <select name="bulan">${monthOptions()}</select>
          </div>
          <div><label>Pemasukan (Rp)</label><input type="number" name="pemasukan" value="0"/></div>
          <div><label>Pengeluaran (Rp)</label><input type="number" name="pengeluaran" value="0"/></div>
          <div style="grid-column:span 2"><label>Keterangan</label><textarea name="keterangan"></textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="${urlBase}">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page(`Input ${title}`, formHtml, req.user));
}

async function handleFinancePost(req, res, table, urlBase) {
  const { tanggal, bulan, pemasukan, pengeluaran, keterangan } = req.body;
  const total_uang_kas = (Number(pemasukan) || 0) - (Number(pengeluaran) || 0);
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO ${table} (tanggal, bulan, pemasukan, pengeluaran, total_uang_kas, keterangan) VALUES (?,?,?,?,?,?)`,
      [tanggal, bulan, pemasukan, pengeluaran, total_uang_kas, keterangan]
    );
    res.redirect(urlBase);
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="${urlBase}/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
}

async function handleFinanceDelete(req, res, table, urlBase) {
  const pool = getPool();
  await pool.query(`DELETE FROM ${table} WHERE id=?`, [req.params.id]);
  res.redirect(urlBase);
}

async function handleFinanceEdit(req, res, title, table, urlBase) {
  const pool = getPool();
  const [[row]] = await pool.query(`SELECT * FROM ${table} WHERE id=?`, [req.params.id]);
  if (!row) return res.status(404).send(page('Not Found', 'Data tidak ditemukan', req.user));

  const formHtml = `
    <div class="card">
      <h3>Edit ${title}</h3>
      <form method="POST" action="${urlBase}/${row.id}/update">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Tanggal</label><input type="date" name="tanggal" value="${row.tanggal ? new Date(row.tanggal).toISOString().split('T')[0] : ''}" required/></div>
          <div><label>Bulan</label>
            <select name="bulan">${monthOptions(row.bulan)}</select>
          </div>
          <div><label>Pemasukan (Rp)</label><input type="number" name="pemasukan" value="${row.pemasukan || 0}"/></div>
          <div><label>Pengeluaran (Rp)</label><input type="number" name="pengeluaran" value="${row.pengeluaran || 0}"/></div>
          <div style="grid-column:span 2"><label>Keterangan</label><textarea name="keterangan">${escapeHtml(row.keterangan || '')}</textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan Perubahan</button>
          <a class="btn secondary" href="${urlBase}">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page(`Edit ${title}`, formHtml, req.user));
}

async function handleFinanceUpdate(req, res, table, urlBase) {
  const { tanggal, bulan, pemasukan, pengeluaran, keterangan } = req.body;
  const total_uang_kas = (Number(pemasukan) || 0) - (Number(pengeluaran) || 0);
  const pool = getPool();
  try {
    await pool.query(
      `UPDATE ${table} SET tanggal=?, bulan=?, pemasukan=?, pengeluaran=?, total_uang_kas=?, keterangan=? WHERE id=?`,
      [tanggal, bulan, pemasukan, pengeluaran, total_uang_kas, keterangan, req.params.id]
    );
    res.redirect(urlBase);
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="${urlBase}/${req.params.id}/edit" class="btn secondary">Kembali</a></div>`, req.user));
  }
}

// SMART
router.get('/keuangan/smart', authRequired, (req, res) => handleFinanceList(req, res, 'Keuangan Smart', 'smart', '/keuangan/smart'));
router.get('/keuangan/smart/create', requireKeuanganWrite, (req, res) => handleFinanceCreate(req, res, 'Keuangan Smart', '/keuangan/smart'));
router.post('/keuangan/smart/create', requireKeuanganWrite, (req, res) => handleFinancePost(req, res, 'smart', '/keuangan/smart'));
router.get('/keuangan/smart/:id/edit', requireKeuanganWrite, (req, res) => handleFinanceEdit(req, res, 'Keuangan Smart', 'smart', '/keuangan/smart'));
router.post('/keuangan/smart/:id/update', requireKeuanganWrite, (req, res) => handleFinanceUpdate(req, res, 'smart', '/keuangan/smart'));
router.post('/keuangan/smart/:id/delete', requireKeuanganWrite, (req, res) => handleFinanceDelete(req, res, 'smart', '/keuangan/smart'));

// COFFEE SHOP
router.get('/keuangan/coffee-shop', authRequired, (req, res) => handleFinanceList(req, res, 'Keuangan Coffee Shop', 'coffee_shop', '/keuangan/coffee-shop'));
router.get('/keuangan/coffee-shop/create', requireKeuanganWrite, (req, res) => handleFinanceCreate(req, res, 'Keuangan Coffee Shop', '/keuangan/coffee-shop'));
router.post('/keuangan/coffee-shop/create', requireKeuanganWrite, (req, res) => handleFinancePost(req, res, 'coffee_shop', '/keuangan/coffee-shop'));
router.get('/keuangan/coffee-shop/:id/edit', requireKeuanganWrite, (req, res) => handleFinanceEdit(req, res, 'Keuangan Coffee Shop', 'coffee_shop', '/keuangan/coffee-shop'));
router.post('/keuangan/coffee-shop/:id/update', requireKeuanganWrite, (req, res) => handleFinanceUpdate(req, res, 'coffee_shop', '/keuangan/coffee-shop'));
router.post('/keuangan/coffee-shop/:id/delete', requireKeuanganWrite, (req, res) => handleFinanceDelete(req, res, 'coffee_shop', '/keuangan/coffee-shop'));

// PESANTREN
router.get('/keuangan/pesantren', authRequired, async (req, res) => {
  const isHr = req.user?.role === 'staff_hr';
  const pool = getPool();
  const [rows] = await pool.query(`SELECT * FROM pesantren_keuangan ORDER BY tanggal DESC LIMIT 100`);

  // Hitung saldo simple (optional, or just show list)

  const tableHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>Keuangan Pesantren</h3>
        ${!isHr ? `<a class="btn" href="/keuangan/pesantren/create">+ Transaksi Baru</a>` : ''}
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Transaksi</th>
              <th>Jenis</th>
              <th>Jumlah</th>
              <th>Keterangan</th>
              ${!isHr ? `<th style="width:100px">Aksi</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
            <tr>
              <td>${fmtDateOnly(r.tanggal)}</td>
              <td>${escapeHtml(r.nama_transaksi)}</td>
              <td><span class="chip" style="background:${r.jenis === 'pemasukan' ? '#d1fae5' : '#fee2e2'};color:${r.jenis === 'pemasukan' ? '#065f46' : '#991b1b'}">${r.jenis}</span></td>
              <td>${Number(r.jumlah).toLocaleString('id-ID')}</td>
              <td>${escapeHtml(r.keterangan || '-')}</td>
              ${!isHr ? `<td style="white-space:nowrap">
                 <form method="POST" action="/keuangan/pesantren/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus transaksi ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger)" type="submit">Hapus</button>
                </form>
              </td>` : ''}
            </tr>
            `).join('') || '<tr><td colspan="6" class="muted">Belum ada transaksi.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;
  res.send(page('Keuangan Pesantren', tableHtml, req.user));
});

router.get('/keuangan/pesantren/create', requireKeuanganWrite, (req, res) => {
  const formHtml = `
    <div class="card">
      <h3>Input Transaksi Pesantren</h3>
      <form method="POST" action="/keuangan/pesantren/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Tanggal</label><input type="date" name="tanggal" required/></div>
          <div><label>Nama Transaksi</label><input name="nama_transaksi" required/></div>
          <div><label>Jenis</label>
            <select name="jenis" required>
              <option value="pemasukan">Pemasukan</option>
              <option value="pengeluaran">Pengeluaran</option>
            </select>
          </div>
          <div><label>Jumlah (Rp)</label><input type="number" name="jumlah" required/></div>
          <div style="grid-column:span 2"><label>Keterangan</label><textarea name="keterangan"></textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/keuangan/pesantren">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page('Input Transaksi', formHtml, req.user));
});

router.post('/keuangan/pesantren/create', requireKeuanganWrite, async (req, res) => {
  const { tanggal, nama_transaksi, jenis, jumlah, keterangan } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO pesantren_keuangan (tanggal, nama_transaksi, jenis, jumlah, keterangan) VALUES (?,?,?,?,?)`,
      [tanggal, nama_transaksi, jenis, jumlah, keterangan]
    );
    res.redirect('/keuangan/pesantren');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/keuangan/pesantren/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/keuangan/pesantren/:id/delete', requireKeuanganWrite, async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM pesantren_keuangan WHERE id=?`, [req.params.id]);
  res.redirect('/keuangan/pesantren');
});

module.exports = router;
