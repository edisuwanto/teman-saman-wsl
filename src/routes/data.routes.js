const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { authRequired, requireRoles } = require('../middlewares/auth');
const { page, escapeHtml, fmtDateOnly } = require('../ui/ui');

// Configuration for each data module
const MODULES = {
    'pengurus': {
        table: 'pengurus',
        title: 'Data Pengurus',
        fields: [
            { name: 'jabatan', label: 'Jabatan' },
            { name: 'keterangan', label: 'Keterangan', type: 'textarea' }
        ]
    },
    'karyawan-asatidz': {
        table: 'karyawan_asatidz',
        title: 'Data Karyawan & Asatidz',
        fields: [
            { name: 'jabatan', label: 'Jabatan' },
            { name: 'bidang', label: 'Bidang' }
        ]
    },
    'santri': {
        table: 'santri',
        title: 'Data Santri',
        fields: [
            { name: 'angkatan', label: 'Angkatan', type: 'select', options: Array.from({ length: 99 }, (_, i) => String(i + 1)) },
            {
                name: 'kelas', label: 'Kelas', type: 'select', options: [
                    "I'dad",
                    "Mubaligin Awal", "Mubaligin Lanjutan", "Mubaligin Akhir",
                    "Takhosus Awal", "Takhosus Lanjutan", "Takhosus Akhir",
                    "Online"
                ]
            }
        ]
    },
    'alumni': {
        table: 'alumni',
        title: 'Data Alumni',
        fields: [
            { name: 'angkatan', label: 'Angkatan', type: 'select', options: Array.from({ length: 99 }, (_, i) => String(i + 1)) },
            { name: 'tahun_lulus', label: 'Tahun Lulus' },
            { name: 'pekerjaan', label: 'Pekerjaan' } // Overrides common if needed, or just specific
        ]
    },
    'keluarga-saman': {
        table: 'keluarga_saman',
        title: "Keluarga Sam'an",
        fields: [
            { name: 'hubungan', label: 'Hubungan' }
        ]
    },
    'donatur': {
        table: 'donatur',
        title: 'Data Donatur',
        fields: [
            { name: 'kategori', label: 'Kategori', type: 'select', options: ['orang_tua_asuh', 'umum'] }
        ]
    }
};

