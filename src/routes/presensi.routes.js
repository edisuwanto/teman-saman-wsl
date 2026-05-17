const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { page, escapeHtml, fmtDateOnly, fmtTime24Dot, monthOptions } = require('../ui/ui');
const { authRequired, requireRoles, forbidRoles } = require('../middlewares/auth');

// --- ADMIN RECAP (MANAGE) ---
router.get('/presensi/manage', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'staff_hr', 'karyawan_asatidz'), async (req, res) => {
  const pool = getPool();
  const { tanggal, role, q } = req.query;

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const nowTime = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });
  const filterDate = tanggal || today;

  let query = `SELECT p.*, u.name as user_name, r.name as role_name 
                 FROM presensi p 
                 LEFT JOIN users u ON u.id = p.user_id 
                 LEFT JOIN roles r ON r.id = u.role_id 
                 WHERE p.tanggal = ?`;
  const params = [filterDate];

  if (role) {
    query += ` AND p.jabatan = ?`;
    params.push(role);
  }
  if (q) {
    query += ` AND (p.nama LIKE ? OR p.keterangan LIKE ?)`;
    params.push(`%${q}%`, `%${q}%`);
  }

  query += ` ORDER BY p.nama ASC`;
  const [rows] = await pool.query(query, params);

  // --- Personal presensi state for current user ---
  const [[myToday]] = await pool.query(
    `SELECT * FROM presensi WHERE user_id=? AND tanggal=? ORDER BY id DESC LIMIT 1`,
    [req.user.id, today]
  );
  const alreadyCheckedIn = !!myToday;
  const canCheckOut = myToday && !myToday.waktu_pulang;

  // --- Pre-build Check-In Card Body ---
  let checkInCardBody;
  if (!alreadyCheckedIn) {
    checkInCardBody = `
      <form method="POST" action="/presensi/checkin">
        <input type="hidden" name="redirect_to" value="/presensi/manage"/>
        <div style="display:grid; gap:14px">
          <div>
            <label>Nama Lengkap</label>
            <input name="nama" value="${escapeHtml(req.user.name)}" readonly style="background:var(--bg-subtle);cursor:not-allowed"/>
          </div>
          <div>
            <label style="font-weight:bold;margin-bottom:10px">Jabatan</label>
            <div style="display:flex;gap:16px;flex-wrap:wrap">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:normal;margin:0">
                <input type="radio" name="jabatan" value="karyawan" required onclick="toggleManageJabatan()"> Karyawan
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:normal;margin:0">
                <input type="radio" name="jabatan" value="asatidz" onclick="toggleManageJabatan()"> Asatidz
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:normal;margin:0">
                <input type="radio" name="jabatan" value="pengurus" onclick="toggleManageJabatan()"> Pengurus
              </label>
            </div>
          </div>
          <div id="manageDivMapel" style="display:none">
            <label>Mata Pelajaran</label>
            <input name="mata_pelajaran" placeholder="Contoh: Tahfidz, Fiqih, dll"/>
          </div>
          <div id="manageDivHalaqoh" style="display:none">
            <label>Halaqoh</label>
            <input name="halaqoh" placeholder="Contoh: Halaqoh 1, Halaqoh 2"/>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px">
            <div>
              <label>Tanggal</label>
              <input type="date" name="tanggal" value="${today}" readonly style="background:var(--bg-subtle);cursor:not-allowed"/>
            </div>
            <div>
              <label>Waktu Masuk</label>
              <input type="time" name="waktu_masuk" value="${nowTime}" required/>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px">
            <div>
              <label>Kehadiran</label>
              <select name="kehadiran" required>
                <option value="Hadir">Hadir</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Cuti">Cuti</option>
              </select>
            </div>
            <div>
              <label>Mode</label>
              <select name="mode" required>
                <option value="offline">Offline</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
          </div>
        </div>
        <div style="margin-top:20px">
          <button class="btn" type="submit" style="width:100%">✅ Simpan Check In</button>
        </div>
      </form>
      <script>
        function toggleManageJabatan() {
          const radios = document.getElementsByName('jabatan');
          let val;
          for (const r of radios) { if (r.checked) val = r.value; }
          const dM = document.getElementById('manageDivMapel');
          const dH = document.getElementById('manageDivHalaqoh');
          if (dM && dH) {
            if (val === 'asatidz') { dM.style.display='block'; dH.style.display='block'; }
            else { dM.style.display='none'; dH.style.display='none'; }
          }
        }
      </script>`;
  } else {
    checkInCardBody = `
      <div style="padding:24px; text-align:center; background:var(--brand-soft); border-radius:12px;">
        <p style="margin:0; font-weight:bold; color:var(--brand-700); font-size:1.05rem">✅ Anda sudah Check In hari ini</p>
        <p style="margin:8px 0 0 0; font-size:0.9rem" class="muted">Waktu Masuk: <strong>${fmtTime24Dot(myToday.waktu_masuk)}</strong></p>
      </div>`;
  }

  // --- Pre-build Check-Out Card Body ---
  let checkOutCardBody;
  if (canCheckOut) {
    const isAsatidz = myToday.jabatan === 'asatidz';
    checkOutCardBody = `
      <form method="POST" action="/presensi/checkout">
        <input type="hidden" name="redirect_to" value="/presensi/manage"/>
        <input type="hidden" name="id" value="${myToday.id}"/>
        <div style="display:grid; gap:14px">
          <div>
            <label>Nama Lengkap</label>
            <input value="${escapeHtml(myToday.nama)}" readonly style="background:var(--bg-subtle);cursor:not-allowed"/>
          </div>


          ${isAsatidz ? `
          <div>
            <label>Mata Pelajaran</label>
            <input name="mata_pelajaran" value="${escapeHtml(myToday.mata_pelajaran || '')}" placeholder="Contoh: Tahfidz, Fiqih, dll"/>
          </div>
          <div>
            <label>Halaqoh</label>
            <input name="halaqoh" value="${escapeHtml(myToday.halaqoh || '')}" placeholder="Contoh: Halaqoh 1, Halaqoh 2"/>
          </div>
          ` : ''}
          <div>
            <label>Waktu Pulang</label>
            <input type="time" name="waktu_pulang" value="${nowTime}" required/>
          </div>
          <div>
            <label>Keterangan</label>
            <textarea name="keterangan" rows="3" placeholder="Catatan tambahan (opsional)">${escapeHtml(myToday.keterangan || '')}</textarea>
          </div>
        </div>
        <div style="margin-top:20px">
          <button class="btn" type="submit" style="width:100%; background:var(--warning); border-color:var(--warning)">🚪 Simpan Check Out</button>
        </div>
      </form>`;
  } else if (alreadyCheckedIn) {
    checkOutCardBody = `
      <div style="padding:24px; text-align:center; background:var(--brand-soft); border-radius:12px;">
        <p style="margin:0; font-weight:bold; color:var(--brand-700); font-size:1.05rem">✅ Anda sudah Check Out hari ini</p>
        <p style="margin:8px 0 0 0; font-size:0.9rem" class="muted">Waktu Pulang: <strong>${fmtTime24Dot(myToday.waktu_pulang)}</strong></p>
      </div>`;
  } else {
    checkOutCardBody = `
      <div style="padding:24px; text-align:center; background:var(--bg-subtle); border-radius:12px;">
        <p style="margin:0; color:var(--muted)">Silakan <strong>Check In</strong> terlebih dahulu.</p>
      </div>`;
  }

  // --- Pre-build Table Rows ---
  const rekapRows = rows.map(r => `
    <tr>
      <td>${escapeHtml(r.nama)}</td>
      <td>${escapeHtml(r.jabatan || '-')}</td>
      <td>${fmtDateOnly(r.tanggal)}</td>
      <td>${fmtTime24Dot(r.waktu_masuk)}</td>
      <td><span class="chip" style="${r.kehadiran === 'Hadir' ? 'background:#e8f5e9;color:#1b5e20' : 'background:#fff3e0;color:#e65100'}">${r.kehadiran}</span></td>
      <td>${r.mode === 'hybrid' ? 'Hybrid' : (r.mode === 'online' ? 'Online' : 'Offline')}</td>
      <td>${fmtTime24Dot(r.waktu_pulang) || '-'}</td>
      <td>${r.jabatan === 'asatidz' ? escapeHtml(r.mata_pelajaran || '-') : '-'}</td>
      <td>${r.jabatan === 'asatidz' ? escapeHtml(r.halaqoh || '-') : '-'}</td>
      <td>${escapeHtml(r.keterangan || '-')}</td>
      <td>
        ${(() => {
          const canManageAll = ['admin', 'pengurus', 'staff_admin'].includes(req.user.role);
          if (canManageAll) {
            return `<form method="POST" action="/presensi/${r.id}/delete_admin" style="display:inline" onsubmit="return confirm('Hapus presensi ini?')">
                      <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:0.8rem" type="submit">Hapus</button>
                    </form>`;
          } else if (r.user_id === req.user.id) {
            return `<form method="POST" action="/presensi/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus presensi ini?')">
                      <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:0.8rem" type="submit">Hapus</button>
                    </form>`;
          }
          return '-';
        })()}
      </td>
    </tr>`).join('') || '<tr><td colspan="11" class="muted" style="text-align:center">Tidak ada data presensi pada tanggal ini.</td></tr>';

  // --- Assemble Final HTML ---
  const html = `
    <!-- Check-In / Check-Out Cards -->
    <div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:24px">
      <div class="card" style="border-top:4px solid var(--brand); flex:1; min-width:320px">
        <h3 style="margin-top:0; border-bottom:1px solid var(--line); padding-bottom:12px; margin-bottom:16px; display:flex; align-items:center; gap:8px">
          <span style="font-size:1.3rem">📋</span> Check In
        </h3>
        ${checkInCardBody}
      </div>
      <div class="card" style="border-top:4px solid var(--warning); flex:1; min-width:320px">
        <h3 style="margin-top:0; border-bottom:1px solid var(--line); padding-bottom:12px; margin-bottom:16px; display:flex; align-items:center; gap:8px">
          <span style="font-size:1.3rem">🚪</span> Check Out
        </h3>
        ${checkOutCardBody}
      </div>
    </div>





    <!-- Rekap Presensi -->
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px">
        <h4 style="margin:0; display:flex; align-items:center; gap:8px">
          <span style="font-size:1.1rem">📊</span> Rekap Presensi (${fmtDateOnly(filterDate)})
        </h4>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap">
          <form method="GET" action="/presensi/manage" style="display:flex; align-items:center; gap:8px; margin:0">
            <input type="date" name="tanggal" value="${filterDate}" style="padding:6px 10px; border:1px solid var(--line); border-radius:6px; font-size:0.85rem"/>
            <button class="btn secondary" type="submit" style="padding:6px 14px; font-size:0.85rem">Filter</button>
          </form>
          <a href="/presensi/manage/download?tanggal=${filterDate}" class="btn" style="padding:6px 14px; font-size:0.85rem; display:inline-flex; align-items:center; gap:6px; text-decoration:none">
            📥 Download
          </a>
        </div>
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Nama Lengkap</th><th>Jabatan</th><th>Tanggal</th><th>Waktu Masuk</th>
              <th>Kehadiran</th><th>Mode</th><th>Waktu Pulang</th><th>Mata Pelajaran</th>
              <th>Halaqoh</th><th>Keterangan</th><th style="width:80px">Aksi</th>
            </tr>
          </thead>
          <tbody>${rekapRows}</tbody>
        </table>
      </div>
    </div>`;

  res.send(page('Kelola Presensi', html, req.user));
});

