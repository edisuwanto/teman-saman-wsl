const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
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
