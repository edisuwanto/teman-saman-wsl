const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { page, escapeHtml, fmtDateOnly } = require('../ui/ui');
const { authRequired, requireRoles } = require('../middlewares/auth');
const upload = require('../upload/multer');
const path = require('path');
const fs = require('fs');

const MANAGE_ROLES = ['admin', 'pengurus', 'staff_admin', 'staff_hr'];

// Manage page — dedicated view for authorized roles
router.get('/izin-penelitian/manage', authRequired, requireRoles(...MANAGE_ROLES), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query(`SELECT * FROM izin_penelitian ORDER BY created_at DESC`);

  const bodyHtml = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">Kelola Izin Penelitian</h3>
        <span class="muted">${rows.length} pengajuan</span>
      </div>
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Nama</th>
              <th>Lembaga</th>
              <th>Judul Penelitian</th>
              <th>Bidang</th>
              <th>Kepentingan</th>
              <th>Subjek</th>
              <th>Tujuan</th>
              <th>Kontak</th>
              <th>Berkas</th>
              <th style="width:80px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length > 0 ? rows.map(r => `
            <tr>
              <td style="white-space:nowrap">${fmtDateOnly(r.tanggal_pengajuan || r.created_at)}</td>
              <td>${escapeHtml(r.nama_lengkap || '-')}</td>
              <td>${escapeHtml(r.lembaga || '-')}</td>
              <td>${escapeHtml(r.judul_penelitian || '-')}</td>
              <td>${escapeHtml(r.bidang_kajian || '-')}</td>
              <td>${escapeHtml(r.kepentingan_penelitian || '-')}</td>
              <td>${escapeHtml(r.subjek_penelitian || '-')}</td>
              <td style="max-width:200px">${escapeHtml(r.tujuan_penelitian || '-')}</td>
              <td style="font-size:0.85rem">${escapeHtml(r.no_kontak_peneliti || '-')}<br>${escapeHtml(r.email_resmi_lembaga || '')}</td>
              <td style="white-space:nowrap;font-size:0.85rem">
                ${r.file_surat_permohonan ? `<a href="/uploads/${escapeHtml(r.file_surat_permohonan)}" target="_blank">📄 Surat</a><br>` : ''}
                ${r.file_berkas_lain ? `<a href="/uploads/${escapeHtml(r.file_berkas_lain)}" target="_blank">📄 Lainnya</a>` : ''}
                ${!r.file_surat_permohonan && !r.file_berkas_lain ? '-' : ''}
              </td>
              <td style="white-space:nowrap">
                <form method="POST" action="/izin-penelitian/${r.id}/delete" style="display:inline" onsubmit="return confirm('Hapus pengajuan ini?')">
                  <button class="btn secondary" style="color:var(--danger);border-color:var(--danger);padding:4px 8px;font-size:0.8rem" type="submit">Hapus</button>
                </form>
              </td>
            </tr>
            `).join('') : '<tr><td colspan="11" class="muted">Belum ada pengajuan izin penelitian.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  res.send(page('Kelola Izin Penelitian', bodyHtml, req.user));
});

router.get('/izin-penelitian', async (req, res) => {
  // Check if admin to show list
  let isAdmin = false;
  let listHtml = '';

  if (req.user && ['admin', 'pengurus', 'staff_admin', 'staff_hr'].includes(req.user.role)) {
    isAdmin = true;
    const pool = getPool();
    const [rows] = await pool.query(`SELECT * FROM izin_penelitian ORDER BY created_at DESC LIMIT 50`);

    const rowsHtml = rows.map(r => `
          <div class="card" style="margin-bottom:12px">
            <h4 style="margin:0">${escapeHtml(r.judul_penelitian)}</h4>
            <small class="muted">Oleh: ${escapeHtml(r.nama_lengkap)} (${escapeHtml(r.lembaga)}) - ${fmtDateOnly(r.tanggal_pengajuan)}</small>
            <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
              ${r.file_surat_permohonan ? `<a href="/uploads/${escapeHtml(r.file_surat_permohonan)}" target="_blank" class="chip">Surat Permohonan</a>` : ''}
              ${r.file_berkas_lain ? `<a href="/uploads/${escapeHtml(r.file_berkas_lain)}" target="_blank" class="chip">Berkas Lain</a>` : ''}
            </div>
            <p style="margin:8px 0;font-size:0.9rem">${escapeHtml(r.tujuan_penelitian)}</p>
            <form method="POST" action="/izin-penelitian/${r.id}/delete" onsubmit="return confirm('Hapus pengajuan ini?')">
               <button class="btn secondary" style="padding:4px 8px;font-size:0.8rem;color:var(--danger)" type="submit">Hapus</button>
            </form>
          </div>
        `).join('') || '<p class="muted">Belum ada pengajuan izin penelitian.</p>';

    listHtml = `
        <div style="margin-top:40px">
          <div class="hr"></div>
          <h3>Daftar Pengajuan (Admin View)</h3>
          ${rowsHtml}
        </div>`;
  }

  const formHtml = `
    <div class="card">
      <h3 style="margin-top:0">Formulir Izin Penelitian</h3>
      <p class="muted">Silakan lengkapi formulir di bawah ini untuk mengajukan izin penelitian di Pesantren Sam'an.</p>
      
      <form method="POST" action="/izin-penelitian/submit" enctype="multipart/form-data">
        <h4 style="border-bottom:1px solid var(--line);padding-bottom:6px;margin-bottom:12px">Identitas Peneliti</h4>
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Nama Lengkap</label><input name="nama_lengkap" required/></div>
          <div><label>Lembaga / Instansi</label><input name="lembaga" required/></div>
          <div><label>Status / Jabatan</label><input name="status_jabatan" required/></div>
          <div><label>No. Kontak (HP/WA)</label><input name="no_kontak_peneliti" required/></div>
          <div><label>Email Resmi</label><input type="email" name="email_resmi_lembaga" required/></div>
          <div><label>Alamat Lembaga</label><input name="alamat_lembaga"/></div>
        </div>

        <h4 style="border-bottom:1px solid var(--line);padding-bottom:6px;margin:24px 0 12px">Detail Penelitian</h4>
        <div class="grid" style="grid-template-columns:1fr">
          <div><label>Judul Penelitian</label><input name="judul_penelitian" required/></div>
          <div><label>Bidang Kajian</label>
            <select name="bidang_kajian">
              <option value="Pendidikan">Pendidikan</option>
              <option value="Psikologi">Psikologi</option>
              <option value="Sosial">Sosial</option>
              <option value="Teknologi">Teknologi</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div><label>Tujuan Penelitian</label><textarea name="tujuan_penelitian" required rows="3"></textarea></div>
          <div><label>Subjek Penelitian</label><input name="subjek_penelitian" placeholder="Misal: Santri kelas 1, Guru, dll"/></div>
          <div><label>Kepentingan</label>
             <select name="kepentingan_penelitian">
              <option value="Tugas akhir">Tugas Akhir / Skripsi / Tesis</option>
              <option value="Tugas kuliah">Tugas Kuliah</option>
              <option value="Perlombaan">Perlombaan</option>
              <option value="Survei">Survei</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
        </div>

        <h4 style="border-bottom:1px solid var(--line);padding-bottom:6px;margin:24px 0 12px">Berkas Lampiran</h4>
        <div class="grid" style="grid-template-columns:1fr 1fr">
          <div><label>Surat Permohonan Resmi (PDF)</label><input type="file" name="surat_permohonan" accept="application/pdf,image/*" required/></div>
          <div><label>Berkas Pendukung Lainnya (Opsional)</label><input type="file" name="berkas_lain"/></div>
        </div>

        <h4 style="border-bottom:1px solid var(--line);padding-bottom:6px;margin:24px 0 12px">Pernyataan</h4>
        <div style="display:flex;flex-direction:column;gap:8px">
          <div><input type="checkbox" name="persetujuan_rahasia" required id="p1"/> <label style="display:inline;font-weight:400" for="p1">Bersedia menjaga kerahasiaan data privasi pesantren.</label></div>
          <div><input type="checkbox" name="persetujuan_sop" required id="p2"/> <label style="display:inline;font-weight:400" for="p2">Bersedia mematuhi SOP dan aturan yang berlaku di Pesantren.</label></div>
          <div><input type="checkbox" name="persetujuan_salinan" required id="p3"/> <label style="display:inline;font-weight:400" for="p3">Bersedia memberikan salinan hasil penelitian kepada Pesantren.</label></div>
        </div>

        <div style="margin-top:24px">
          <button class="btn" type="submit">Ajukan Permohonan</button>
        </div>
      </form>
    </div>
    ${listHtml}
    `;

  res.send(page('Izin Penelitian', formHtml, req.user));
});

router.post('/izin-penelitian/submit', upload.fields([{ name: 'surat_permohonan', maxCount: 1 }, { name: 'berkas_lain', maxCount: 1 }]), async (req, res) => {
  const body = req.body;
  const pool = getPool();

  const fileSurat = req.files['surat_permohonan'] ? req.files['surat_permohonan'][0].filename : null;
  const fileLain = req.files['berkas_lain'] ? req.files['berkas_lain'][0].filename : null;

  try {
    await pool.query(
      `INSERT INTO izin_penelitian (
                nama_lengkap, lembaga, alamat_lembaga, no_kontak_peneliti, email_resmi_lembaga, status_jabatan,
                judul_penelitian, tujuan_penelitian, bidang_kajian, subjek_penelitian, kepentingan_penelitian,
                persetujuan_rahasia, persetujuan_sop, persetujuan_salinan, file_surat_permohonan, file_berkas_lain, tanggal_pengajuan
             ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, CURDATE())`,
      [
        body.nama_lengkap, body.lembaga, body.alamat_lembaga, body.no_kontak_peneliti, body.email_resmi_lembaga, body.status_jabatan,
        body.judul_penelitian, body.tujuan_penelitian, body.bidang_kajian, body.subjek_penelitian, body.kepentingan_penelitian,
        body.persetujuan_rahasia ? 1 : 0, body.persetujuan_sop ? 1 : 0, body.persetujuan_salinan ? 1 : 0,
        fileSurat, fileLain
      ]
    );
    res.send(page('Pendaftaran Berhasil', `
          <div class="card" style="text-align:center;padding:40px 20px">
            <h2 style="color:var(--brand)">Pengajuan Berhasil</h2>
            <p>Terima kasih, permohonan izin penelitian Anda telah kami terima.</p>
            <p>Admin kami akan segera menghubungi Anda melalui Kontak yang tertera untuk konfirmasi selanjutnya.</p>
            <a class="btn" href="/">Kembali ke Beranda</a>
          </div>
        `, req.user));
  } catch (e) {
    res.status(400).send(page('Error', `<div class="card">Gagal mengajukan: ${escapeHtml(e.message)}<br><a href="/izin-penelitian" class="btn secondary">Kembali</a></div>`, req.user));
  }
});

router.post('/izin-penelitian/:id/delete', authRequired, requireRoles('admin', 'pengurus', 'staff_admin', 'staff_hr'), async (req, res) => {
  const pool = getPool();
  const [[row]] = await pool.query(`SELECT file_surat_permohonan, file_berkas_lain FROM izin_penelitian WHERE id=?`, [req.params.id]);

  if (row) {
    if (row.file_surat_permohonan) { try { fs.unlinkSync(path.join(__dirname, '../../uploads', row.file_surat_permohonan)); } catch (e) { } }
    if (row.file_berkas_lain) { try { fs.unlinkSync(path.join(__dirname, '../../uploads', row.file_berkas_lain)); } catch (e) { } }
  }

  await pool.query(`DELETE FROM izin_penelitian WHERE id=?`, [req.params.id]);
  res.redirect('/izin-penelitian/manage');
});

module.exports = router;