// --- DOWNLOAD CSV REKAP HARIAN ---
router.get('/presensi/manage/download', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'staff_hr', 'karyawan_asatidz'), async (req, res) => {
  const pool = getPool();
  const tanggal = req.query.tanggal || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

  const [rows] = await pool.query(
    `SELECT p.nama, p.jabatan, p.tanggal, p.waktu_masuk, p.kehadiran, p.mode, p.waktu_pulang, p.mata_pelajaran, p.halaqoh, p.keterangan
     FROM presensi p WHERE p.tanggal = ? ORDER BY p.nama ASC`, [tanggal]
  );

  const header = 'Nama Lengkap,Jabatan,Tanggal,Waktu Masuk,Kehadiran,Mode,Waktu Pulang,Mata Pelajaran,Halaqoh,Keterangan';
  const csvRows = rows.map(r => {
    const cols = [
      r.nama || '',
      r.jabatan || '',
      fmtDateOnly(r.tanggal),
      fmtTime24Dot(r.waktu_masuk) || '',
      r.kehadiran || '',
      r.mode || '',
      fmtTime24Dot(r.waktu_pulang) || '',
      r.mata_pelajaran || '',
      r.halaqoh || '',
      r.keterangan || ''
    ];
    return cols.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',');
  });

  const csv = [header, ...csvRows].join('\n');
  const filename = `rekap-presensi-${tanggal}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('\uFEFF' + csv);
});

// --- PERSONAL ACTIONS ---

// List & Form Presensi (Personal)
router.get('/presensi', authRequired, forbidRoles('santri'), async (req, res) => {
  const pool = getPool();
  const userId = req.user.id;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

  // Global Check In/Out Data for Today (Show everyone)
  const [todayGlobal] = await pool.query(`SELECT * FROM presensi WHERE tanggal =? ORDER BY waktu_masuk DESC`, [today]);

  // Personal Context for Forms
  const myToday = todayGlobal.find(r => r.user_id === userId);
  const alreadyCheckedIn = !!myToday;
  const canCheckOut = myToday && !myToday.waktu_pulang;
  const lastRecord = myToday || {}; // Safe access

  // History (Personal)
  const [history] = await pool.query(`SELECT * FROM presensi WHERE user_id =? ORDER BY tanggal DESC, waktu_masuk DESC LIMIT 30`, [userId]);

  // Check In Table: Show All Check Ins today
  const checkInTableRows = todayGlobal.map(r => `
    <tr>
      <td>${escapeHtml(r.nama)}</td>
      <td>${fmtTime24Dot(r.waktu_masuk)}</td>
      <td>${fmtTime24Dot(r.waktu_pulang) || '-'}</td>
      <td>${escapeHtml(r.keterangan || '-')}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" class="muted">Belum ada data check-in hari ini.</td></tr>';

  // Check Out Table: Show All Check Outs today (only those who have pulled out)
  const checkOutTableRows = todayGlobal.filter(r => r.waktu_pulang).map(r => `
    <tr>
      <td>${escapeHtml(r.nama)}</td>
      <td>${fmtTime24Dot(r.waktu_pulang)}</td>
      <td>${escapeHtml(r.keterangan || '-')}</td>
    </tr>
  `).join('') || '<tr><td colspan="3" class="muted">Belum ada data check-out hari ini.</td></tr>';

  const recapTableRows = history.map(r => `
    <tr>
      <td>${escapeHtml(r.nama)}</td>
      <td>${fmtDateOnly(r.tanggal)}</td>
      <td>${fmtTime24Dot(r.waktu_masuk)}</td>
      <td>${fmtTime24Dot(r.waktu_pulang)}</td>
      <td>${escapeHtml(r.keterangan || '-')}</td>
    </tr>
  `).join('');

  const html = `
    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(350px, 1fr)); gap:24px; margin-bottom:24px">
      <!-- Check In Card -->
      <div class="card" style="border-top: 4px solid var(--brand)">
        <h3 style="margin-top:0; border-bottom:1px solid var(--line); padding-bottom:12px; margin-bottom:16px">Form Check In</h3>
        ${!alreadyCheckedIn ? `
        <form method="POST" action="/presensi/checkin">
          <div style="margin-bottom:16px">
            <label style="display:block;margin-bottom:8px;font-weight:bold">Jabatan</label>
            <div style="display:flex;gap:16px;flex-wrap:wrap">
              <label><input type="radio" name="jabatan" value="asatidz" required onclick="togglePresensiForm()"> Asatidz</label>
              <label><input type="radio" name="jabatan" value="karyawan" onclick="togglePresensiForm()"> Karyawan</label>
              <label><input type="radio" name="jabatan" value="pengurus" onclick="togglePresensiForm()"> Pengurus</label>
            </div>
          </div>

          <div class="grid" style="grid-template-columns: 1fr; gap:12px">
             <div><label>Nama Lengkap</label><input name="nama" value="${escapeHtml(req.user.name)}" readonly style="background:var(--bg-subtle)"/></div>
             <div class="grid" style="grid-template-columns: 1fr 1fr; gap:12px">
                <div><label>Tanggal</label><input type="date" name="tanggal" value="${today}" readonly style="background:var(--bg-subtle)"/></div>
                <div><label>Waktu Masuk</label><input type="time" name="waktu_masuk" value="${new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })}" required/></div>
             </div>
             
             <div class="grid" style="grid-template-columns: 1fr 1fr; gap:12px">
                 <div><label>Kehadiran</label>
                   <select name="kehadiran" required>
                     <option value="Hadir">Hadir</option>
                     <option value="Izin">Izin</option>
                     <option value="Sakit">Sakit</option>
                     <option value="Cuti">Cuti</option>
                   </select>
                 </div>
                 <div><label>Mode</label>
                   <select name="mode" required>
                     <option value="offline">Offline</option>
                     <option value="online">Online</option>
                     <option value="hybrid">Hybrid</option>
                   </select>
                 </div>
             </div>
             
             <div id="divMapel" style="display:none"><label>Mata Pelajaran</label><input name="mata_pelajaran"/></div>
             <div id="divHalaqoh" style="display:none"><label>Halaqoh</label><input name="halaqoh"/></div>
             
             <div><label>Keterangan</label><textarea name="keterangan" rows="2"></textarea></div>
          </div>
          <div style="margin-top:20px"><button class="btn" type="submit">Simpan Check In</button></div>
        </form>
        ` : `<div style="padding:20px; text-align:center; background:var(--bg-subtle); border-radius:8px;">
               <p style="margin:0; font-weight:bold; color:var(--success)">Anda sudah melakukan Check In hari ini.</p>
               <p style="margin:5px 0 0 0; font-size:0.9rem" class="muted">Waktu Masuk: ${fmtTime24Dot(lastRecord.waktu_masuk)}</p>
             </div>`}
      </div>

      <!--Check Out Card-->
    <div class="card" style="border-top: 4px solid var(--warning)">
      <h3 style="margin-top:0; border-bottom:1px solid var(--line); padding-bottom:12px; margin-bottom:16px">Form Check Out</h3>
      ${canCheckOut ? `
        <form method="POST" action="/presensi/checkout">
          <input type="hidden" name="id" value="${lastRecord.id}"/>
          <div class="grid" style="grid-template-columns: 1fr; gap:12px">
             <div><label>Nama Lengkap</label><input value="${escapeHtml(lastRecord.nama)}" readonly style="background:var(--bg-subtle)"/></div>
             <div><label>Waktu Pulang</label><input type="time" name="waktu_pulang" value="${new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })}" required/></div>
             <div><label>Keterangan (Update)</label><textarea name="keterangan" rows="2">${escapeHtml(lastRecord.keterangan || '')}</textarea></div>
          </div>
          <div style="margin-top:20px"><button class="btn warning" type="submit">Simpan Check Out</button></div>
        </form>
        ` : (alreadyCheckedIn ?
      `<div style="padding:20px; text-align:center; background:var(--bg-subtle); border-radius:8px;">
               <p style="margin:0; font-weight:bold; color:var(--success)">Anda sudah Check Out hari ini.</p>
               <p style="margin:5px 0 0 0; font-size:0.9rem" class="muted">Waktu Pulang: ${fmtTime24Dot(lastRecord.waktu_pulang)}</p>
             </div>`
      :
      `<div style="padding:20px; text-align:center; background:var(--bg-subtle); border-radius:8px;">
               <p style="margin:0; color:var(--text-muted)">Silakan Check In terlebih dahulu.</p>
             </div>`)}
    </div>
    </div>

    <script>
        function togglePresensiForm() {
            const radios = document.getElementsByName('jabatan');
            let val;
            for(const r of radios) { if(r.checked) val = r.value; }
            
            const dM = document.getElementById('divMapel');
            const dH = document.getElementById('divHalaqoh');

            if(val === 'asatidz') {
                dM.style.display = 'block';
                dH.style.display = 'block';
            } else {
                dM.style.display = 'none';
                dH.style.display = 'none';
            }
        }
    </script>

    <!--Tables-->
    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:24px; margin-top:24px">
        <div class="card">
            <h4>Tabel Check In (Hari Ini - Semua User)</h4>
            <div style="overflow:auto">
                <table style="font-size:0.9rem">
                    <thead><tr><th>Nama</th><th>Masuk</th><th>Pulang</th><th>Ket</th></tr></thead>
                    <tbody>${checkInTableRows}</tbody>
                </table>
            </div>
        </div>
        <div class="card">
            <h4>Tabel Check Out (Hari Ini - Semua User)</h4>
            <div style="overflow:auto">
                <table style="font-size:0.9rem">
                    <thead><tr><th>Nama</th><th>Pulang</th><th>Ket</th></tr></thead>
                    <tbody>${checkOutTableRows}</tbody>
                </table>
            </div>
        </div>
    </div>

    <div class="card" style="margin-top:24px">
        <h4>Rekap Data Presensi (30 Hari Terakhir)</h4>
        <div style="overflow:auto">
            <table>
                <thead><tr><th>Nama Lengkap</th><th>Tanggal</th><th>Waktu Masuk</th><th>Waktu Pulang</th><th>Keterangan</th></tr></thead>
                <tbody>${recapTableRows}</tbody>
            </table>
        </div>
    </div>
  `;

  res.send(page('Presensi Saya', html, req.user));
});

