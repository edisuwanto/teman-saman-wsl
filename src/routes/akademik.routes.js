const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { getPool } = require('../db/pool');
const { authRequired, requireRoles, getUserFromReq } = require('../middlewares/auth');
const { page, escapeHtml, monthOptions, MONTHS } = require('../ui/ui');
const { kelasOpts, keputusanLabels, sikapLabels, raporFormStyle, raporFormScript, raporFormSections } = require('./rapor-helpers');

// --- JADWAL PELAJARAN ---

router.get('/akademik/jadwal', async (req, res) => {
  const pool = getPool();
  const user = req.user || getUserFromReq(req);
  const canEdit = user && ['admin', 'pengurus', 'staff_admin'].includes(user.role);
  const { tahunjaran, semester } = req.query;

  let q = 'SELECT * FROM jadwal_pelajaran WHERE 1=1';
  const params = [];
  if (tahunjaran) { q += ' AND tahun_ajaran=?'; params.push(tahunjaran); }
  if (semester) { q += ' AND semester=?'; params.push(semester); }
  q += ' ORDER BY FIELD(hari,"Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"), jam_mulai';
  const [rows] = await pool.query(q, params);

  const [years] = await pool.query('SELECT DISTINCT tahun_ajaran FROM jadwal_pelajaran ORDER BY tahun_ajaran DESC');

  const scheduleHtml = rows.length ? `
    <div class="card"><div style="overflow:auto"><table><thead><tr>
      <th>Hari</th><th>Jam</th><th>Mata Pelajaran</th><th>Kelas</th><th>Semester</th><th>Pengajar</th><th>Tahun Ajaran</th>
      ${canEdit ? '<th>Aksi</th>' : ''}
    </tr></thead><tbody>
    ${rows.map(r => `<tr>
      <td>${escapeHtml(r.hari)}</td><td>${r.jam_mulai || '-'} - ${r.jam_selesai || '-'}</td>
      <td>${escapeHtml(r.mata_pelajaran)}</td><td>${escapeHtml(r.kelas || '-')}</td>
      <td>${r.semester ? r.semester.charAt(0).toUpperCase() + r.semester.slice(1) : '-'}</td>
      <td>${escapeHtml(r.pengajar || '-')}</td><td>${escapeHtml(r.tahun_ajaran || '-')}</td>
      ${canEdit ? `<td><form method="POST" action="/akademik/jadwal/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus?')"><button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:.85rem" type="submit">Hapus</button></form></td>` : ''}
    </tr>`).join('')}
    </tbody></table></div></div>` : '<div class="card muted">Belum ada jadwal pelajaran.</div>';

  const pageHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px">
        <h3>Jadwal Pelajaran</h3>
        ${canEdit ? `<a class="btn" href="/akademik/jadwal/create">+ Tambah Jadwal</a>` : ''}
      </div>

      <!-- Filter Form -->
      <form method="GET" action="/akademik/jadwal" style="margin-bottom:20px; padding:16px; background:var(--bg); border-radius:12px; border:1px solid var(--line)">
        <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px; align-items:end">
          
          <!-- Tahun Ajaran -->
          <div>
            <label>Tahun Ajaran</label>
            <select name="tahunjaran">
              <option value="">Semua Tahun</option>
              ${years.map(y => `<option value="${y.tahun_ajaran}" ${tahunjaran === y.tahun_ajaran ? 'selected' : ''}>${y.tahun_ajaran}</option>`).join('')}
            </select>
          </div>

          <!-- Semester -->
          <div>
            <label>Semester</label>
            <select name="semester" id="filterSemester">
              <option value="">Semua Semester</option>
              <option value="ganjil" ${semester === 'ganjil' ? 'selected' : ''}>Ganjil</option>
              <option value="genap" ${semester === 'genap' ? 'selected' : ''}>Genap</option>
            </select>
          </div>

          <div style="display:flex; gap:10px">
            <button type="submit" class="btn" style="flex:1">Terapkan</button>
          </div>
        </div>
      </form>

      ${scheduleHtml}
    `;

  res.send(page('Jadwal Pelajaran', pageHtml, user));
});

router.get('/akademik/jadwal/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), (req, res) => {
  const formHtml = `
    <div class="card">
      <h3>Tambah Jadwal</h3>
      <form method="POST" action="/akademik/jadwal/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Hari</label>
            <select name="hari" required>
              <option value="Senin">Senin</option><option value="Selasa">Selasa</option><option value="Rabu">Rabu</option>
              <option value="Kamis">Kamis</option><option value="Jumat">Jumat</option><option value="Sabtu">Sabtu</option><option value="Minggu">Minggu</option>
            </select>
          </div>
          <div><label>Jam Mulai</label><input type="time" name="jam_mulai" required/></div>
          <div><label>Jam Selesai</label><input type="time" name="jam_selesai" required/></div>
          <div><label>Mata Pelajaran</label><input name="mata_pelajaran" required/></div>
          
          <div><label>Semester</label>
            <select name="semester" id="semesterSelect" onchange="renderKelasOptions()">
              <option value="ganjil">Ganjil</option>
              <option value="genap">Genap</option>
            </select>
          </div>

          <div><label>Kelas</label>
            <select name="kelas" id="kelasSelect" required>
              <!-- Populated by JS -->
            </select>
          </div>

          <div><label>Pengajar</label><input name="pengajar"/></div>
          <div><label>Tahun Ajaran</label><input name="tahun_ajaran" placeholder="2025/2026" required/></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/akademik/jadwal">Batal</a>
        </div>
      </form>
    </div>

    <script>
    const kelasGanjil = [
        "I'dad", 
        "Mubaligin Awal", "Mubaligin Lanjutan", "Mubaligin Akhir",
        "Takhosus Awal", "Takhosus Lanjutan", "Takhosus Akhir",
        "Online"
    ];
    const kelasGenap = [
        "Mubaligin Awal", "Mubaligin Lanjutan", "Mubaligin Akhir",
        "Takhosus Awal", "Takhosus Lanjutan", "Takhosus Akhir",
        "Online"
    ];

    function renderKelasOptions() {
        const semester = document.getElementById('semesterSelect').value;
        const kelasSelect = document.getElementById('kelasSelect');
        const options = (semester === 'ganjil' ? kelasGanjil : kelasGenap);
        
        kelasSelect.innerHTML = options.map(k => \`<option value="\${k}">\${k}</option>\`).join('');
    }

    // Init
    renderKelasOptions();
    </script>
    `;
  res.send(page('Tambah Jadwal', formHtml, req.user));
});

router.post('/akademik/jadwal/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const { hari, jam_mulai, jam_selesai, mata_pelajaran, kelas, pengajar, semester, tahun_ajaran } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `INSERT INTO jadwal_pelajaran (hari, jam_mulai, jam_selesai, mata_pelajaran, kelas, pengajar, semester, tahun_ajaran) VALUES (?,?,?,?,?,?,?,?)`,
      [hari, jam_mulai, jam_selesai, mata_pelajaran, kelas, pengajar, semester, tahun_ajaran]
    );
    res.redirect('/akademik/jadwal');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/akademik/jadwal/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/akademik/jadwal/:id/delete', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM jadwal_pelajaran WHERE id=?`, [req.params.id]);
  res.redirect('/akademik/jadwal');
});

// --- PROGRESS SANTRI ---