const COMMON_FIELDS = [
    { name: 'nama', label: 'Nama Lengkap', required: true },
    { name: 'no_identitas', label: 'No. Identitas (NIK/NIP/NIS)', required: true },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'no_kontak', label: 'No. Kontak (HP/WA)' },
    { name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', options: ['Laki-laki', 'Perempuan'] },
    { name: 'tempat_lahir', label: 'Tempat Lahir' },
    { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date' },
    { name: 'alamat', label: 'Alamat Lengkap', type: 'textarea' },
    { name: 'provinsi', label: 'Provinsi' },
    { name: 'kota_kabupaten', label: 'Kota/Kabupaten' },
    { name: 'kecamatan', label: 'Kecamatan' },
    { name: 'kelurahan', label: 'Kelurahan' },
    { name: 'agama', label: 'Agama' },
    { name: 'status_pernikahan', label: 'Status Pernikahan', type: 'select', options: ['Belum Menikah', 'Menikah', 'Pernah Menikah'] },
    { name: 'golongan_darah', label: 'Golongan Darah', type: 'select', options: ['A', 'B', 'AB', 'O'] },
    { name: 'pendidikan_terakhir', label: 'Pendidikan Terakhir', type: 'select', options: ['TK', 'SD/MI', 'SMP/MTs', 'SMA/SMK/MA', 'S1', 'S2', 'S3', 'Pesantren', 'Tidak Sekolah'] },
    { name: 'nama_institusi', label: 'Nama Institusi Pendidikan' },
    { name: 'keahlian', label: 'Keahlian' },
    { name: 'facebook', label: 'Facebook URL' },
    { name: 'instagram', label: 'Instagram URL' },
    { name: 'tiktok', label: 'TikTok URL' },
    { name: 'youtube', label: 'YouTube URL' }
];

// Middleware to validate module type
const validateModule = (req, res, next) => {
    const type = req.params.type;
    const config = MODULES[type];
    if (!config) return res.status(404).send(page('Not Found', '<div class="card">Modul data tidak ditemukan.</div>', req.user));
    req.moduleConfig = config;
    next();
};

// --- ROUTES ---

// List Data
router.get('/data/:type', authRequired, validateModule, async (req, res) => {
    const { table, title, fields } = req.moduleConfig;
    const allFields = [...COMMON_FIELDS, ...fields];
    const pool = getPool();

    const pageNum = parseInt(req.query.page) || 1;
    const limit = 20;
    const offset = (pageNum - 1) * limit;
    const q = req.query.q || '';

    let whereClause = '';
    const queryParams = [];
    const countParams = [];

    if (q) {
        whereClause = 'WHERE nama LIKE ? OR no_identitas LIKE ?';
        const searchPattern = `%${q}%`;
        queryParams.push(searchPattern, searchPattern);
        countParams.push(searchPattern, searchPattern);
    }

    // Get total count for pagination
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM ${table} ${whereClause}`, countParams);
    const totalPages = Math.ceil(total / limit);

    // Get data
    const [rows] = await pool.query(`SELECT * FROM ${table} ${whereClause} ORDER BY nama ASC LIMIT ? OFFSET ?`, [...queryParams, limit, offset]);

    // Gender Summary for Santri
    let summaryHtml = '';
    if (req.params.type === 'santri') {
        const [stats] = await pool.query(`SELECT jenis_kelamin, COUNT(*) as c FROM ${table} GROUP BY jenis_kelamin`);
        let laki = 0, perempuan = 0;
        stats.forEach(s => {
            if (s.jenis_kelamin === 'Laki-laki') laki = s.c;
            if (s.jenis_kelamin === 'Perempuan') perempuan = s.c;
        });
        summaryHtml = `
        <div style="margin-bottom:20px; overflow-x:auto;">
            <table style="width:auto; min-width:300px; border-collapse: collapse;">
                <thead>
                    <tr style="background-color: #f8f9fa;">
                        <th style="padding: 8px 12px; border: 1px solid #ddd; text-align: left;">Kategori</th>
                        <th style="padding: 8px 12px; border: 1px solid #ddd; text-align: center;">Jumlah</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="padding: 8px 12px; border: 1px solid #ddd;">Santri Laki-laki</td>
                        <td style="padding: 8px 12px; border: 1px solid #ddd; text-align: center;">${laki}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 12px; border: 1px solid #ddd;">Santri Perempuan</td>
                        <td style="padding: 8px 12px; border: 1px solid #ddd; text-align: center;">${perempuan}</td>
                    </tr>
                    <tr style="background-color: #e3f2fd; font-weight: bold;">
                        <td style="padding: 8px 12px; border: 1px solid #ddd;">Total Keseluruhan</td>
                        <td style="padding: 8px 12px; border: 1px solid #ddd; text-align: center;">${laki + perempuan}</td>
                    </tr>
                </tbody>
            </table>
        </div>`;
    }

    const paginationHtml = totalPages > 1 ? `
    <div style="display:flex;gap:5px;align-items:center;margin-top:10px">
        ${pageNum > 1 ? `<a class="btn secondary small" href="?q=${escapeHtml(q)}&page=${pageNum - 1}">Prev</a>` : ''}
        <span>Halaman ${pageNum} dari ${totalPages}</span>
        ${pageNum < totalPages ? `<a class="btn secondary small" href="?q=${escapeHtml(q)}&page=${pageNum + 1}">Next</a>` : ''}
    </div>` : '';

    const tableHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>${title}</h3>
        <a class="btn" href="/data/${req.params.type}/create">+ Tambah Data</a>
      </div>

      ${summaryHtml}

      <div style="margin-bottom:12px">
        <form method="GET" action="" style="display:flex;gap:8px">
            <input type="text" name="q" value="${escapeHtml(q)}" placeholder="Cari nama atau no. identitas..." style="max-width:300px">
            <button type="submit" class="btn secondary">Cari</button>
            ${q ? `<a href="/data/${req.params.type}" class="btn secondary">Reset</a>` : ''}
        </form>
      </div>

      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              ${allFields.map(f => `<th>${f.label}</th>`).join('')}
              <th style="width:100px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
            <tr>
              ${allFields.map(f => {
        let val = r[f.name];
        if (val === null || val === undefined) val = '-';
        if (f.type === 'date' && val !== '-') {
            const d = new Date(val);
            if (!isNaN(d)) val = d.toLocaleDateString('id-ID');
        }
        return `<td>${escapeHtml(String(val))}</td>`;
    }).join('')}
              <td style="white-space:nowrap">
                <a class="btn secondary" href="/data/${req.params.type}/${r.id}">Lihat</a>
                <a class="btn secondary" href="/data/${req.params.type}/${r.id}/edit">Edit</a>
                <form method="POST" action="/data/${req.params.type}/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus data ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger)" type="submit">Hapus</button>
                </form>
              </td>
            </tr>
            `).join('') || `<tr><td colspan="${allFields.length + 1}" class="muted">Belum ada data.${q ? ' Coba kata kunci lain.' : ''}</td></tr>`}
          </tbody>
        </table>
      </div>
      ${paginationHtml}
    </div>`;

    res.send(page(title, tableHtml, req.user));
});

// Create Form
router.get('/data/:type/create', authRequired, validateModule, async (req, res) => {
    const { title, fields } = req.moduleConfig;
    const allFields = [...COMMON_FIELDS, ...fields];
    const pool = getPool();

    // For santri type, fetch users with santri role to auto-fill nama & no_identitas
    let santriUsers = [];
    if (req.params.type === 'santri') {
        const [rows] = await pool.query(`
            SELECT u.id, u.name, u.no_identitas
            FROM users u
            JOIN roles r ON u.role_id = r.id
            WHERE r.name = 'santri'
            ORDER BY u.name
        `);
        santriUsers = rows;
    }

    const formHtml = `
    <div class="card">
      <h3>Tambah ${title}</h3>
      <form method="POST" action="/data/${req.params.type}/create">
        ${req.params.type === 'santri' ? '<input type="hidden" name="user_id" id="userIdInput" />' : ''}
        <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));">
          ${allFields.map(f => {
        let input = '';
        const fieldId = 'field_' + f.name;

        // For santri type: nama becomes a select of santri users, no_identitas is readonly
        if (req.params.type === 'santri' && f.name === 'nama') {
            const userOpts = santriUsers.map(u => `<option value="${escapeHtml(u.name)}">${escapeHtml(u.name)}</option>`).join('');
            input = `<select name="${f.name}" id="${fieldId}" required onchange="autoFillSantriData()"><option value="">- Pilih Nama Santri -</option>${userOpts}</select>`;
        } else if (req.params.type === 'santri' && f.name === 'no_identitas') {
            input = `<input type="text" name="${f.name}" id="${fieldId}" readonly style="background:var(--bg);cursor:not-allowed" placeholder="Otomatis dari data user" />`;
        } else if (f.type === 'textarea') {
            input = `<textarea name="${f.name}" id="${fieldId}" ${f.required ? 'required' : ''}></textarea>`;
        } else if (f.type === 'select') {
            const opts = f.options.map(o => `<option value="${o}">${o}</option>`).join('');
            input = `<select name="${f.name}" id="${fieldId}" ${f.required ? 'required' : ''}><option value="">- Pilih -</option>${opts}</select>`;
        } else if (f.type === 'date') {
            input = `<input type="date" name="${f.name}" id="${fieldId}" ${f.required ? 'required' : ''} />`;
        } else {
            input = `<input type="${f.type || 'text'}" name="${f.name}" id="${fieldId}" ${f.required ? 'required' : ''} />`;
        }
        return `<div><label>${f.label} ${f.required ? '*' : ''}</label>${input}</div>`;
    }).join('')}
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan Data</button>
          <a class="btn secondary" href="/data/${req.params.type}">Batal</a>
        </div>
      </form>
    </div>
    ${req.params.type === 'santri' ? `
    <script>
      var santriUserMap = ${JSON.stringify(santriUsers.reduce((acc, u) => { acc[u.name] = { id: u.id, no_identitas: u.no_identitas || '' }; return acc; }, {}))};
      function autoFillSantriData() {
        var sel = document.getElementById('field_nama');
        var name = sel.value;
        var noIdInput = document.getElementById('field_no_identitas');
        var userIdInput = document.getElementById('userIdInput');
        if (name && santriUserMap[name]) {
          userIdInput.value = santriUserMap[name].id;
          noIdInput.value = santriUserMap[name].no_identitas;
        } else {
          userIdInput.value = '';
          noIdInput.value = '';
        }
      }
    </script>` : ''}`;

    res.send(page(`Tambah ${title}`, formHtml, req.user));
});

// Create Action
router.post('/data/:type/create', authRequired, validateModule, async (req, res) => {
    const { table, fields } = req.moduleConfig;
    const allFields = [...COMMON_FIELDS, ...fields];
    const pool = getPool();

    const colNames = [];
    const colValues = [];
    const placeholders = [];

    // For santri type, include user_id if provided
    if (req.params.type === 'santri' && req.body.user_id && req.body.user_id !== '') {
        colNames.push('user_id');
        colValues.push(req.body.user_id);
        placeholders.push('?');
    }

    for (const f of allFields) {
        if (req.body[f.name] !== undefined && req.body[f.name] !== '') {
            colNames.push(f.name);
            colValues.push(req.body[f.name]);
            placeholders.push('?');
        }
    }

    try {
        if (colNames.length > 0) {
            await pool.query(`INSERT INTO ${table} (${colNames.join(',')}) VALUES (${placeholders.join(',')})`, colValues);
        }
        res.redirect(`/data/${req.params.type}`);
    } catch (e) {
        res.status(400).send(page('Error', `<div class="card">Gagal menyimpan data: ${escapeHtml(e.message)}<br><a href="/data/${req.params.type}/create" class="btn secondary">Kembali</a></div>`, req.user));
    }
});

// Detail View
router.get('/data/:type/:id', authRequired, validateModule, async (req, res) => {
    const { table, title, fields } = req.moduleConfig;
    const allFields = [...COMMON_FIELDS, ...fields];
    const pool = getPool();
    const id = req.params.id;

    const [[data]] = await pool.query(`SELECT * FROM ${table} WHERE id=?`, [id]);
    if (!data) return res.status(404).send(page('Not Found', '<div class="card">Data tidak ditemukan.</div>', req.user));

    let html = `<div class="card" style="max-width:800px;margin:0 auto">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <h3 style="margin:0">Detail ${title}</h3>
        <div>
          <a class="btn secondary" style="padding:4px 10px;font-size:0.85rem" href="/data/${req.params.type}/${id}/edit">✏️ Edit</a>
          <a class="btn secondary" style="padding:4px 10px;font-size:0.85rem" href="/data/${req.params.type}">Kembali</a>
        </div>
      </div>
      <div style="overflow:auto">
        <table class="pv-table" style="width:100%;text-align:left;border-collapse:collapse">
          <tbody>`;

    allFields.forEach(f => {
        let val = data[f.name];
        if (val === null || val === undefined) val = '-';
        if (f.type === 'date' && val !== '-') {
            const d = new Date(val);
            if (!isNaN(d)) val = d.toLocaleDateString('id-ID');
        }
        html += `<tr><th style="width:250px;border:1px solid var(--line);padding:8px;background:var(--bg)">${f.label}</th><td style="border:1px solid var(--line);padding:8px">${escapeHtml(String(val))}</td></tr>`;
    });

    html += `</tbody></table></div>`;

    // Special block for Santri
    if (req.params.type === 'santri') {
        const [rapor] = await pool.query(`SELECT * FROM rapor_santri WHERE id_santri=? ORDER BY updated_at DESC`, [id]);
        
        const statusBadge = s => {
            const c = s === 'terkirim' ? '#16a34a' : s === 'tersimpan' ? '#2563eb' : '#a3a3a3';
            return `<span style="background:${c};color:#fff;padding:2px 10px;border-radius:8px;font-size:.85rem">${s.charAt(0).toUpperCase() + s.slice(1)}</span>`;
        };

        html += `<div style="margin-top:24px;display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3 style="margin:0">Riwayat Rapor (${rapor.length})</h3>
            <a class="btn" href="/akademik/rapor/create" style="padding:4px 10px;font-size:0.85rem">+ Rapor Baru</a>
        </div>
        <div style="overflow:auto; border:1px solid var(--line); border-radius:12px">
            <table style="margin:0; border:none; width:100%">
                <thead style="background:var(--bg)">
                    <tr><th>Semester</th><th>Tahun Ajaran</th><th>Rata-rata Mapel</th><th>Rata-rata Hafalan</th><th>Status</th><th>Aksi</th></tr>
                </thead>
                <tbody>`;
        
        if (rapor.length > 0) {
            rapor.forEach(r => {
                html += `<tr>
                    <td>${r.semester ? r.semester.charAt(0).toUpperCase() + r.semester.slice(1) : '-'}</td>
                    <td>${escapeHtml(r.tahun_ajaran || '-')}</td>
                    <td>${r.rata_rata_mapel != null ? Number(r.rata_rata_mapel).toFixed(2) : '-'}</td>
                    <td>${r.rata_rata_hafalan != null ? Number(r.rata_rata_hafalan).toFixed(2) : '-'}</td>
                    <td>${statusBadge(r.status_rapor)}</td>
                    <td style="white-space:nowrap">
                        <a class="btn secondary" style="padding:4px 8px;font-size:0.85rem" href="/akademik/rapor/${r.id_rapor}">Lihat Detail</a>
                        <a class="btn secondary" style="padding:4px 8px;font-size:0.85rem" href="/akademik/rapor/${r.id_rapor}/edit">Edit</a>
                    </td>
                </tr>`;
            });
        } else {
            html += `<tr><td colspan="6" class="muted" style="text-align:center">Belum ada riwayat rapor.</td></tr>`;
        }
        html += `</tbody></table></div>`;
    }

    html += `</div>`;
    res.send(page(`Detail ${title}`, html, req.user));
});

// Edit Form
router.get('/data/:type/:id/edit', authRequired, validateModule, async (req, res) => {
    const { table, title, fields } = req.moduleConfig;
    const allFields = [...COMMON_FIELDS, ...fields];
    const pool = getPool();
    const id = req.params.id;

    const [[data]] = await pool.query(`SELECT * FROM ${table} WHERE id=?`, [id]);
    if (!data) return res.status(404).send(page('Not Found', '<div class="card">Data tidak ditemukan.</div>', req.user));

    const formHtml = `
    <div class="card">
      <h3>Edit ${title}</h3>
      <form method="POST" action="/data/${req.params.type}/${id}/update">
        <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));">
          ${allFields.map(f => {
        let val = data[f.name];
        if (val === null || val === undefined) val = '';

        // Format date for input type=date
        if (f.type === 'date' && val) {
            const d = new Date(val);
            if (!isNaN(d)) val = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
        }

        let input = '';
        if (f.type === 'textarea') {
            input = `<textarea name="${f.name}" ${f.required ? 'required' : ''}>${escapeHtml(val)}</textarea>`;
        } else if (f.type === 'select') {
            const opts = f.options.map(o => `<option value="${o}" ${String(val) === String(o) ? 'selected' : ''}>${o}</option>`).join('');
            input = `<select name="${f.name}" ${f.required ? 'required' : ''}><option value="">- Pilih -</option>${opts}</select>`;
        } else if (f.type === 'date') {
            input = `<input type="date" name="${f.name}" value="${val}" ${f.required ? 'required' : ''} />`;
        } else {
            input = `<input type="${f.type || 'text'}" name="${f.name}" value="${escapeHtml(val)}" ${f.required ? 'required' : ''} />`;
        }
        return `<div><label>${f.label} ${f.required ? '*' : ''}</label>${input}</div>`;
    }).join('')}
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan Perubahan</button>
          <a class="btn secondary" href="/data/${req.params.type}">Batal</a>
        </div>
      </form>
    </div>`;

    res.send(page(`Edit ${title}`, formHtml, req.user));
});

// Update Action
router.post('/data/:type/:id/update', authRequired, validateModule, async (req, res) => {
    const { table, fields } = req.moduleConfig;
    const allFields = [...COMMON_FIELDS, ...fields];
    const pool = getPool();
    const id = req.params.id;

    const assignments = [];
    const values = [];

    for (const f of allFields) {
        // Handle empty strings as NULL for optional fields if strict, or just empty string
        // For simplicity, we define empty as null for nullable/optional text fields if needed, 
        // but here we just update what is sent.
        if (req.body[f.name] !== undefined) {
            assignments.push(`${f.name}=?`);
            values.push(req.body[f.name] === '' ? null : req.body[f.name]);
        }
    }

    try {
        if (assignments.length > 0) {
            values.push(id);
            await pool.query(`UPDATE ${table} SET ${assignments.join(',')} WHERE id=?`, values);
        }
        res.redirect(`/data/${req.params.type}`);
    } catch (e) {
        res.status(400).send(page('Error', `<div class="card">Gagal update data: ${escapeHtml(e.message)}<br><a href="/data/${req.params.type}/${id}/edit" class="btn secondary">Kembali</a></div>`, req.user));
    }
});

// Delete Action
router.post('/data/:type/:id/delete', authRequired, validateModule, async (req, res) => {
    const { table } = req.moduleConfig;
    const pool = getPool();
    const id = req.params.id;

    try {
        await pool.query(`DELETE FROM ${table} WHERE id=?`, [id]);
        res.redirect(`/data/${req.params.type}`);
    } catch (e) {
        res.status(400).send(page('Error', `<div class="card">Gagal menghapus data: ${escapeHtml(e.message)}<br><a href="/data/${req.params.type}" class="btn secondary">Kembali</a></div>`, req.user));
    }
});

module.exports = router;