router.post('/presensi/checkin', authRequired, forbidRoles('santri'), async (req, res) => {
  const { jabatan, nama, tanggal, kehadiran, mode, waktu_masuk, mata_pelajaran, halaqoh, keterangan, redirect_to } = req.body;
  const pool = getPool();
  const user = req.user;

  // Date parsing
  const d = new Date(tanggal || new Date());
  const bulan = d.toLocaleString('id-ID', { month: 'long' });
  const tahun = d.getFullYear();

  const allowedRedirects = ['/dashboard', '/presensi/manage'];
  const redirectUrl = allowedRedirects.includes(redirect_to) ? redirect_to : '/presensi';

  try {
    await pool.query(
      `INSERT INTO presensi(user_id, nama, jabatan, tanggal, bulan, tahun, waktu_masuk, mode, mata_pelajaran, halaqoh, keterangan, kehadiran)
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      [user.id, nama, jabatan, tanggal, bulan, tahun, waktu_masuk, mode, mata_pelajaran, halaqoh, keterangan, kehadiran]
    );
    res.redirect(redirectUrl);
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal Check In: ${escapeHtml(e.message)}<br><a href="${redirectUrl}" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/presensi/checkout', authRequired, forbidRoles('santri'), async (req, res) => {
  const { id, waktu_pulang, keterangan, mata_pelajaran, halaqoh, redirect_to } = req.body;
  const pool = getPool();
  const allowedRedirects = ['/dashboard', '/presensi/manage'];
  const redirectUrl = allowedRedirects.includes(redirect_to) ? redirect_to : '/presensi';
  try {
    // Verify ownership
    const [[exists]] = await pool.query(`SELECT id FROM presensi WHERE id=? AND user_id=?`, [id, req.user.id]);
    if (!exists) throw new Error('Data tidak valid');

    await pool.query(
      `UPDATE presensi SET waktu_pulang=?, keterangan=?, mata_pelajaran=COALESCE(?,mata_pelajaran), halaqoh=COALESCE(?,halaqoh) WHERE id=?`,
      [waktu_pulang, keterangan, mata_pelajaran || null, halaqoh || null, id]
    );
    res.redirect(redirectUrl);
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal Check Out: ${escapeHtml(e.message)}<br><a href="${redirectUrl}" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/presensi/:id/delete', authRequired, forbidRoles('santri'), async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM presensi WHERE id=? AND user_id=?`, [req.params.id, req.user.id]);
  const ref = req.get('Referrer') || '/dashboard';
  res.redirect(ref);
});

router.post('/presensi/:id/delete_admin', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  await pool.query(`DELETE FROM presensi WHERE id=?`, [req.params.id]);
  res.redirect('/presensi/manage');
});

// Admin Manual Create (Keep this as is, separate from Personal)
router.post('/presensi/manage/create', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const { nama, jabatan, tanggal, waktu_masuk, waktu_pulang, kehadiran, mode, mata_pelajaran, halaqoh, keterangan } = req.body;
  const pool = getPool();

  const d = new Date(tanggal);
  const bulan = d.toLocaleString('id-ID', { month: 'long' });
  const tahun = d.getFullYear();

  try {
    await pool.query(
      `INSERT INTO presensi(user_id, nama, jabatan, tanggal, bulan, tahun, waktu_masuk, waktu_pulang, kehadiran, mode, mata_pelajaran, halaqoh, keterangan)
  VALUES(NULL,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [nama, jabatan, tanggal, bulan, tahun, waktu_masuk || null, waktu_pulang || null, kehadiran, mode, mata_pelajaran, halaqoh, keterangan]
    );
    res.redirect('/presensi/manage?tanggal=' + tanggal);
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal Input Manual: ${escapeHtml(e.message)}<br><a href="/presensi/manage" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

module.exports = router;
