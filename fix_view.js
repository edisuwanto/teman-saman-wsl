const fs = require('fs');
let content = fs.readFileSync('d:/teman-saman/src/routes/akademik.routes.js', 'utf8');

// Find the location right after the santri access check line
const accessCheckLine = "    if (!isOwner || rapor.status_rapor !== 'terkirim') return res.status(403).send(page('Akses Ditolak', '<div class=\"card\">Anda tidak memiliki izin untuk mengakses fitur ini</div>', user));";

const accessCheckIdx = content.indexOf(accessCheckLine);
if (accessCheckIdx === -1) {
  console.log('ERROR: Could not find access check line');
  process.exit(1);
}

// Find the next line after the access check
const afterAccessCheck = accessCheckIdx + accessCheckLine.length;

// Find the edit route handler
const editRouteStr = "router.get('/akademik/rapor/:id/edit'";
const editRouteIdx = content.indexOf(editRouteStr);
if (editRouteIdx === -1) {
  console.log('ERROR: Could not find edit route');
  // The edit route was also consumed. Let's find kelasOpts instead
}

// Find where the current broken code starts (mapel query without closing brace)
const brokenMapelQuery = "\n  const [mapel] = await pool.query('SELECT * FROM rapor_santri_mapel";
const brokenStart = content.indexOf(brokenMapelQuery, afterAccessCheck);

// Find the start of the edit route (look for "const kelasOpts" or "const formHtml")
const kelasOptsIdx = content.indexOf("  const kelasOpts =", afterAccessCheck);
const formHtmlIdx = content.indexOf("  const formHtml = `", afterAccessCheck);

// We need to insert:
// 1. Close the santri if block: }
// 2. New mapel/hafalan queries for the view route
// 3. The premium preview HTML
// 4. Close the view route handler: });
// 5. Start the edit route handler