router.get('/akademik/progress', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'santri'), async (req, res) => {
  const pool = getPool();
  const user = req.user;
  const isSantri = user.role === 'santri';
  const isAdminOrStaff = ['admin', 'pengurus', 'staff_admin'].includes(user.role);

  // --- SANTRI VIEW ---
  if (isSantri) {
    let santri = null;
    let rows = [];

    // Method 1: Find santri via no_identitas
    if (user.no_identitas) {
      const [[found]] = await pool.query(`SELECT * FROM santri WHERE no_identitas=?`, [user.no_identitas]);
      santri = found || null;
    }

    // Method 2: Find santri via user_id
    if (!santri) {
      const [[found]] = await pool.query(`SELECT * FROM santri WHERE user_id=?`, [user.id]);
      santri = found || null;
    }

    // Method 3: Find santri by matching name
    if (!santri) {
      const [[found]] = await pool.query(`SELECT * FROM santri WHERE nama=?`, [user.name]);
      santri = found || null;
    }

    // Get progress data
    if (santri) {
      [rows] = await pool.query(`SELECT * FROM progress_santri WHERE santri_id=? ORDER BY tahun DESC, FIELD(semester,'ganjil','genap')`, [santri.id]);
    }
    // Also try matching by nama_santri from user name (for records without santri_id)
    if (rows.length === 0) {
      [rows] = await pool.query(`SELECT * FROM progress_santri WHERE nama_santri=? ORDER BY tahun DESC, FIELD(semester,'ganjil','genap')`, [user.name]);
    }

    const displayName = santri ? santri.nama : user.name;
    const displayKelas = santri ? (santri.kelas || '-') : (rows.length > 0 ? (rows[0].kelas || '-') : '-');

    // Sort by month order (Januari → Desember)
    rows.sort((a, b) => MONTHS.indexOf(a.bulan_nama) - MONTHS.indexOf(b.bulan_nama));

    const viewHtml = `
      <div class="card" style="margin-bottom:20px; text-align:center;">
        <h2>${escapeHtml(displayName)}</h2>
        <p class="muted" style="font-size:1.1rem">No Induk: ${escapeHtml(rows.length > 0 && rows[0].no_induk ? rows[0].no_induk : (santri ? (santri.no_identitas || '-') : '-'))}</p>
        <p class="muted" style="font-size:1.1rem">Kelas: ${escapeHtml(displayKelas)}</p>
        ${rows.length > 0 ? `<p class="muted">Semester: ${rows[0].semester ? rows[0].semester.charAt(0).toUpperCase() + rows[0].semester.slice(1) : '-'}</p>
        <p class="muted">Tahun: ${rows[0].tahun || '-'}</p>` : ''}
      </div>
      <div class="card">
        <h3>Progress Hafalan</h3>
        <div style="overflow:auto">
          <table>
            <thead>
              <tr>
                <th>Bulan</th>
                <th>Pembimbing</th>
                <th>Jiyadah (Hal)</th>
                <th>Murojaah Quran (Hal)</th>
                <th>Hafalan Quran (Juz)</th>
                <th>Hafalan Hadits</th>
                <th>Murojaah Hadits</th>
                <th>Deskripsi</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `
              <tr>
                <td>${escapeHtml(r.bulan_nama || '-')}</td>
                <td>${escapeHtml(r.pembimbing || '-')}</td>
                <td>${r.jumlah_jiyadah || 0}</td>
                <td>${r.jumlah_murojaah || 0}</td>
                <td>${r.jumlah_hafalan_quran || 0}</td>
                <td>${r.jumlah_hafalan_hadits || 0}</td>
                <td>${r.jumlah_murojaah_hadits || 0}</td>
                <td>${escapeHtml(r.deskripsi || '-')}</td>
              </tr>
              `).join('') || '<tr><td colspan="8" class="muted">Belum ada data progress.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    return res.send(page('Progress Saya', viewHtml, user));
  }

  // --- ADMIN VIEW (List All) ---
  const [rawRows] = await pool.query(`SELECT * FROM progress_santri LIMIT 200`);
  // Sort by month order (Januari → Desember)
  const rows = rawRows.sort((a, b) => {
    const ma = MONTHS.indexOf(a.bulan_nama);
    const mb = MONTHS.indexOf(b.bulan_nama);
    return ma - mb;
  });

  const tableHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>Progress Santri (Admin View)</h3>
        <a class="btn" href="/akademik/progress/create">+ Input Progress</a>
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Nama Santri</th>
              <th>No Induk</th>
              <th>Bulan</th>
              <th>Pembimbing</th>
              <th>Jiyadah (Hal)</th>
              <th>Murojaah Quran (Hal)</th>
              <th>Hafalan Quran (Juz)</th>
              <th>Hafalan Hadits</th>
              <th>Murojaah Hadits</th>
              <th>Deskripsi</th>
              <th style="width:100px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
            <tr>
              <td>${escapeHtml(r.nama_santri)}</td>
              <td>${escapeHtml(r.no_induk || '-')}</td>
              <td>${escapeHtml(r.bulan_nama || '-')}</td>
              <td>${escapeHtml(r.pembimbing || '-')}</td>
              <td>${r.jumlah_jiyadah || 0}</td>
              <td>${r.jumlah_murojaah || 0}</td>
              <td>${r.jumlah_hafalan_quran || 0}</td>
              <td>${r.jumlah_hafalan_hadits || 0}</td>
              <td>${r.jumlah_murojaah_hadits || 0}</td>
              <td>${escapeHtml(r.deskripsi || '-')}</td>
              <td style="white-space:nowrap">
                <a class="btn secondary" style="padding:4px 8px;font-size:0.85rem" href="/akademik/progress/${r.id}/edit">Edit</a>
                <form method="POST" action="/akademik/progress/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus data ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:0.85rem" type="submit">Hapus</button>
                </form>
              </td>
            </tr>
            `).join('') || '<tr><td colspan="11" class="muted">Belum ada data progress.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  res.send(page('Progress Santri', tableHtml, req.user));
});

router.get('/akademik/progress/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  // Pull santri from santri table, also include users with santri role not yet in santri table
  const [santriList] = await pool.query(`
    SELECT s.id, s.nama, s.kelas, s.no_identitas FROM santri s ORDER BY s.nama
  `);
  const [userSantri] = await pool.query(`
    SELECT u.id AS user_id, u.name AS nama, u.no_identitas
    FROM users u
    JOIN roles r ON u.role_id = r.id
    WHERE r.name = 'santri'
    ORDER BY u.name
  `);

  const santriNIs = new Set(santriList.map(s => s.no_identitas).filter(Boolean));
  const combined = [...santriList];

  // Merge missing no_identitas from users to existing santri
  combined.forEach(s => {
    if (!s.no_identitas) {
      const match = userSantri.find(u => u.nama.trim().toLowerCase() === s.nama.trim().toLowerCase());
      if (match && match.no_identitas) {
        s.no_identitas = match.no_identitas;
        santriNIs.add(s.no_identitas);
      }
    }
  });

  userSantri.forEach(u => {
    if (!u.no_identitas || !santriNIs.has(u.no_identitas)) {
      // User santri not in santri table — add with user_id as negative to distinguish
      combined.push({ id: 'u' + u.user_id, nama: u.nama, kelas: '', no_identitas: u.no_identitas || '' });
    }
  });

  const santriOptions = combined.map(s => `<option value="${s.id}|${escapeHtml(s.nama)}|${escapeHtml(s.kelas || '')}|${escapeHtml(s.no_identitas || '')}">${escapeHtml(s.nama)}</option>`).join('');

  const formHtml = `
    <div class="card">
      <h3>Input Progress Santri</h3>
      <form method="POST" action="/akademik/progress/create">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Santri</label>
            <select name="santri_combo" id="santriSelect" required onchange="autoFillKelas()">
              <option value="">- Pilih Santri -</option>
              ${santriOptions}
            </select>
          </div>
          <div><label>No Induk Santri</label>
            <input name="no_induk" id="noIndukInput" readonly style="background:var(--bg);cursor:not-allowed" placeholder="Otomatis dari data santri"/>
          </div>
          <div><label>Semester</label>
            <select name="semester">
               <option value="ganjil">Ganjil</option><option value="genap">Genap</option>
            </select>
          </div>
          <div><label>Bulan</label>
            <select name="bulan_nama">
              ${monthOptions()}
            </select>
          </div>
          <div><label>Tahun</label><input type="number" name="tahun" value="${new Date().getFullYear()}" required/></div>
          
          <div><label>Kelas</label>
             <select name="kelas" id="kelasInput" required>
               <option value="I'dad">I'dad</option>
               <option value="Mubaligin Awal">Mubaligin Awal</option>
               <option value="Mubaligin Lanjutan">Mubaligin Lanjutan</option>
               <option value="Mubaligin Akhir">Mubaligin Akhir</option>
               <option value="Takhosus Awal">Takhosus Awal</option>
               <option value="Takhosus Lanjutan">Takhosus Lanjutan</option>
               <option value="Takhosus Akhir">Takhosus Akhir</option>
               <option value="Online">Online</option>
             </select>
          </div>
          <div><label>Pembimbing</label><input name="pembimbing" required/></div>

          <div><label>Jiyadah Quran (Halaman)</label><input type="number" name="jumlah_jiyadah" value="0"/></div>
          <div><label>Murojaah Quran (Halaman)</label><input type="number" name="jumlah_murojaah" value="0"/></div>
          <div><label>Total Hafalan Quran (Juz)</label><input type="number" name="jumlah_hafalan_quran" value="0"/></div>
          
          <div><label>Hafalan Hadits (Jumlah)</label><input type="number" name="jumlah_hafalan_hadits" value="0"/></div>
          <div><label>Murojaah Hadits (Jumlah)</label><input type="number" name="jumlah_murojaah_hadits" value="0"/></div>

          <div style="grid-column:span 2"><label>Deskripsi/Catatan</label><textarea name="deskripsi"></textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/akademik/progress">Batal</a>
        </div>
      </form>
    </div>
    <script>
      function autoFillKelas() {
        const val = document.getElementById('santriSelect').value;
        if(val) {
           const parts = val.split('|');
           if(parts[2]) {
             const sel = document.getElementById('kelasInput');
             for(let i=0;i<sel.options.length;i++){
               if(sel.options[i].value === parts[2]){ sel.selectedIndex=i; break; }
             }
           }
           document.getElementById('noIndukInput').value = parts[3] || '';
        } else {
           document.getElementById('noIndukInput').value = '';
        }
      }
    </script>
    `;
  res.send(page('Input Progress', formHtml, req.user));
});

