const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const { page, escapeHtml, monthOptions, MONTHS } = require('../ui/ui');
const { kelasOpts, keputusanLabels, sikapLabels, raporFormStyle, raporFormScript, raporFormSections } = require('./rapor-helpers');

// --- JADWAL PELAJARAN ---

router.get('/akademik/jadwal', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'santri', 'karyawan_asatidz'), async (req, res) => {
  const pool = getPool();
  const user = req.user;
  const canEdit = ['admin', 'pengurus', 'staff_admin'].includes(user.role);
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
    let rows = [];
    // Find santri record
    let sid = null;
    if (user.no_identitas) { const [[f]] = await pool.query('SELECT id FROM santri WHERE no_identitas=?', [user.no_identitas]); if (f) sid = f.id; }
    if (!sid) { const [[f]] = await pool.query('SELECT id FROM santri WHERE user_id=?', [user.id]); if (f) sid = f.id; }
    if (!sid) { const [[f]] = await pool.query('SELECT id FROM santri WHERE nama=?', [user.name]); if (f) sid = f.id; }
    if (sid) { [rows] = await pool.query('SELECT * FROM rapor_santri WHERE id_santri=? AND status_rapor="terkirim" ORDER BY tahun_ajaran DESC, FIELD(semester,"ganjil","genap")', [sid]); }
    if (rows.length === 0) { [rows] = await pool.query('SELECT * FROM rapor_santri WHERE nama_santri=? AND status_rapor="terkirim" ORDER BY tahun_ajaran DESC, FIELD(semester,"ganjil","genap")', [user.name]); }

    const statusBadge = s => {
      const c = s === 'terkirim' ? '#16a34a' : s === 'tersimpan' ? '#2563eb' : '#a3a3a3';
      return `<span style="background:${c};color:#fff;padding:2px 10px;border-radius:8px;font-size:.85rem">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`;
    };

    const listHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px">
        <h3>Rapor Santri</h3>
      </div>
      <div class="card"><div style="overflow:auto">
        <table><thead><tr>
          <th>Nama Santri</th><th>No Induk</th><th>Kelas</th><th>Semester</th><th>Tahun Ajaran</th><th>Rata-rata Mapel</th><th>Rata-rata Hafalan</th><th>Status</th><th>Aksi</th>
        </tr></thead><tbody>
        ${rows.length ? rows.map(r => `<tr>
          <td>${escapeHtml(r.nama_santri)}</td><td>${escapeHtml(r.no_induk_santri || '-')}</td><td>${escapeHtml(r.kelas || '-')}</td>
          <td>${r.semester ? r.semester.charAt(0).toUpperCase() + r.semester.slice(1) : '-'}</td><td>${escapeHtml(r.tahun_ajaran || '-')}</td>
          <td>${r.rata_rata_mapel != null ? Number(r.rata_rata_mapel).toFixed(2) : '-'}</td>
          <td>${r.rata_rata_hafalan != null ? Number(r.rata_rata_hafalan).toFixed(2) : '-'}</td>
          <td>${statusBadge(r.status_rapor)}</td>
          <td style="white-space:nowrap">
            <a class="btn secondary" style="padding:4px 8px;font-size:.85rem" href="/akademik/rapor/${r.id_rapor}">Lihat</a>
          </td>
        </tr>`).join('') : '<tr><td colspan="9" class="muted">Belum ada data rapor.</td></tr>'}
        </tbody></table>
      </div></div>`;

    res.send(page('Rapor Santri', listHtml, user));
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

router.get('/akademik/rapor/santri/:userId', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const userId = req.params.userId;
  
  const [[santriUser]] = await pool.query('SELECT * FROM users WHERE id=?', [userId]);
  if (!santriUser) return res.redirect('/akademik/rapor');

  let q = 'SELECT * FROM rapor_santri WHERE id_santri IN (SELECT id FROM santri WHERE user_id=? OR no_identitas=?) OR nama_santri=? ORDER BY updated_at DESC LIMIT 200';
  const [rows] = await pool.query(q, [userId, santriUser.no_identitas || '', santriUser.name]);

  const statusBadge = s => {
    const c = s === 'terkirim' ? '#16a34a' : s === 'tersimpan' ? '#2563eb' : '#a3a3a3';
    return `<span style="background:${c};color:#fff;padding:2px 10px;border-radius:8px;font-size:.85rem">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`;
  };

  const listHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px">
      <h3>Daftar Rapor — ${escapeHtml(santriUser.name)}</h3>
      <div style="display:flex; gap:8px">
        <a class="btn secondary" href="/akademik/rapor">Kembali</a>
        <a class="btn" href="/akademik/rapor/create?santriId=${santriUser.id}">+ Input Rapor</a>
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
          <a class="btn secondary" style="padding:4px 8px;font-size:.85rem" href="/akademik/rapor/${r.id_rapor}/edit">Edit</a>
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
      <button class="btn secondary" onclick="submitRapor('draft')">💾 Simpan Draft</button>
      <button class="btn" style="background:#16a34a;border-color:#15803d;color:#fff" onclick="submitRapor('tersimpan')">✅ Simpan & Lanjut ke Pratinjau</button>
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
  const { id_santri, nama_santri, no_induk_santri, kelas, semester, tahun_ajaran, status_rapor, mapel, hafalan } = req.body;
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
    if (typeof finalIdSantri === 'string' && finalIdSantri.startsWith('u')) finalIdSantri = null;

    const [result] = await pool.query(
      'INSERT INTO rapor_santri (id_santri,nama_santri,no_induk_santri,kelas,semester,tahun_ajaran,rata_rata_mapel,rata_rata_hafalan,status_rapor,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [finalIdSantri || null, nama_santri, no_induk_santri || null, kelas, semester, tahun_ajaran, avgMapel, avgHafalan, status_rapor || 'draft', req.user.id]
    );
    const raporId = result.insertId;

    for (const m of (mapel || [])) {
      if (!m.nama) continue;
      await pool.query('INSERT INTO rapor_santri_mapel (id_rapor,nama_mata_pelajaran,nilai_angka,nilai_huruf) VALUES (?,?,?,?)', [raporId, m.nama, m.angka, m.huruf || null]);
    }
    for (const h of (hafalan || [])) {
      if (!h.juz) continue;
      const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined);
      const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) : null;
      await pool.query('INSERT INTO rapor_santri_hafalan (id_rapor,juz,murotal,kelancaran,tajwid,adab,rata_rata) VALUES (?,?,?,?,?,?,?)', [raporId, h.juz, h.murotal, h.kelancaran, h.tajwid, h.adab, avg]);
    }

    const statusLabel = status_rapor === 'terkirim' ? 'dikirim' : status_rapor === 'tersimpan' ? 'disimpan' : 'disimpan sebagai draft';
    res.json({ ok: true, raporId, message: `Rapor berhasil ${statusLabel}.` });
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

  const isAdmin = ['admin', 'pengurus', 'staff_admin'].includes(user.role);
  const isSent = rapor.status_rapor === 'terkirim';
  const isSaved = rapor.status_rapor === 'tersimpan';
  const isDraft = rapor.status_rapor === 'draft';
  const statusBadge = s => { const c = s === 'terkirim' ? '#16a34a' : s === 'tersimpan' ? '#2563eb' : '#a3a3a3'; return `<span style="background:${c};color:#fff;padding:4px 14px;border-radius:10px;font-size:.85rem;font-weight:700;letter-spacing:.3px">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`; };
  const gradeColor = v => { if (v == null) return ''; const n = Number(v); if (n >= 85) return 'color:#16a34a;font-weight:700'; if (n >= 75) return 'color:#2563eb;font-weight:700'; if (n >= 65) return 'color:#b88716;font-weight:700'; return 'color:#c94040;font-weight:700'; };
  const gradeBadge = h => { if (!h) return '-'; const map = { A: '#16a34a', B: '#2563eb', C: '#b88716', D: '#c94040', E: '#991b1b' }; const bg = map[h.toUpperCase()] || '#a3a3a3'; return `<span style="background:${bg};color:#fff;padding:2px 10px;border-radius:8px;font-size:.85rem;font-weight:700">${escapeHtml(h)}</span>`; };

  const html = `
    <style>
      .rapor-card { max-width:850px; margin:0 auto; }
      .rapor-header { text-align:center; padding:28px 20px 20px; border-bottom:3px double var(--brand); margin-bottom:20px; }
      .rapor-header .institution { font-size:1.1rem; font-weight:700; color:var(--brand); letter-spacing:.5px; margin-bottom:4px; }
      .rapor-header .title { font-size:1.5rem; font-weight:800; color:var(--text); margin:4px 0; }
      .rapor-header .subtitle { color:var(--muted); font-size:.95rem; }
      .rapor-identity { display:grid; grid-template-columns:1fr 1fr; gap:0; border:1px solid var(--line); border-radius:12px; overflow:hidden; margin-bottom:20px; background:var(--bg); }
      .rapor-identity .id-row { display:flex; justify-content:space-between; padding:10px 16px; border-bottom:1px solid var(--line); }
      .rapor-identity .id-row:last-child { border-bottom:none; }
      .rapor-identity .id-label { color:var(--muted); font-size:.9rem; font-weight:600; }
      .rapor-identity .id-value { font-weight:700; font-size:.95rem; }
      .rapor-section-title { font-size:1.1rem; font-weight:700; margin:24px 0 10px; padding-bottom:6px; border-bottom:2px solid var(--line); }
      .rapor-avg { text-align:right; font-weight:800; font-size:1.05rem; padding:10px 0; }
      .rapor-actions { margin-top:24px; padding-top:20px; border-top:2px solid var(--line); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; }
      .rapor-sent-banner { background:linear-gradient(135deg, #dcfce7 0%, #f0fdf4 100%); border:1px solid #86efac; border-radius:12px; padding:16px 20px; margin-bottom:20px; display:flex; align-items:center; gap:12px; }
      .rapor-preview-banner { background:linear-gradient(135deg, #dbeafe 0%, #eff6ff 100%); border:1px solid #93c5fd; border-radius:12px; padding:16px 20px; margin-bottom:20px; display:flex; align-items:center; gap:12px; }
      @media print { header, footer, nav, .rapor-actions, .no-print { display:none !important; } .rapor-card { max-width:100%; box-shadow:none; border:none; } }
    </style>
    <div class="card rapor-card">
      ${isSent ? `<div class="rapor-sent-banner"><div style="font-size:2rem">✅</div><div><div style="font-weight:700;color:#166534">Rapor telah dikirim ke ${escapeHtml(rapor.nama_santri)}</div><div style="color:#15803d;font-size:.9rem;margin-top:2px">Santri dapat melihat rapor ini melalui akun mereka di menu Rapor Santri.</div></div></div>` : ''}
      ${isSaved ? `<div class="rapor-preview-banner"><div style="font-size:2rem">📋</div><div><div style="font-weight:700;color:#1e40af">Pratinjau Rapor — Siap untuk dikirim</div><div style="color:#2563eb;font-size:.9rem;margin-top:2px">Periksa kembali data di bawah ini sebelum mengirim rapor ke santri.</div></div></div>` : ''}
      ${isDraft ? `<div class="rapor-preview-banner" style="background:linear-gradient(135deg,#f5f5f5,#fafafa);border-color:#d4d4d4"><div style="font-size:2rem">📝</div><div><div style="font-weight:700;color:#525252">Draft Rapor — Belum dikirim</div><div style="color:#737373;font-size:.9rem;margin-top:2px">Rapor ini masih berstatus draft. Edit dan simpan untuk melanjutkan ke pratinjau.</div></div></div>` : ''}

      <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px">
        <div style="display:flex;align-items:center;gap:10px">${statusBadge(rapor.status_rapor)}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${isAdmin ? `<a class="btn secondary" style="padding:6px 14px;font-size:.85rem" href="/akademik/rapor/${rapor.id_rapor}/edit">✏️ Edit</a>` : ''}
          <button class="btn secondary" style="padding:6px 14px;font-size:.85rem" onclick="window.print()">🖨️ Cetak</button>
        </div>
      </div>

      <div class="rapor-header">
        <div class="institution">PESANTREN SAM'AN CINTA QURAN</div>
        <div class="title">${isSent ? 'RAPOR SANTRI' : '📋 PRATINJAU RAPOR SANTRI'}</div>
        <div class="subtitle">Semester ${rapor.semester ? rapor.semester.charAt(0).toUpperCase() + rapor.semester.slice(1) : '-'} — Tahun Ajaran ${escapeHtml(rapor.tahun_ajaran || '-')}</div>
      </div>

      <div class="rapor-identity">
        <div class="id-row"><span class="id-label">Nama Santri</span><span class="id-value">${escapeHtml(rapor.nama_santri)}</span></div>
        <div class="id-row"><span class="id-label">No Induk</span><span class="id-value">${escapeHtml(rapor.no_induk_santri || '-')}</span></div>
        <div class="id-row"><span class="id-label">Kelas</span><span class="id-value">${escapeHtml(rapor.kelas || '-')}</span></div>
        <div class="id-row"><span class="id-label">Semester</span><span class="id-value">${rapor.semester ? rapor.semester.charAt(0).toUpperCase() + rapor.semester.slice(1) : '-'}</span></div>
        <div class="id-row"><span class="id-label">Tahun Ajaran</span><span class="id-value">${escapeHtml(rapor.tahun_ajaran || '-')}</span></div>
        <div class="id-row"><span class="id-label">Status</span><span class="id-value">${statusBadge(rapor.status_rapor)}</span></div>
      </div>

      ${mapel.length ? `
      <div class="rapor-section-title">📚 Nilai Mata Pelajaran</div>
      <div style="overflow:auto"><table><thead><tr><th style="width:50px">No</th><th>Mata Pelajaran</th><th style="width:100px">Nilai Angka</th><th style="width:100px">Nilai Huruf</th></tr></thead><tbody>
      ${mapel.map((m, i) => `<tr><td>${i + 1}</td><td style="font-weight:600">${escapeHtml(m.nama_mata_pelajaran)}</td><td style="${gradeColor(m.nilai_angka)}">${m.nilai_angka ?? '-'}</td><td>${gradeBadge(m.nilai_huruf)}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="rapor-avg">Rata-rata Mata Pelajaran: <span style="font-size:1.15rem">${rapor.rata_rata_mapel != null ? Number(rapor.rata_rata_mapel).toFixed(2) : '-'}</span></div>` : '<p class="muted" style="text-align:center;padding:16px">Tidak ada data mata pelajaran.</p>'}

      ${hafalan.length ? `
      <div class="rapor-section-title">📖 Nilai Hafalan Al-Quran</div>
      <div style="overflow:auto"><table><thead><tr><th>Juz</th><th>Murotal</th><th>Kelancaran</th><th>Tajwid</th><th>Adab</th><th>Rata-rata</th></tr></thead><tbody>
      ${hafalan.map(h => `<tr><td style="font-weight:600">${escapeHtml(h.juz)}</td><td style="${gradeColor(h.murotal)}">${h.murotal ?? '-'}</td><td style="${gradeColor(h.kelancaran)}">${h.kelancaran ?? '-'}</td><td style="${gradeColor(h.tajwid)}">${h.tajwid ?? '-'}</td><td style="${gradeColor(h.adab)}">${h.adab ?? '-'}</td><td style="font-weight:700">${h.rata_rata != null ? Number(h.rata_rata).toFixed(2) : '-'}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="rapor-avg">Rata-rata Hafalan: <span style="font-size:1.15rem">${rapor.rata_rata_hafalan != null ? Number(rapor.rata_rata_hafalan).toFixed(2) : '-'}</span></div>` : '<p class="muted" style="text-align:center;padding:16px">Tidak ada data hafalan.</p>'}

      <div class="rapor-actions no-print">
        <a class="btn secondary" href="/akademik/rapor">← Kembali ke Daftar</a>
        ${isAdmin && !isSent ? `
        <form method="POST" action="/akademik/rapor/${rapor.id_rapor}/send" style="display:inline" onsubmit="return confirm('Kirim rapor ini ke ${escapeHtml(rapor.nama_santri)}?\\n\\nRapor yang sudah dikirim tidak dapat diubah lagi.\\nPastikan semua data sudah benar.')">
          <button class="btn" style="background:linear-gradient(135deg,#16a34a,#15803d);border-color:#15803d;font-size:1.05rem;padding:10px 28px;box-shadow:0 8px 20px rgba(22,163,74,.3)">📤 Kirim Rapor ke ${escapeHtml(rapor.nama_santri)}</button>
        </form>` : ''}
      </div>
    </div>`;

  res.send(page(isSent ? 'Detail Rapor Santri' : 'Pratinjau Rapor Santri', html, user));
});

router.get('/akademik/rapor/:id/edit', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const [[rapor]] = await pool.query('SELECT * FROM rapor_santri WHERE id_rapor=?', [req.params.id]);
  if (!rapor) return res.redirect('/akademik/rapor');

  const kelasOpts = ["I'dad", "Mubaligin Awal", "Mubaligin Lanjutan", "Mubaligin Akhir", "Takhosus Awal", "Takhosus Lanjutan", "Takhosus Akhir", "Online"]
    .map(k => `<option value="${k}" ${rapor.kelas === k ? 'selected' : ''}>${k}</option>`).join('');

  const [mapel] = await pool.query('SELECT * FROM rapor_santri_mapel WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);
  const [hafalan] = await pool.query('SELECT * FROM rapor_santri_hafalan WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);

  const mapelJson = JSON.stringify(mapel.map(m => ({ nama: m.nama_mata_pelajaran, angka: m.nilai_angka, huruf: m.nilai_huruf || '' })));
  const hafalanJson = JSON.stringify(hafalan.map(h => ({ juz: h.juz, murotal: h.murotal, kelancaran: h.kelancaran, tajwid: h.tajwid, adab: h.adab })));

  const formHtml = `
  <style>
    .section{margin-bottom:16px}
    input[type=number]{width:70px}
    .add-row{cursor:pointer;color:var(--brand);font-weight:600;border:none;background:none;font-size:.95rem}
    .del-row{cursor:pointer;color:var(--danger);border:none;background:none;font-size:1.1rem;padding:0 4px}
    .err-input{ border-color:var(--danger) !important; background:#fff2f2 !important; box-shadow:0 0 0 3px rgba(201,64,64,.15) !important; }
    table th, table td { padding: 8px; text-align: left; }
    table { width: 100%; border-collapse: collapse; }
    table th { background: var(--bg); font-weight: 600; border-bottom: 1px solid var(--line); }
    table td { border-bottom: 1px solid var(--line); }
  </style>
  <div style="max-width:900px;margin:0 auto">
    <div class="card section"><h3>Edit Rapor — ${escapeHtml(rapor.nama_santri)}</h3>
      <input type="hidden" id="raporId" value="${rapor.id_rapor}"/>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div><label>Nama Santri</label><input id="fNama" value="${escapeHtml(rapor.nama_santri)}" readonly style="background:var(--bg);cursor:not-allowed"/></div>
        <div><label>No Induk</label><input id="fNoInduk" value="${escapeHtml(rapor.no_induk_santri || '')}"/></div>
        <div><label>Kelas</label><select id="fKelas">${kelasOpts}</select></div>
        <div><label>Semester</label><select id="fSemester"><option value="ganjil" ${rapor.semester === 'ganjil' ? 'selected' : ''}>Ganjil</option><option value="genap" ${rapor.semester === 'genap' ? 'selected' : ''}>Genap</option></select></div>
        <div><label>Tahun Ajaran</label><input id="fTahunAjaran" value="${escapeHtml(rapor.tahun_ajaran)}" required/></div>
      </div>
    </div>
    <div class="card section"><h3>Nilai Mata Pelajaran</h3>
      <div style="overflow:auto"><table id="tblMapel"><thead><tr><th>Nama Mata Pelajaran</th><th>Nilai Angka</th><th>Nilai Huruf</th><th></th></tr></thead>
      <tbody id="mapelBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addMapelRow()" style="margin-top:10px">+ Tambah Mata Pelajaran</button>
    </div>
    <div class="card section"><h3>Nilai Hafalan</h3>
      <div style="overflow:auto"><table id="tblHafalan"><thead><tr><th>Juz</th><th>Murotal</th><th>Kelancaran</th><th>Tajwid</th><th>Adab</th><th></th></tr></thead>
      <tbody id="hafalanBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addHafalanRow()" style="margin-top:10px">+ Tambah Juz</button>
    </div>
    <div class="card section" style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn secondary" onclick="submitEdit('draft')">💾 Simpan Draft</button>
      <button class="btn" style="background:#16a34a;border-color:#15803d;color:#fff" onclick="submitEdit('tersimpan')">✅ Simpan & Lanjut ke Pratinjau</button>
      <a class="btn secondary" href="/akademik/rapor">Batal</a>
    </div>
    <div id="formMsg"></div>
  </div>
  <script>
  function v(id){return document.getElementById(id).value}
  let mapelIdx=0,hafalanIdx=0;
  function addMapelRow(nm,na,nh){
    const i=mapelIdx++;
    const tr=document.createElement('tr');tr.id='mr'+i;
    tr.innerHTML='<td><input data-f="mn" placeholder="Nama Mata Pelajaran" value="'+(nm||'')+'"/></td>'
      +'<td><input type="number" data-f="ma" min="0" max="100" value="'+(na??'')+'" oninput="autoHuruf(this)"/></td>'
      +'<td><input data-f="mh" style="width:60px" value="'+(nh||'')+'"/></td>'
      +'<td><button class="del-row" onclick="this.closest(\\'tr\\').remove()">✕</button></td>';
    document.getElementById('mapelBody').appendChild(tr);
  }
  function addHafalanRow(juz,mu,ke,ta,ad){
    const i=hafalanIdx++;
    const tr=document.createElement('tr');tr.id='hr'+i;
    tr.innerHTML='<td><input data-f="hj" style="width:100px" placeholder="Misal: 30" value="'+(juz||'')+'"/></td>'
      +'<td><input type="number" data-f="hmu" min="0" max="100" placeholder="0-100" value="'+(mu??'')+'"/></td>'
      +'<td><input type="number" data-f="hke" min="0" max="100" placeholder="0-100" value="'+(ke??'')+'"/></td>'
      +'<td><input type="number" data-f="hta" min="0" max="100" placeholder="0-100" value="'+(ta??'')+'"/></td>'
      +'<td><input type="number" data-f="had" min="0" max="100" placeholder="0-100" value="'+(ad??'')+'"/></td>'
      +'<td><button class="del-row" onclick="this.closest(\\'tr\\').remove()">✕</button></td>';
    document.getElementById('hafalanBody').appendChild(tr);
  }
  function autoHuruf(el){
    const n=parseInt(el.value);const tr=el.closest('tr');
    const h=tr.querySelector('[data-f=mh]');
    if(isNaN(n)){h.value='';return;}
    h.value=n>=85?'A':n>=75?'B':n>=65?'C':n>=50?'D':'E';
  }
  function getMapelData(){
    const rows=[];document.querySelectorAll('#mapelBody tr').forEach(tr=>{
      const n=tr.querySelector('[data-f=mn]').value.trim();
      const a=parseInt(tr.querySelector('[data-f=ma]').value);
      const h=tr.querySelector('[data-f=mh]').value.trim();
      if(n)rows.push({nama:n,angka:isNaN(a)?null:a,huruf:h});
    });return rows;
  }
  function getHafalanData(){
    const rows=[];document.querySelectorAll('#hafalanBody tr').forEach(tr=>{
      const j=tr.querySelector('[data-f=hj]').value.trim();
      const mu=parseInt(tr.querySelector('[data-f=hmu]').value);
      const ke=parseInt(tr.querySelector('[data-f=hke]').value);
      const ta=parseInt(tr.querySelector('[data-f=hta]').value);
      const ad=parseInt(tr.querySelector('[data-f=had]').value);
      if(j)rows.push({juz:j,murotal:isNaN(mu)?null:mu,kelancaran:isNaN(ke)?null:ke,tajwid:isNaN(ta)?null:ta,adab:isNaN(ad)?null:ad});
    });return rows;
  }
  function clearErr(){ document.querySelectorAll('.err-input').forEach(e=>e.classList.remove('err-input')); }
  function markErr(el){ if(el)el.classList.add('err-input'); }
  function validateForm(){
    clearErr(); let ok=true;
    const reqIds=['fKelas','fSemester','fTahunAjaran'];
    reqIds.forEach(id=>{ const el=document.getElementById(id); if(!el||!el.value.trim()){markErr(el);ok=false;} });
    
    let mCount=0, hCount=0;
    document.querySelectorAll('#mapelBody tr').forEach(tr=>{
      const ni=tr.querySelector('[data-f=mn]'), ai=tr.querySelector('[data-f=ma]'), hi=tr.querySelector('[data-f=mh]');
      const n=ni.value.trim(), a=ai.value.trim(), h=hi.value.trim();
      if(n||a||h){
         mCount++;
         if(!n){markErr(ni);ok=false;}
         if(!a||isNaN(a)||a<0||a>100){markErr(ai);ok=false;}
         if(!h||!/^[A-E]$/i.test(h)){markErr(hi);ok=false;}
      }
    });

    document.querySelectorAll('#hafalanBody tr').forEach(tr=>{
      const ji=tr.querySelector('[data-f=hj]'), mui=tr.querySelector('[data-f=hmu]'), kei=tr.querySelector('[data-f=hke]'), tai=tr.querySelector('[data-f=hta]'), adi=tr.querySelector('[data-f=had]');
      const j=ji.value.trim(), mu=mui.value.trim(), ke=kei.value.trim(), ta=tai.value.trim(), ad=adi.value.trim();
      if(j||mu||ke||ta||ad){
         hCount++;
         if(!j){markErr(ji);ok=false;}
         if(!mu||isNaN(mu)||mu<0||mu>100){markErr(mui);ok=false;}
         if(!ke||isNaN(ke)||ke<0||ke>100){markErr(kei);ok=false;}
         if(!ta||isNaN(ta)||ta<0||ta>100){markErr(tai);ok=false;}
         if(!ad||isNaN(ad)||ad<0||ad>100){markErr(adi);ok=false;}
      }
    });

    if(!mCount && !hCount){ alert('Isi minimal satu nilai mata pelajaran atau hafalan!'); ok=false; }
    if(!ok){ document.getElementById('formMsg').innerHTML='<div class="card" style="background:#fef2f2;border-color:var(--danger);color:#991b1b;margin-top:10px">❌ Terdapat isian yang masih kosong atau tidak valid (ditandai warna merah). Silakan lengkapi terlebih dahulu.</div>'; }
    return ok;
  }
  function submitEdit(status){
    if(!validateForm()) return;
    const mapel=getMapelData();const hafalan=getHafalanData();
    const ta=v('fTahunAjaran');
    const raporId=v('raporId');
    const body={kelas:v('fKelas'),semester:v('fSemester'),tahun_ajaran:ta,status_rapor:status,mapel:mapel,hafalan:hafalan};
    document.querySelectorAll('.btn').forEach(b=>{b.disabled=true;b.style.opacity='0.5';b.style.pointerEvents='none';});
    fetch('/akademik/rapor/'+raporId+'/update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(r=>r.json()).then(d=>{
      if(d.ok){
         window.location.href = '/akademik/rapor/' + raporId;
      }else{
        alert('Error: '+(d.error||'Gagal'));
        document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});
      }
    }).catch(()=>{
      alert('Terjadi kesalahan jaringan.');
      document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});
    });
  }
  // Load existing data
  const _m=${mapelJson};const _h=${hafalanJson};
  _m.forEach(m=>addMapelRow(m.nama,m.angka,m.huruf));
  _h.forEach(h=>addHafalanRow(h.juz,h.murotal,h.kelancaran,h.tajwid,h.adab));
  if(!_m.length)addMapelRow();if(!_h.length)addHafalanRow();
  </script>`;

  res.send(page('Edit Rapor Santri', formHtml, req.user));
});

router.post('/akademik/rapor/:id/update', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const { kelas, semester, tahun_ajaran, status_rapor, mapel, hafalan } = req.body;
  const id = req.params.id;
  try {
    const mapelNums = (mapel || []).map(m => m.angka).filter(v => v !== null && v !== undefined);
    const avgMapel = mapelNums.length ? (mapelNums.reduce((a, b) => a + b, 0) / mapelNums.length) : null;
    const hafalanAvgs = (hafalan || []).map(h => { const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined); return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; }).filter(v => v !== null);
    const avgHafalan = hafalanAvgs.length ? (hafalanAvgs.reduce((a, b) => a + b, 0) / hafalanAvgs.length) : null;

    await pool.query('UPDATE rapor_santri SET kelas=?,semester=?,tahun_ajaran=?,rata_rata_mapel=?,rata_rata_hafalan=?,status_rapor=?,updated_by=? WHERE id_rapor=?', [kelas, semester, tahun_ajaran, avgMapel, avgHafalan, status_rapor || 'draft', req.user.id, id]);
    await pool.query('DELETE FROM rapor_santri_mapel WHERE id_rapor=?', [id]);
    await pool.query('DELETE FROM rapor_santri_hafalan WHERE id_rapor=?', [id]);
    for (const m of (mapel || [])) { if (!m.nama) continue; await pool.query('INSERT INTO rapor_santri_mapel (id_rapor,nama_mata_pelajaran,nilai_angka,nilai_huruf) VALUES (?,?,?,?)', [id, m.nama, m.angka, m.huruf || null]); }
    for (const h of (hafalan || [])) { if (!h.juz) continue; const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined); const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) : null; await pool.query('INSERT INTO rapor_santri_hafalan (id_rapor,juz,murotal,kelancaran,tajwid,adab,rata_rata) VALUES (?,?,?,?,?,?,?)', [id, h.juz, h.murotal, h.kelancaran, h.tajwid, h.adab, avg]); }

    const label = status_rapor === 'terkirim' ? 'dikirim' : status_rapor === 'tersimpan' ? 'disimpan' : 'disimpan sebagai draft';
    res.json({ ok: true, message: `Rapor berhasil ${label}.` });
  } catch (e) { console.error(e); res.json({ ok: false, error: e.message }); }
});

router.post('/akademik/rapor/:id/send', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  await pool.query('UPDATE rapor_santri SET status_rapor="terkirim", updated_by=? WHERE id_rapor=?', [req.user.id, req.params.id]);
  res.redirect('/akademik/rapor/' + req.params.id);
});

module.exports = router;