const newViewContent = `
  }

  const [mapel] = await pool.query('SELECT * FROM rapor_santri_mapel WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);
  const [hafalan] = await pool.query('SELECT * FROM rapor_santri_hafalan WHERE id_rapor=? ORDER BY id', [rapor.id_rapor]);

  const isAdmin = ['admin', 'pengurus', 'staff_admin'].includes(user.role);
  const isSent = rapor.status_rapor === 'terkirim';
  const isSaved = rapor.status_rapor === 'tersimpan';
  const isDraft = rapor.status_rapor === 'draft';
  const statusBadge = s => { const c = s === 'terkirim' ? '#16a34a' : s === 'tersimpan' ? '#2563eb' : '#a3a3a3'; return \`<span style="background:\${c};color:#fff;padding:4px 14px;border-radius:10px;font-size:.85rem;font-weight:700;letter-spacing:.3px">\${s.charAt(0).toUpperCase() + s.slice(1)}</span>\`; };
  const gradeColor = v => { if (v == null) return ''; const n = Number(v); if (n >= 85) return 'color:#16a34a;font-weight:700'; if (n >= 75) return 'color:#2563eb;font-weight:700'; if (n >= 65) return 'color:#b88716;font-weight:700'; return 'color:#c94040;font-weight:700'; };
  const gradeBadge = h => { if (!h) return '-'; const map = { A: '#16a34a', B: '#2563eb', C: '#b88716', D: '#c94040', E: '#991b1b' }; const bg = map[h.toUpperCase()] || '#a3a3a3'; return \`<span style="background:\${bg};color:#fff;padding:2px 10px;border-radius:8px;font-size:.85rem;font-weight:700">\${escapeHtml(h)}</span>\`; };

  const html = \`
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
      \${isSent ? \`<div class="rapor-sent-banner"><div style="font-size:2rem">✅</div><div><div style="font-weight:700;color:#166534">Rapor telah dikirim ke \${escapeHtml(rapor.nama_santri)}</div><div style="color:#15803d;font-size:.9rem;margin-top:2px">Santri dapat melihat rapor ini melalui akun mereka di menu Rapor Santri.</div></div></div>\` : ''}
      \${isSaved ? \`<div class="rapor-preview-banner"><div style="font-size:2rem">📋</div><div><div style="font-weight:700;color:#1e40af">Pratinjau Rapor — Siap untuk dikirim</div><div style="color:#2563eb;font-size:.9rem;margin-top:2px">Periksa kembali data di bawah ini sebelum mengirim rapor ke santri.</div></div></div>\` : ''}
      \${isDraft ? \`<div class="rapor-preview-banner" style="background:linear-gradient(135deg,#f5f5f5,#fafafa);border-color:#d4d4d4"><div style="font-size:2rem">📝</div><div><div style="font-weight:700;color:#525252">Draft Rapor — Belum dikirim</div><div style="color:#737373;font-size:.9rem;margin-top:2px">Rapor ini masih berstatus draft. Edit dan simpan untuk melanjutkan ke pratinjau.</div></div></div>\` : ''}

      <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px">
        <div style="display:flex;align-items:center;gap:10px">\${statusBadge(rapor.status_rapor)}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          \${isAdmin ? \`<a class="btn secondary" style="padding:6px 14px;font-size:.85rem" href="/akademik/rapor/\${rapor.id_rapor}/edit">✏️ Edit</a>\` : ''}
          <button class="btn secondary" style="padding:6px 14px;font-size:.85rem" onclick="window.print()">🖨️ Cetak</button>
        </div>
      </div>

      <div class="rapor-header">
        <div class="institution">PESANTREN SAM'AN CINTA QURAN</div>
        <div class="title">\${isSent ? 'RAPOR SANTRI' : '📋 PRATINJAU RAPOR SANTRI'}</div>
        <div class="subtitle">Semester \${rapor.semester ? rapor.semester.charAt(0).toUpperCase() + rapor.semester.slice(1) : '-'} — Tahun Ajaran \${escapeHtml(rapor.tahun_ajaran || '-')}</div>
      </div>

      <div class="rapor-identity">
        <div class="id-row"><span class="id-label">Nama Santri</span><span class="id-value">\${escapeHtml(rapor.nama_santri)}</span></div>
        <div class="id-row"><span class="id-label">No Induk</span><span class="id-value">\${escapeHtml(rapor.no_induk_santri || '-')}</span></div>
        <div class="id-row"><span class="id-label">Kelas</span><span class="id-value">\${escapeHtml(rapor.kelas || '-')}</span></div>
        <div class="id-row"><span class="id-label">Semester</span><span class="id-value">\${rapor.semester ? rapor.semester.charAt(0).toUpperCase() + rapor.semester.slice(1) : '-'}</span></div>
        <div class="id-row"><span class="id-label">Tahun Ajaran</span><span class="id-value">\${escapeHtml(rapor.tahun_ajaran || '-')}</span></div>
        <div class="id-row"><span class="id-label">Status</span><span class="id-value">\${statusBadge(rapor.status_rapor)}</span></div>
      </div>

      \${mapel.length ? \`
      <div class="rapor-section-title">📚 Nilai Mata Pelajaran</div>
      <div style="overflow:auto"><table><thead><tr><th style="width:50px">No</th><th>Mata Pelajaran</th><th style="width:100px">Nilai Angka</th><th style="width:100px">Nilai Huruf</th></tr></thead><tbody>
      \${mapel.map((m, i) => \`<tr><td>\${i + 1}</td><td style="font-weight:600">\${escapeHtml(m.nama_mata_pelajaran)}</td><td style="\${gradeColor(m.nilai_angka)}">\${m.nilai_angka ?? '-'}</td><td>\${gradeBadge(m.nilai_huruf)}</td></tr>\`).join('')}
      </tbody></table></div>
      <div class="rapor-avg">Rata-rata Mata Pelajaran: <span style="font-size:1.15rem">\${rapor.rata_rata_mapel != null ? Number(rapor.rata_rata_mapel).toFixed(2) : '-'}</span></div>\` : '<p class="muted" style="text-align:center;padding:16px">Tidak ada data mata pelajaran.</p>'}

      \${hafalan.length ? \`
      <div class="rapor-section-title">📖 Nilai Hafalan Al-Quran</div>
      <div style="overflow:auto"><table><thead><tr><th>Juz</th><th>Murotal</th><th>Kelancaran</th><th>Tajwid</th><th>Adab</th><th>Rata-rata</th></tr></thead><tbody>
      \${hafalan.map(h => \`<tr><td style="font-weight:600">\${escapeHtml(h.juz)}</td><td style="\${gradeColor(h.murotal)}">\${h.murotal ?? '-'}</td><td style="\${gradeColor(h.kelancaran)}">\${h.kelancaran ?? '-'}</td><td style="\${gradeColor(h.tajwid)}">\${h.tajwid ?? '-'}</td><td style="\${gradeColor(h.adab)}">\${h.adab ?? '-'}</td><td style="font-weight:700">\${h.rata_rata != null ? Number(h.rata_rata).toFixed(2) : '-'}</td></tr>\`).join('')}
      </tbody></table></div>
      <div class="rapor-avg">Rata-rata Hafalan: <span style="font-size:1.15rem">\${rapor.rata_rata_hafalan != null ? Number(rapor.rata_rata_hafalan).toFixed(2) : '-'}</span></div>\` : '<p class="muted" style="text-align:center;padding:16px">Tidak ada data hafalan.</p>'}

      <div class="rapor-actions no-print">
        <a class="btn secondary" href="/akademik/rapor">← Kembali ke Daftar</a>
        \${isAdmin && !isSent ? \`
        <form method="POST" action="/akademik/rapor/\${rapor.id_rapor}/send" style="display:inline" onsubmit="return confirm('Kirim rapor ini ke \${escapeHtml(rapor.nama_santri)}?\\\\n\\\\nRapor yang sudah dikirim tidak dapat diubah lagi.\\\\nPastikan semua data sudah benar.')">
          <button class="btn" style="background:linear-gradient(135deg,#16a34a,#15803d);border-color:#15803d;font-size:1.05rem;padding:10px 28px;box-shadow:0 8px 20px rgba(22,163,74,.3)">📤 Kirim Rapor ke \${escapeHtml(rapor.nama_santri)}</button>
        </form>\` : ''}
      </div>
    </div>\`;

  res.send(page(isSent ? 'Detail Rapor Santri' : 'Pratinjau Rapor Santri', html, user));
});

router.get('/akademik/rapor/:id/edit', authRequired, requireRoles('admin', 'pengurus', 'staff_admin'), async (req, res) => {
  const pool = getPool();
  const [[rapor]] = await pool.query('SELECT * FROM rapor_santri WHERE id_rapor=?', [req.params.id]);
  if (!rapor) return res.redirect('/akademik/rapor');
`;

// Now replace the broken section: from after the access check line to before the "const kelasOpts" line
// The broken part is: missing closing brace + mapel/hafalan queries running into edit route code 

// Find "const [mapel]" right after the access check (the broken direct follow-on)
const brokenQueryStr = "\n  const [mapel] = await pool.query('SELECT * FROM rapor_santri_mapel";
const brokenQueryIdx = content.indexOf(brokenQueryStr, afterAccessCheck);

// Find "const kelasOpts" which is used by the edit form
const kelasStart = content.indexOf("\n  const kelasOpts =", afterAccessCheck);

if (brokenQueryIdx === -1 || kelasStart === -1) {
  console.log('brokenQueryIdx:', brokenQueryIdx, 'kelasStart:', kelasStart);
  console.log('ERROR: Could not find broken query or kelasOpts'); 
  process.exit(1);
}

// Replace from after access check line to before kelasOpts
const before = content.substring(0, afterAccessCheck);
const after = content.substring(kelasStart);

content = before + newViewContent + after;

fs.writeFileSync('d:/teman-saman/src/routes/akademik.routes.js', content, 'utf8');
console.log('SUCCESS: View route fixed with premium preview');

// Verify line count
const lines = content.split('\n').length;
console.log('Total lines:', lines);