router.post('/akademik/progress/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const { santri_combo, no_induk, semester, bulan_nama, tahun, kelas, pembimbing, jumlah_jiyadah, jumlah_murojaah, jumlah_hafalan_quran, jumlah_hafalan_hadits, jumlah_murojaah_hadits, deskripsi } = req.body;
  const pool = getPool();

  const parts = (santri_combo || '||').split('|');
  // If ID starts with 'u', it's a user-based santri (not in santri table)
  const rawId = parts[0];
  const santri_id = rawId && !rawId.startsWith('u') ? rawId : null;
  const nama_santri = parts[1];

  try {
    await pool.query(
      `INSERT INTO progress_santri (santri_id, nama_santri, no_induk, semester, bulan_nama, tahun, kelas, pembimbing, jumlah_jiyadah, jumlah_murojaah, jumlah_hafalan_quran, jumlah_hafalan_hadits, jumlah_murojaah_hadits, deskripsi) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [santri_id || null, nama_santri || '', no_induk || null, semester, bulan_nama, tahun, kelas, pembimbing, jumlah_jiyadah, jumlah_murojaah, jumlah_hafalan_quran, jumlah_hafalan_hadits, jumlah_murojaah_hadits, deskripsi]
    );
    res.redirect('/akademik/progress');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/akademik/progress/create" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.get('/akademik/progress/:id/edit', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const [[row]] = await pool.query(`SELECT * FROM progress_santri WHERE id=?`, [req.params.id]);
  if (!row) return res.redirect('/akademik/progress');

  const kelasOptions = ["I'dad", "Mubaligin Awal", "Mubaligin Lanjutan", "Mubaligin Akhir", "Takhosus Awal", "Takhosus Lanjutan", "Takhosus Akhir", "Online"];

  const formHtml = `
    <div class="card">
      <h3>Edit Progress Santri</h3>
      <form method="POST" action="/akademik/progress/${row.id}/update">
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama Santri</label><input name="nama_santri" value="${escapeHtml(row.nama_santri)}" required/></div>
          <div><label>No Induk Santri</label><input name="no_induk" value="${escapeHtml(row.no_induk || '')}"/></div>
          <div><label>Semester</label>
            <select name="semester">
              <option value="ganjil" ${row.semester === 'ganjil' ? 'selected' : ''}>Ganjil</option>
              <option value="genap" ${row.semester === 'genap' ? 'selected' : ''}>Genap</option>
            </select>
          </div>
          <div><label>Bulan</label>
            <select name="bulan_nama">${monthOptions(row.bulan_nama)}</select>
          </div>
          <div><label>Tahun</label><input type="number" name="tahun" value="${row.tahun || new Date().getFullYear()}" required/></div>
          <div><label>Kelas</label>
            <select name="kelas" required>
              ${kelasOptions.map(k => `<option value="${k}" ${row.kelas === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
          </div>
          <div><label>Pembimbing</label><input name="pembimbing" value="${escapeHtml(row.pembimbing || '')}" required/></div>
          <div><label>Jiyadah Quran (Halaman)</label><input type="number" name="jumlah_jiyadah" value="${row.jumlah_jiyadah || 0}"/></div>
          <div><label>Murojaah Quran (Halaman)</label><input type="number" name="jumlah_murojaah" value="${row.jumlah_murojaah || 0}"/></div>
          <div><label>Total Hafalan Quran (Juz)</label><input type="number" name="jumlah_hafalan_quran" value="${row.jumlah_hafalan_quran || 0}"/></div>
          <div><label>Hafalan Hadits (Jumlah)</label><input type="number" name="jumlah_hafalan_hadits" value="${row.jumlah_hafalan_hadits || 0}"/></div>
          <div><label>Murojaah Hadits (Jumlah)</label><input type="number" name="jumlah_murojaah_hadits" value="${row.jumlah_murojaah_hadits || 0}"/></div>
          <div style="grid-column:span 2"><label>Deskripsi/Catatan</label><textarea name="deskripsi">${escapeHtml(row.deskripsi || '')}</textarea></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan</button>
          <a class="btn secondary" href="/akademik/progress">Batal</a>
        </div>
      </form>
    </div>`;
  res.send(page('Edit Progress', formHtml, req.user));
});

router.post('/akademik/progress/:id/update', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const { nama_santri, no_induk, semester, bulan_nama, tahun, kelas, pembimbing, jumlah_jiyadah, jumlah_murojaah, jumlah_hafalan_quran, jumlah_hafalan_hadits, jumlah_murojaah_hadits, deskripsi } = req.body;
  const pool = getPool();
  try {
    await pool.query(
      `UPDATE progress_santri SET nama_santri=?, no_induk=?, semester=?, bulan_nama=?, tahun=?, kelas=?, pembimbing=?, jumlah_jiyadah=?, jumlah_murojaah=?, jumlah_hafalan_quran=?, jumlah_hafalan_hadits=?, jumlah_murojaah_hadits=?, deskripsi=? WHERE id=?`,
      [nama_santri, no_induk || null, semester, bulan_nama, tahun, kelas, pembimbing, jumlah_jiyadah, jumlah_murojaah, jumlah_hafalan_quran, jumlah_hafalan_hadits, jumlah_murojaah_hadits, deskripsi, req.params.id]
    );
    res.redirect('/akademik/progress');
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal: ${escapeHtml(e.message)}<br><a href="/akademik/progress" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/akademik/progress/:id/delete', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const [[row]] = await pool.query(`SELECT file_path FROM progress_santri WHERE id=?`, [req.params.id]);
  if (row && row.file_path) {
    try { fs.unlinkSync(path.join(__dirname, '../../uploads', row.file_path)); } catch (e) { }
  }
  await pool.query(`DELETE FROM progress_santri WHERE id=?`, [req.params.id]);
  res.redirect('/akademik/progress');
});

// --- RAPOR SANTRI ---

router.get('/akademik/rapor', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'santri'), async (req, res) => {
  const pool = getPool();
  const user = req.user;
  const isSantri = user.role === 'santri';

  if (isSantri) {
    return res.redirect('/akademik/rapor/santri/' + user.id);
  } else {
    // Admin View: List Santri Accounts
    const [santriUsers] = await pool.query(`
      SELECT u.id, u.name, u.email, u.no_identitas 
      FROM users u 
      JOIN roles r ON u.role_id = r.id 
      WHERE r.name = 'santri' 
      ORDER BY u.name ASC
    `);

    const listHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px">
        <h3>Daftar Akun Santri (Rapor)</h3>
        <a class="btn" href="/admin/users">+ Tambah Akun</a>
      </div>
      <div class="card"><div style="overflow:auto">
        <table>
          <thead><tr>
            <th>No</th>
            <th>Nama Santri</th>
            <th>Email</th>
            <th>Password</th>
            <th>Aksi</th>
          </tr></thead>
          <tbody>
          ${santriUsers.length ? santriUsers.map((u, idx) => `<tr>
            <td>${idx + 1}</td>
            <td style="font-weight:600">${escapeHtml(u.name)}</td>
            <td>${escapeHtml(u.email)}</td>
            <td style="color:var(--muted);letter-spacing:2px;font-size:1.2rem;vertical-align:middle;">••••••••</td>
            <td style="white-space:nowrap;display:flex;gap:4px">
              <a class="btn" style="padding:4px 10px;font-size:.85rem;" href="/akademik/rapor/santri/${u.id}">Lihat Rapor</a>
              <form method="POST" action="/akademik/rapor/santri/${u.id}/reset-password" onsubmit="const pw=prompt('Masukkan password baru untuk ${escapeHtml(u.name)}:\\nKosongkan lalu OK/Batal jika tidak jadi reset.'); if(pw) { this.new_password.value=pw; return true; } return false;">
                <input type="hidden" name="new_password" value="" />
                <button class="btn secondary" style="padding:4px 10px;font-size:.85rem;color:var(--danger);border-color:var(--danger);" type="submit">Reset Password</button>
              </form>
            </td>
          </tr>`).join('') : '<tr><td colspan="5" class="muted">Belum ada akun santri terdaftar.</td></tr>'}
          </tbody>
        </table>
      </div></div>
    `;
    
    res.send(page('Daftar Santri', listHtml, user));
  }
});

router.get('/akademik/rapor/santri/:userId', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'santri'), async (req, res) => {
  const pool = getPool();
  const userId = req.params.userId;
  const user = req.user;
  const isSantri = user.role === 'santri';

  if (isSantri && String(user.id) !== String(userId)) {
    return res.redirect('/dashboard');
  }
  
  const [[santriUser]] = await pool.query('SELECT * FROM users WHERE id=?', [userId]);
  if (!santriUser) return res.redirect(isSantri ? '/dashboard' : '/akademik/rapor');

  let q = 'SELECT * FROM rapor_santri WHERE (id_santri IN (SELECT id FROM santri WHERE user_id=? OR no_identitas=?) OR nama_santri=?)';
  if (isSantri) q += ' AND status_rapor="terkirim"';
  q += ' ORDER BY updated_at DESC LIMIT 200';
  
  const [rows] = await pool.query(q, [userId, santriUser.no_identitas || '', santriUser.name]);

  const statusBadge = s => {
    const c = s === 'terkirim' ? '#16a34a' : s === 'tersimpan' ? '#2563eb' : '#a3a3a3';
    return `<span style="background:${c};color:#fff;padding:2px 10px;border-radius:8px;font-size:.85rem">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`;
  };

  const listHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px">
      <h3>Daftar Rapor — ${escapeHtml(santriUser.name)}</h3>
      <div style="display:flex; gap:8px">
        <a class="btn secondary" href="${isSantri ? '/dashboard' : '/akademik/rapor'}">Kembali</a>
        ${!isSantri ? `<a class="btn" href="/akademik/rapor/create?santriId=${santriUser.id}">+ Input Rapor</a>` : ''}
      </div>
    </div>
    <div class="card"><div style="overflow:auto">
      <table><thead><tr>
        <th>Semester</th><th>Tahun Ajaran</th><th>Kelas</th><th>Rata-rata Mapel</th><th>Rata-rata Hafalan</th><th>Status</th><th>Aksi</th>
      </tr></thead><tbody>
      ${rows.length ? rows.map(r => `<tr>
        <td>${r.semester ? r.semester.charAt(0).toUpperCase() + r.semester.slice(1) : '-'}</td>
        <td>${escapeHtml(r.tahun_ajaran || '-')}</td>
        <td>${escapeHtml(r.kelas || '-')}</td>
        <td>${r.rata_rata_mapel != null ? Number(r.rata_rata_mapel).toFixed(2) : '-'}</td>
        <td>${r.rata_rata_hafalan != null ? Number(r.rata_rata_hafalan).toFixed(2) : '-'}</td>
        <td>${statusBadge(r.status_rapor)}</td>
        <td style="white-space:nowrap">
          <a class="btn secondary" style="padding:4px 8px;font-size:.85rem" href="/akademik/rapor/${r.id_rapor}">Lihat</a>
          ${!isSantri ? `<a class="btn secondary" style="padding:4px 8px;font-size:.85rem" href="/akademik/rapor/${r.id_rapor}/edit">Edit</a>` : ''}
        </td>
      </tr>`).join('') : '<tr><td colspan="7" class="muted">Belum ada data rapor untuk santri ini.</td></tr>'}
      </tbody></table>
    </div></div>`;

  res.send(page('Detail Rapor Santri', listHtml, req.user));
});

router.post('/akademik/rapor/santri/:userId/reset-password', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const userId = req.params.userId;
  const newPassword = req.body.new_password;

  if (!newPassword) {
    return res.status(400).send(page('Error', '<div class="card">Password baru tidak boleh kosong. <br><a href="/akademik/rapor" class="btn secondary">Kembali</a></div>', req.user));
  }

  try {
    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password=? WHERE id=?', [hash, userId]);
    res.redirect('/akademik/rapor');
  } catch (e) {
    res.status(500).send(page('Error', `<div class="card">Gagal reset password: ${escapeHtml(e.message)}<br><a href="/akademik/rapor" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.get('/akademik/rapor/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const [santriList] = await pool.query('SELECT id, nama, kelas, no_identitas, user_id FROM santri ORDER BY nama');
  const [userSantri] = await pool.query(`
    SELECT u.id AS user_id, u.name AS nama, u.no_identitas
    FROM users u
    JOIN roles r ON u.role_id = r.id
    WHERE r.name = 'santri'
    ORDER BY u.name
  `);

  const santriNIs = new Set(santriList.map(s => s.no_identitas).filter(Boolean));
  const combined = [...santriList];
  
  // Merge missing no_identitas from users to existing santri
  combined.forEach(s => {
    if (!s.no_identitas) {
      const match = userSantri.find(u => u.nama.trim().toLowerCase() === s.nama.trim().toLowerCase());
      if (match && match.no_identitas) {
        s.no_identitas = match.no_identitas;
        santriNIs.add(s.no_identitas);
      }
    }
  });

  userSantri.forEach(u => {
    if (!u.no_identitas || !santriNIs.has(u.no_identitas)) {
      combined.push({ id: 'u' + u.user_id, nama: u.nama, kelas: '', no_identitas: u.no_identitas || '' });
    }
  });

  const selectedUserId = req.query.santriId;
  const opts = combined.map(s => {
    const sel = (String(s.user_id) === String(selectedUserId)) || ('u'+selectedUserId === String(s.id)) ? 'selected' : '';
    return `<option value="${s.id}|${escapeHtml(s.nama)}|${escapeHtml(s.kelas || '')}|${escapeHtml(s.no_identitas || '')}" ${sel}>${escapeHtml(s.nama)}</option>`;
  }).join('');

  const kelasOpts = ["I'dad", "Mubaligin Awal", "Mubaligin Lanjutan", "Mubaligin Akhir", "Takhosus Awal", "Takhosus Lanjutan", "Takhosus Akhir", "Online"]
    .map(k => `<option value="${k}">${k}</option>`).join('');

  const santriSelect = `<div><label>Santri</label><select id="santriSel" onchange="fillIdentity()">${'<option value="">- Pilih Santri -</option>' + opts}</select></div>`;

  const formHtml = `
  ${raporFormStyle()}
  <div style="max-width:900px;margin:0 auto">
    ${raporFormSections({ _santriSelect: santriSelect })}
    <div class="card section" style="display:flex;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn" style="background:#16a34a;border-color:#15803d;color:#fff" onclick="submitRapor('tersimpan')">💾 Simpan Data Rapor</button>
      <a class="btn secondary" href="/akademik/rapor">Batal</a>
    </div>
    <div id="formMsg"></div>
  </div>
  ${raporFormScript('create')}
  <script>addMapelRow();addHafalanRow();</script>`;

  res.send(page('Input Rapor Santri', formHtml, req.user));
});

router.post('/akademik/rapor/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const {
    id_santri, nama_santri, no_induk_santri, kelas, semester, tahun_ajaran, status_rapor,
    nama_musyrif, nama_mudir, tanggal_rapor,
    total_hari_efektif, jumlah_hadir, jumlah_sakit, jumlah_izin, jumlah_alfa,
    sikap_spiritual, sikap_sosial, catatan_akhlak,
    target_hafalan, capaian_hafalan, total_hafalan_keseluruhan, catatan_hafalan,
    catatan_musyrif, catatan_mudir, keputusan, kelas_selanjutnya, peringkat, jumlah_siswa_kelas,
    mapel, hafalan, ekskul, prestasi
  } = req.body;

  try {
    // Check duplicate
    const [dup] = await pool.query('SELECT id_rapor FROM rapor_santri WHERE id_santri=? AND semester=? AND tahun_ajaran=?', [id_santri, semester, tahun_ajaran]);
    if (dup.length) return res.json({ ok: false, error: 'Rapor untuk santri ini pada semester dan tahun ajaran yang sama sudah ada. Silakan edit rapor tersebut.' });

    // Calculate averages
    const mapelNums = (mapel || []).map(m => m.angka).filter(v => v !== null && v !== undefined);
    const avgMapel = mapelNums.length ? (mapelNums.reduce((a, b) => a + b, 0) / mapelNums.length) : null;
    const hafalanAvgs = (hafalan || []).map(h => { const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined); return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; }).filter(v => v !== null);
    const avgHafalan = hafalanAvgs.length ? (hafalanAvgs.reduce((a, b) => a + b, 0) / hafalanAvgs.length) : null;

    let finalIdSantri = id_santri;
    let targetUserId = null;
    if (typeof finalIdSantri === 'string' && finalIdSantri.startsWith('u')) {
      targetUserId = finalIdSantri.slice(1);
      finalIdSantri = null;
    } else if (finalIdSantri) {
      const [[santriRow]] = await pool.query('SELECT user_id FROM santri WHERE id=?', [finalIdSantri]);
      if (santriRow) targetUserId = santriRow.user_id;
    }

    const [result] = await pool.query(
      `INSERT INTO rapor_santri (
        id_santri, nama_santri, no_induk_santri, kelas, semester, tahun_ajaran, rata_rata_mapel, rata_rata_hafalan, status_rapor, created_by,
        nama_musyrif, nama_mudir, tanggal_rapor, total_hari_efektif, jumlah_hadir, jumlah_sakit, jumlah_izin, jumlah_alfa,
        sikap_spiritual, sikap_sosial, catatan_akhlak, target_hafalan, capaian_hafalan, total_hafalan_keseluruhan, catatan_hafalan,
        catatan_musyrif, catatan_mudir, keputusan, kelas_selanjutnya, peringkat, jumlah_siswa_kelas
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        finalIdSantri || null, nama_santri, no_induk_santri || null, kelas, semester, tahun_ajaran, avgMapel, avgHafalan, status_rapor || 'draft', req.user.id,
        nama_musyrif || null, nama_mudir || null, tanggal_rapor || null, total_hari_efektif || 0, jumlah_hadir || 0, jumlah_sakit || 0, jumlah_izin || 0, jumlah_alfa || 0,
        sikap_spiritual || null, sikap_sosial || null, catatan_akhlak || null, target_hafalan || null, capaian_hafalan || null, total_hafalan_keseluruhan || null, catatan_hafalan || null,
        catatan_musyrif || null, catatan_mudir || null, keputusan || 'belum_ditentukan', kelas_selanjutnya || null, peringkat || null, jumlah_siswa_kelas || null
      ]
    );
    const raporId = result.insertId;

    for (const m of (mapel || [])) {
      if (!m.nama) continue;
      await pool.query('INSERT INTO rapor_santri_mapel (id_rapor,nama_mata_pelajaran,nilai_angka,nilai_huruf,kkm,capaian_kompetensi) VALUES (?,?,?,?,?,?)', [raporId, m.nama, m.angka, m.huruf || null, m.kkm || 70, m.capaian || null]);
    }
    for (const h of (hafalan || [])) {
      if (!h.juz) continue;
      const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined);
      const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) : null;
      await pool.query('INSERT INTO rapor_santri_hafalan (id_rapor,juz,murotal,kelancaran,tajwid,adab,rata_rata) VALUES (?,?,?,?,?,?,?)', [raporId, h.juz, h.murotal, h.kelancaran, h.tajwid, h.adab, avg]);
    }
    for (const e of (ekskul || [])) {
      if (!e.nama) continue;
      await pool.query('INSERT INTO rapor_santri_ekskul (id_rapor,nama_ekskul,nilai,keterangan) VALUES (?,?,?,?)', [raporId, e.nama, e.nilai || null, e.keterangan || null]);
    }
    for (const p of (prestasi || [])) {
      if (!p.nama) continue;
      await pool.query('INSERT INTO rapor_santri_prestasi (id_rapor,nama_prestasi,tingkat,peringkat) VALUES (?,?,?,?)', [raporId, p.nama, p.tingkat || null, p.peringkat || null]);
    }

    const statusLabel = status_rapor === 'terkirim' ? 'dikirim' : status_rapor === 'tersimpan' ? 'disimpan' : 'disimpan sebagai draft';
    res.json({ ok: true, raporId, targetUserId, message: `Rapor berhasil ${statusLabel}.` });
  } catch (e) {
    console.error(e);
    res.json({ ok: false, error: e.message });
  }
});

router.get('/akademik/rapor/:id', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'santri'), async (req, res) => {
  const pool = getPool();
  const user = req.user;
  const [[rapor]] = await pool.query('SELECT * FROM rapor_santri WHERE id_rapor=?', [req.params.id]);
  if (!rapor) return res.redirect('/akademik/rapor');

  // Santri can only see their own terkirim rapor
  if (user.role === 'santri') {
    let sid = null;
    if (user.no_identitas) { const [[f]] = await pool.query('SELECT id FROM santri WHERE no_identitas=?', [user.no_identitas]); if (f) sid = f.id; }
    if (!sid) { const [[f]] = await pool.query('SELECT id FROM santri WHERE user_id=?', [user.id]); if (f) sid = f.id; }
    
    if (!sid) { const [[f]] = await pool.query('SELECT id FROM santri WHERE nama=?', [user.name]); if (f) sid = f.id; }
    
    let isOwner = false;
    if (sid !== null && rapor.id_santri === sid) isOwner = true;
    else if (rapor.id_santri === null && rapor.nama_santri === user.name) isOwner = true;
    else if (rapor.nama_santri === user.name) isOwner = true; // Fallback to name match for safety

    if (!isOwner || rapor.status_rapor !== 'terkirim') return res.status(403).send(page('Akses Ditolak', '<div class="card">Anda tidak memiliki izin untuk mengakses fitur ini</div>', user));
  }

  const [mapel] = await pool.query('SELECT * FROM rapor_santri_mapel WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);
  const [hafalan] = await pool.query('SELECT * FROM rapor_santri_hafalan WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);
  const [ekskul] = await pool.query('SELECT * FROM rapor_santri_ekskul WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]).catch(()=>[[]]);
  const [prestasi] = await pool.query('SELECT * FROM rapor_santri_prestasi WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]).catch(()=>[[]]);

  const isAdmin = ['admin', 'pengurus', 'staff_admin'].includes(user.role);
  const isSent = rapor.status_rapor === 'terkirim';
  const isSaved = rapor.status_rapor === 'tersimpan';
  const isDraft = rapor.status_rapor === 'draft';
  const statusBadge = s => { const c = s === 'terkirim' ? '#16a34a' : s === 'tersimpan' ? '#2563eb' : '#a3a3a3'; return `<span style="background:${c};color:#fff;padding:4px 14px;border-radius:10px;font-size:.85rem;font-weight:700;letter-spacing:.3px">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`; };
  const gradeColor = v => { if (v == null) return ''; const n = Number(v); if (n >= 85) return 'color:#16a34a;font-weight:700'; if (n >= 75) return 'color:#2563eb;font-weight:700'; if (n >= 65) return 'color:#b88716;font-weight:700'; return 'color:#c94040;font-weight:700'; };
  const gradeBadge = h => { if (!h) return '-'; const map = { A: '#16a34a', B: '#2563eb', C: '#b88716', D: '#c94040', E: '#991b1b' }; const bg = map[h.toUpperCase()] || '#a3a3a3'; return `<span style="background:${bg};color:#fff;padding:2px 10px;border-radius:8px;font-size:.85rem;font-weight:700">${escapeHtml(h)}</span>`; };
  const sikapLabel = val => { switch(val){ case 'A': return 'A - Sangat Baik'; case 'B': return 'B - Baik'; case 'C': return 'C - Cukup'; case 'D': return 'D - Perlu Bimbingan'; default: return '-'; } };
  const formatYMD = d => { if(!d) return ''; try{ const dt=new Date(d); return isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0,10); }catch(e){return '';} };
  const formatText = text => text ? escapeHtml(text).replace(/\r?\n/g, '<br>') : '-';

  const html = `
    <style>
      .section{margin-bottom:16px}
      table th,table td{padding:8px;text-align:left;border-bottom:1px solid var(--line)}
      table{width:100%;border-collapse:collapse}
      table th{background:var(--bg);font-weight:600}
      .sec-title{display:flex;align-items:center;gap:8px;margin-bottom:8px}
      .sec-title h3{margin:0}
      .sec-icon{font-size:1.3rem}
      .readonly-val { background: var(--bg-subtle); padding: 8px 12px; border: 1px solid var(--line); border-radius: 6px; min-height: 38px; display:flex; align-items:center; }
      @media print { header, footer, nav, .no-print { display:none !important; } body{background:#fff} }
      .rapor-sent-banner { background:linear-gradient(135deg, #dcfce7 0%, #f0fdf4 100%); border:1px solid #86efac; border-radius:12px; padding:16px 20px; margin-bottom:20px; display:flex; align-items:center; gap:12px; }
      .rapor-preview-banner { background:linear-gradient(135deg, #dbeafe 0%, #eff6ff 100%); border:1px solid #93c5fd; border-radius:12px; padding:16px 20px; margin-bottom:20px; display:flex; align-items:center; gap:12px; }
    </style>
    <div style="max-width:900px;margin:0 auto" id="raporDetailContent">
      ${isAdmin && isSent ? `<div class="rapor-sent-banner no-print"><div style="font-size:2rem">✅</div><div><div style="font-weight:700;color:#166534">Rapor telah dikirim ke ${escapeHtml(rapor.nama_santri)}</div><div style="color:#15803d;font-size:.9rem;margin-top:2px">Santri dapat melihat rapor ini melalui akun mereka di menu Rapor Santri.</div></div></div>` : ''}
      ${isAdmin && isSaved ? `<div class="rapor-preview-banner no-print"><div style="font-size:2rem">📋</div><div><div style="font-weight:700;color:#1e40af">Pratinjau Rapor — Siap untuk dikirim</div><div style="color:#2563eb;font-size:.9rem;margin-top:2px">Periksa kembali data di bawah ini sebelum mengirim rapor ke santri.</div></div></div>` : ''}
      ${isAdmin && isDraft ? `<div class="rapor-preview-banner no-print" style="background:linear-gradient(135deg,#f5f5f5,#fafafa);border-color:#d4d4d4"><div style="font-size:2rem">📝</div><div><div style="font-weight:700;color:#525252">Draft Rapor — Belum dikirim</div><div style="color:#737373;font-size:.9rem;margin-top:2px">Rapor ini masih berstatus draft. Edit dan simpan untuk melanjutkan ke pratinjau.</div></div></div>` : ''}
      
      <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px">
        <div style="display:flex;align-items:center;gap:10px">${isAdmin ? statusBadge(rapor.status_rapor) : ''}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${isAdmin ? `<a class="btn secondary" style="padding:6px 14px;font-size:.85rem" href="/akademik/rapor/${rapor.id_rapor}/edit">✏️ Edit</a>` : ''}
          <button class="btn secondary" style="padding:6px 14px;font-size:.85rem" onclick="downloadWord()">📄 Download Word</button>
        </div>
      </div>

    <!-- Section 1: Identitas -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">👤</span><h3>Identitas Santri</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div><label>Nama Santri</label><div class="readonly-val">${escapeHtml(rapor.nama_santri)}</div></div>
        <div><label>No Induk</label><div class="readonly-val">${escapeHtml(rapor.no_induk_santri || '-')}</div></div>
        <div><label>Kelas</label><div class="readonly-val">${escapeHtml(rapor.kelas || '-')}</div></div>
        <div><label>Semester</label><div class="readonly-val">${rapor.semester ? rapor.semester.charAt(0).toUpperCase() + rapor.semester.slice(1) : '-'}</div></div>
        <div><label>Tahun Ajaran</label><div class="readonly-val">${escapeHtml(rapor.tahun_ajaran || '-')}</div></div>
        <div><label>Musyrif/Musyrifah</label><div class="readonly-val">${escapeHtml(rapor.nama_musyrif || '-')}</div></div>
        <div><label>Mudir Pesantren</label><div class="readonly-val">${escapeHtml(rapor.nama_mudir || '-')}</div></div>
        <div><label>Tanggal Rapor</label><div class="readonly-val">${rapor.tanggal_rapor ? formatYMD(rapor.tanggal_rapor) : '-'}</div></div>
      </div>
    </div>

    <!-- Section 2: Kehadiran -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📅</span><h3>Kehadiran</h3></div>
      <div class="grid" style="grid-template-columns:repeat(5,1fr);gap:10px">
        <div><label>Hari Efektif</label><div class="readonly-val">${rapor.total_hari_efektif || 0}</div></div>
        <div><label>Hadir</label><div class="readonly-val">${rapor.jumlah_hadir || 0}</div></div>
        <div><label>Sakit</label><div class="readonly-val">${rapor.jumlah_sakit || 0}</div></div>
        <div><label>Izin</label><div class="readonly-val">${rapor.jumlah_izin || 0}</div></div>
        <div><label>Alfa</label><div class="readonly-val">${rapor.jumlah_alfa || 0}</div></div>
      </div>
    </div>

    <!-- Section 3: Sikap/Akhlak -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">🕌</span><h3>Penilaian Sikap / Akhlak</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div><label>Sikap Spiritual</label><div class="readonly-val">${sikapLabel(rapor.sikap_spiritual)}</div></div>
        <div><label>Sikap Sosial</label><div class="readonly-val">${sikapLabel(rapor.sikap_sosial)}</div></div>
        <div style="grid-column:span 2"><label>Catatan Akhlak</label><div class="readonly-val" style="min-height:60px;align-items:start">${formatText(rapor.catatan_akhlak)}</div></div>
      </div>
    </div>

    <!-- Section 4: Mata Pelajaran -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📚</span><h3>Nilai Mata Pelajaran</h3></div>
      <div style="overflow:auto"><table><thead><tr><th>Nama Mata Pelajaran</th><th>KKM</th><th>Nilai Angka</th><th>Nilai Huruf</th><th>Capaian Kompetensi</th></tr></thead><tbody>
      ${mapel.length ? mapel.map(m => `<tr><td>${escapeHtml(m.nama_mata_pelajaran)}</td><td>${m.kkm ?? 70}</td><td style="${gradeColor(m.nilai_angka)}">${m.nilai_angka ?? '-'}</td><td>${gradeBadge(m.nilai_huruf)}</td><td>${formatText(m.capaian_kompetensi)}</td></tr>`).join('') : '<tr><td colspan="5" class="muted" style="text-align:center">Belum ada data</td></tr>'}
      </tbody></table></div>
      <div style="margin-top:10px;text-align:right;font-weight:700">Rata-rata: <span style="font-size:1.1rem;color:var(--brand)">${rapor.rata_rata_mapel != null ? Number(rapor.rata_rata_mapel).toFixed(2) : '-'}</span></div>
    </div>

    <!-- Section 5: Hafalan -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📖</span><h3>Nilai Hafalan Al-Quran</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:12px">
        <div><label>Target Hafalan</label><div class="readonly-val">${escapeHtml(rapor.target_hafalan || '-')}</div></div>
        <div><label>Capaian Hafalan</label><div class="readonly-val">${escapeHtml(rapor.capaian_hafalan || '-')}</div></div>
        <div><label>Total Keseluruhan</label><div class="readonly-val">${escapeHtml(rapor.total_hafalan_keseluruhan || '-')}</div></div>
      </div>
      <div style="overflow:auto"><table><thead><tr><th>Juz</th><th>Murotal</th><th>Kelancaran</th><th>Tajwid</th><th>Adab</th><th>Rata-rata</th></tr></thead><tbody>
      ${hafalan.length ? hafalan.map(h => `<tr><td>${escapeHtml(h.juz)}</td><td style="${gradeColor(h.murotal)}">${h.murotal ?? '-'}</td><td style="${gradeColor(h.kelancaran)}">${h.kelancaran ?? '-'}</td><td style="${gradeColor(h.tajwid)}">${h.tajwid ?? '-'}</td><td style="${gradeColor(h.adab)}">${h.adab ?? '-'}</td><td style="font-weight:700">${h.rata_rata != null ? Number(h.rata_rata).toFixed(2) : '-'}</td></tr>`).join('') : '<tr><td colspan="6" class="muted" style="text-align:center">Belum ada data</td></tr>'}
      </tbody></table></div>
      <div style="margin-top:10px;text-align:right;font-weight:700">Rata-rata Hafalan: <span style="font-size:1.1rem;color:var(--brand)">${rapor.rata_rata_hafalan != null ? Number(rapor.rata_rata_hafalan).toFixed(2) : '-'}</span></div>
      <div style="margin-top:10px"><label>Catatan Hafalan</label><div class="readonly-val" style="min-height:50px;align-items:start">${formatText(rapor.catatan_hafalan)}</div></div>
    </div>

    <!-- Section 6: Ekstrakurikuler -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">🏅</span><h3>Ekstrakurikuler</h3></div>
      <div style="overflow:auto"><table><thead><tr><th>Nama Kegiatan</th><th>Nilai</th><th>Keterangan</th></tr></thead><tbody>
      ${ekskul.length ? ekskul.map(e => `<tr><td>${escapeHtml(e.nama_ekskul)}</td><td>${escapeHtml(e.nilai || '-')}</td><td>${escapeHtml(e.keterangan || '-')}</td></tr>`).join('') : '<tr><td colspan="3" class="muted" style="text-align:center">Belum ada data</td></tr>'}
      </tbody></table></div>
    </div>

    <!-- Section 7: Prestasi -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">🏆</span><h3>Prestasi</h3></div>
      <div style="overflow:auto"><table><thead><tr><th>Nama Prestasi</th><th>Tingkat</th><th>Peringkat</th></tr></thead><tbody>
      ${prestasi.length ? prestasi.map(p => `<tr><td>${escapeHtml(p.nama_prestasi)}</td><td>${escapeHtml(p.tingkat || '-')}</td><td>${escapeHtml(p.peringkat || '-')}</td></tr>`).join('') : '<tr><td colspan="3" class="muted" style="text-align:center">Belum ada data</td></tr>'}
      </tbody></table></div>
    </div>

    <!-- Section 8: Catatan & Keputusan -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📝</span><h3>Catatan & Keputusan</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div style="grid-column:span 2"><label>Catatan Musyrif</label><div class="readonly-val" style="min-height:60px;align-items:start">${formatText(rapor.catatan_musyrif)}</div></div>
        <div style="grid-column:span 2"><label>Catatan Mudir</label><div class="readonly-val" style="min-height:60px;align-items:start">${formatText(rapor.catatan_mudir)}</div></div>
        <div><label>Keputusan</label><div class="readonly-val" style="font-weight:700">${rapor.keputusan === 'naik_kelas' ? 'Naik Kelas' : rapor.keputusan === 'tetap_di_kelas' ? 'Tetap di Kelas' : rapor.keputusan === 'lulus' ? 'Lulus' : 'Belum Ditentukan'}</div></div>
        <div><label>Kelas Selanjutnya</label><div class="readonly-val">${escapeHtml(rapor.kelas_selanjutnya || '-')}</div></div>
        <div><label>Peringkat</label><div class="readonly-val">${rapor.peringkat || '-'}</div></div>
        <div><label>Jumlah Siswa di Kelas</label><div class="readonly-val">${rapor.jumlah_siswa_kelas || '-'}</div></div>
      </div>
    </div>

    <!-- Print Signatures (Same as original) -->
      <div style="display:flex; justify-content:space-between; margin-top:50px; margin-bottom: 20px; text-align:center; padding: 0 40px;">
        <div style="flex:1;">
          <p style="margin-bottom:4px;">Mengetahui,</p>
          <p style="font-weight:600; margin-top:0; margin-bottom:80px">Mudir Pesantren</p>
          <p style="font-weight:700; text-decoration:underline;">${escapeHtml(rapor.nama_mudir || '...................................')}</p>
        </div>
        <div style="flex:1;">
          <p style="margin-bottom:4px;">${rapor.tanggal_rapor ? new Date(rapor.tanggal_rapor).toLocaleDateString('id-ID', {day:'numeric', month:'long', year:'numeric'}) : '................., ....................'}</p>
          <p style="font-weight:600; margin-top:0; margin-bottom:80px">Musyrif Kelas</p>
          <p style="font-weight:700; text-decoration:underline;">${escapeHtml(rapor.nama_musyrif || '...................................')}</p>
        </div>
      </div>

      <div class="no-print" style="margin-top:24px; padding-top:20px; border-top:2px solid var(--line); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <a class="btn secondary" href="/akademik/rapor">← Kembali ke Daftar</a>
        ${isAdmin && !isSent ? `
        <form method="POST" action="/akademik/rapor/${rapor.id_rapor}/send" style="display:inline" onsubmit="return confirm('Kirim rapor ini ke ${escapeHtml(rapor.nama_santri)}?\\n\\nRapor yang sudah dikirim tidak dapat diubah lagi.\\nPastikan semua data sudah benar.')">
          <button class="btn" style="background:linear-gradient(135deg,#16a34a,#15803d);border-color:#15803d;font-size:1.05rem;padding:10px 28px;box-shadow:0 8px 20px rgba(22,163,74,.3)">📤 Kirim Rapor ke ${escapeHtml(rapor.nama_santri)}</button>
        </form>` : ''}
      </div>
      <script>
      function downloadWord() {
         let clone = document.getElementById('raporDetailContent').cloneNode(true);
         let noPrints = clone.querySelectorAll('.no-print');
         for (let i = 0; i < noPrints.length; i++) {
            noPrints[i].parentNode.removeChild(noPrints[i]);
         }
         
         let headStr = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
         '<head>' +
            '<meta charset="utf-8">' +
            '<title>Rapor Santri</title>' +
            '<style>' +
               'body { font-family: Arial, sans-serif; }' +
               'table { border-collapse: collapse; width: 100%; margin-bottom: 20px; }' +
               'table, th, td { border: 1px solid black; }' +
               'th, td { padding: 8px; text-align: left; }' +
               'h3 { margin-bottom: 5px; }' +
               '.sec-title { margin-top: 15px; border-bottom: 1px solid #ccc; padding-bottom: 5px; }' +
               '.grid { display: block; }' +
               '.grid > div { margin-bottom: 10px; }' +
               '.readonly-val { margin-top: 2px; }' +
               'label { font-weight: bold; }' +
            '</style>' +
         '</head>';
         
         let bodyStr = "<body>" + clone.innerHTML + "</body></html>";
         let finalHtml = headStr + bodyStr;
         
         let blob = new Blob(['\\ufeff', finalHtml], { type: 'application/msword' });
         let url = URL.createObjectURL(blob);
         let link = document.createElement('a');
         link.href = url;
         link.download = 'Rapor_Santri_${escapeHtml(rapor.nama_santri).replace(/\s+/g, '_')}.doc';
         document.body.appendChild(link);
         link.click();
         document.body.removeChild(link);
      }
      </script>
    </div>`;

  res.send(page(isSent ? 'Detail Rapor Santri' : 'Pratinjau Rapor Santri', html, user));
});

router.get('/akademik/rapor/:id/edit', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const [[rapor]] = await pool.query('SELECT * FROM rapor_santri WHERE id_rapor=?', [req.params.id]);
  if (!rapor) return res.redirect('/akademik/rapor');

  const [mapel] = await pool.query('SELECT * FROM rapor_santri_mapel WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);
  const [hafalan] = await pool.query('SELECT * FROM rapor_santri_hafalan WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);
  const [ekskul] = await pool.query('SELECT * FROM rapor_santri_ekskul WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]).catch(()=>[[]]);
  const [prestasi] = await pool.query('SELECT * FROM rapor_santri_prestasi WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]).catch(()=>[[]]);

  const mapelJson = JSON.stringify(mapel.map(m => ({ nama: m.nama_mata_pelajaran, kkm: m.kkm || 70, angka: m.nilai_angka, huruf: m.nilai_huruf || '', capaian: m.capaian_kompetensi || '' })));
  const hafalanJson = JSON.stringify(hafalan.map(h => ({ juz: h.juz, murotal: h.murotal, kelancaran: h.kelancaran, tajwid: h.tajwid, adab: h.adab })));
  const ekskulJson = JSON.stringify(ekskul.map(e => ({ nama: e.nama_ekskul, nilai: e.nilai || '', keterangan: e.keterangan || '' })));
  const prestasiJson = JSON.stringify(prestasi.map(p => ({ nama: p.nama_prestasi, tingkat: p.tingkat || '', peringkat: p.peringkat || '' })));

  // Pass custom _santriSelect since edit doesn't let you change the santri
  rapor._santriSelect = `<div><label>Nama Santri</label><input value="${escapeHtml(rapor.nama_santri)}" readonly style="background:var(--bg);cursor:not-allowed"/></div>`;

  const formHtml = `
  ${raporFormStyle()}
  <div style="max-width:900px;margin:0 auto">
    <input type="hidden" id="raporId" value="${rapor.id_rapor}"/>
    <div class="card section" style="margin-bottom:16px;background:var(--brand-soft);border-color:var(--brand);padding:12px 16px">
      <h3 style="margin:0;color:var(--brand-700)">✏️ Edit Rapor — ${escapeHtml(rapor.nama_santri)}</h3>
    </div>
    ${raporFormSections(rapor)}
    <div class="card section" style="display:flex;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn" style="background:#16a34a;border-color:#15803d;color:#fff" onclick="submitRapor('tersimpan')">💾 Simpan Data Rapor</button>
      <a class="btn secondary" href="/akademik/rapor/${rapor.id_rapor}">Batal</a>
    </div>
    <div id="formMsg"></div>
  </div>
  ${raporFormScript('edit')}
  <script>
    const _m=${mapelJson};const _h=${hafalanJson};const _e=${ekskulJson};const _p=${prestasiJson};
    _m.forEach(m=>addMapelRow(m.nama,m.angka,m.huruf,m.kkm,m.capaian));
    _h.forEach(h=>addHafalanRow(h.juz,h.murotal,h.kelancaran,h.tajwid,h.adab));
    _e.forEach(e=>addEkskulRow(e.nama,e.nilai,e.keterangan));
    _p.forEach(p=>addPrestasiRow(p.nama,p.tingkat,p.peringkat));
    if(!_m.length)addMapelRow();if(!_h.length)addHafalanRow();
  </script>`;

  res.send(page('Edit Rapor Santri', formHtml, req.user));
});

router.post('/akademik/rapor/:id/update', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const { 
    no_induk_santri, kelas, semester, tahun_ajaran, status_rapor, 
    nama_musyrif, nama_mudir, tanggal_rapor,
    total_hari_efektif, jumlah_hadir, jumlah_sakit, jumlah_izin, jumlah_alfa,
    sikap_spiritual, sikap_sosial, catatan_akhlak,
    target_hafalan, capaian_hafalan, total_hafalan_keseluruhan, catatan_hafalan,
    catatan_musyrif, catatan_mudir, keputusan, kelas_selanjutnya, peringkat, jumlah_siswa_kelas,
    mapel, hafalan, ekskul, prestasi 
  } = req.body;
  const id = req.params.id;
  try {
    const mapelNums = (mapel || []).map(m => m.angka).filter(v => v !== null && v !== undefined);
    const avgMapel = mapelNums.length ? (mapelNums.reduce((a, b) => a + b, 0) / mapelNums.length) : null;
    const hafalanAvgs = (hafalan || []).map(h => { const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined); return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; }).filter(v => v !== null);
    const avgHafalan = hafalanAvgs.length ? (hafalanAvgs.reduce((a, b) => a + b, 0) / hafalanAvgs.length) : null;

    await pool.query(
      `UPDATE rapor_santri SET 
        no_induk_santri=?, kelas=?, semester=?, tahun_ajaran=?, rata_rata_mapel=?, rata_rata_hafalan=?, status_rapor=?, updated_by=?,
        nama_musyrif=?, nama_mudir=?, tanggal_rapor=?, 
        total_hari_efektif=?, jumlah_hadir=?, jumlah_sakit=?, jumlah_izin=?, jumlah_alfa=?,
        sikap_spiritual=?, sikap_sosial=?, catatan_akhlak=?, 
        target_hafalan=?, capaian_hafalan=?, total_hafalan_keseluruhan=?, catatan_hafalan=?,
        catatan_musyrif=?, catatan_mudir=?, keputusan=?, kelas_selanjutnya=?, peringkat=?, jumlah_siswa_kelas=?
      WHERE id_rapor=?`, 
      [
        no_induk_santri || null, kelas, semester, tahun_ajaran, avgMapel, avgHafalan, status_rapor || 'draft', req.user.id,
        nama_musyrif || null, nama_mudir || null, tanggal_rapor || null, 
        total_hari_efektif || 0, jumlah_hadir || 0, jumlah_sakit || 0, jumlah_izin || 0, jumlah_alfa || 0,
        sikap_spiritual || null, sikap_sosial || null, catatan_akhlak || null, 
        target_hafalan || null, capaian_hafalan || null, total_hafalan_keseluruhan || null, catatan_hafalan || null,
        catatan_musyrif || null, catatan_mudir || null, keputusan || 'belum_ditentukan', kelas_selanjutnya || null, peringkat || null, jumlah_siswa_kelas || null,
        id
      ]
    );

    await pool.query('DELETE FROM rapor_santri_mapel WHERE id_rapor=?', [id]);
    await pool.query('DELETE FROM rapor_santri_hafalan WHERE id_rapor=?', [id]);
    await pool.query('DELETE FROM rapor_santri_ekskul WHERE id_rapor=?', [id]);
    await pool.query('DELETE FROM rapor_santri_prestasi WHERE id_rapor=?', [id]);

    for (const m of (mapel || [])) { 
      if (!m.nama) continue; 
      await pool.query('INSERT INTO rapor_santri_mapel (id_rapor,nama_mata_pelajaran,nilai_angka,nilai_huruf,kkm,capaian_kompetensi) VALUES (?,?,?,?,?,?)', [id, m.nama, m.angka, m.huruf || null, m.kkm || 70, m.capaian || null]); 
    }
    for (const h of (hafalan || [])) { 
      if (!h.juz) continue; 
      const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined); 
      const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) : null; 
      await pool.query('INSERT INTO rapor_santri_hafalan (id_rapor,juz,murotal,kelancaran,tajwid,adab,rata_rata) VALUES (?,?,?,?,?,?,?)', [id, h.juz, h.murotal, h.kelancaran, h.tajwid, h.adab, avg]); 
    }
    for (const e of (ekskul || [])) {
      if (!e.nama) continue;
      await pool.query('INSERT INTO rapor_santri_ekskul (id_rapor,nama_ekskul,nilai,keterangan) VALUES (?,?,?,?)', [id, e.nama, e.nilai || null, e.keterangan || null]);
    }
    for (const p of (prestasi || [])) {
      if (!p.nama) continue;
      await pool.query('INSERT INTO rapor_santri_prestasi (id_rapor,nama_prestasi,tingkat,peringkat) VALUES (?,?,?,?)', [id, p.nama, p.tingkat || null, p.peringkat || null]);
    }

    const [[rData]] = await pool.query(`SELECT s.user_id, r.nama_santri FROM rapor_santri r LEFT JOIN santri s ON r.id_santri = s.id WHERE r.id_rapor = ?`, [id]);
    let targetUserId = null;
    if (rData && rData.user_id) targetUserId = rData.user_id;
    else if (rData && rData.nama_santri) {
      const [[uData]] = await pool.query('SELECT id FROM users WHERE name=?', [rData.nama_santri]);
      if (uData) targetUserId = uData.id;
    }

    const label = status_rapor === 'terkirim' ? 'dikirim' : status_rapor === 'tersimpan' ? 'disimpan' : 'disimpan sebagai draft';
    res.json({ ok: true, targetUserId, message: `Rapor berhasil ${label}.` });
  } catch (e) { console.error(e); res.json({ ok: false, error: e.message }); }
});

router.post('/akademik/rapor/:id/send', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  await pool.query('UPDATE rapor_santri SET status_rapor="terkirim", updated_by=? WHERE id_rapor=?', [req.user.id, req.params.id]);
  res.redirect('/akademik/rapor/' + req.params.id);
});

module.exports = router;
