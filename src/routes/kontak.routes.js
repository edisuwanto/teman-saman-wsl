const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { page, escapeHtml } = require('../ui/ui');
const { authRequired, requireRoles } = require('../middlewares/auth');

// Public View
router.get('/kontak-info', async (req, res) => {
  const pool = getPool();
  const [[data]] = await pool.query(`SELECT * FROM kontak LIMIT 1`);

  // Check admin for edit button
  const isAdmin = req.user && ['admin', 'pengurus'].includes(req.user.role);

  const contacts = [
    { icon: '🏛️', dept: 'Kebijakan Pesantren', name: 'Ustadz Ridwan', color: '#2c3e50', gradient: 'linear-gradient(135deg, #2c3e50, #3498db)' },
    { icon: '👥', dept: 'Sumber Daya Manusia', name: 'Ustadz Dani', color: '#8e44ad', gradient: 'linear-gradient(135deg, #8e44ad, #9b59b6)' },
    { icon: '📚', dept: 'Kurikulum', name: 'Ustadz Zuhud', color: '#27ae60', gradient: 'linear-gradient(135deg, #27ae60, #2ecc71)' },
    { icon: '💰', dept: 'Administrasi & Keuangan', name: 'Ustadz Sandi', color: '#e67e22', gradient: 'linear-gradient(135deg, #e67e22, #f39c12)' },
    { icon: '💻', dept: 'Bisnis & IT', name: 'Ustadz Edi', color: '#e74c3c', gradient: 'linear-gradient(135deg, #e74c3c, #c0392b)' },
  ];

  const cardsHtml = contacts.map(c => `
      <div class="kontak-card">
        <div class="kontak-card-top" style="background:${c.gradient}">
          <span class="kontak-card-icon">${c.icon}</span>
        </div>
        <div class="kontak-card-body">
          <h4 class="kontak-card-dept">${c.dept}</h4>
          <p class="kontak-card-name">${c.name}</p>
        </div>
      </div>
    `).join('');

  const contentHtml = `
    <style>
      .kontak-hero {
        text-align: center; padding: 32px 20px 24px;
        background: linear-gradient(135deg, var(--brand, #1a7a5a) 0%, #2ecc71 100%);
        border-radius: 12px; color: #fff; margin-bottom: 24px;
      }
      .kontak-hero h2 { margin: 0 0 8px; font-size: 1.6rem; }
      .kontak-hero p { margin: 0; opacity: 0.9; font-size: 0.95rem; max-width: 600px; margin: 0 auto; }

      .kontak-grid {
        display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 24px;
      }
      @media (max-width: 768px) { .kontak-grid { grid-template-columns: repeat(2, 1fr); } }
      @media (max-width: 480px) { .kontak-grid { grid-template-columns: 1fr; } }

      .kontak-card {
        border-radius: 12px; overflow: hidden;
        box-shadow: 0 2px 12px rgba(0,0,0,0.08);
        transition: transform 0.2s, box-shadow 0.2s;
        background: var(--card-bg, #fff);
        border: 1px solid var(--line, #e5e5e5);
      }
      .kontak-card:hover {
        transform: translateY(-4px);
        box-shadow: 0 8px 24px rgba(0,0,0,0.12);
      }
      .kontak-card-top {
        height: 80px; display: flex; align-items: center; justify-content: center;
      }
      .kontak-card-icon { font-size: 2.2rem; filter: brightness(1.2); }
      .kontak-card-body { padding: 16px; text-align: center; }
      .kontak-card-dept {
        margin: 0 0 6px; font-size: 0.95rem; font-weight: 700;
        color: var(--text, #222);
      }
      .kontak-card-name {
        margin: 0; font-size: 0.9rem; color: var(--muted, #777);
        font-weight: 500;
      }

      .kontak-info-section {
        display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px;
      }
      @media (max-width: 600px) { .kontak-info-section { grid-template-columns: 1fr; } }
      .kontak-info-item {
        padding: 16px; border-radius: 8px;
        background: var(--bg2, #f8f9fa);
        border: 1px solid var(--line, #e5e5e5);
      }
      .kontak-info-item strong { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 0.85rem; color: var(--muted, #777); text-transform: uppercase; letter-spacing: 0.5px; }
      .kontak-info-item p { margin: 0; font-size: 0.95rem; }
    </style>

    <div class="kontak-hero">
      <h2>📞 Hubungi Kami</h2>
      <p>Pesantren Sam'an Cinta Quran siap melayani Anda. Silakan hubungi pengurus sesuai bidang masing-masing.</p>
    </div>

    <h3 style="margin:0 0 16px;text-align:center">Kontak Pengurus</h3>
    <div class="kontak-grid">
      ${cardsHtml}
    </div>`;

  res.send(page('Kontak', contentHtml, req.user));
});

// Admin Edit
router.get('/kontak-info/edit', authRequired, requireRoles('admin', 'pengurus'), async (req, res) => {
  const pool = getPool();
  const [[data]] = await pool.query(`SELECT * FROM kontak LIMIT 1`);

  // Default values
  const alamat = data ? data.alamat : '';
  const email = data ? data.email : '';
  const no_hp = data ? data.no_hp : '';
  const maps_url = data ? data.maps_url : '';

  const formHtml = `
    <div class="card">
      <h3>Edit Kontak Informasi</h3>
      <form method="POST" action="/kontak-info/update">
        <div class="grid" style="grid-template-columns:1fr">
          <div><label>Alamat</label><textarea name="alamat" required>${escapeHtml(alamat)}</textarea></div>
          <div><label>Email</label><input type="email" name="email" value="${escapeHtml(email)}" required/></div>
          <div><label>No. HP</label><input name="no_hp" value="${escapeHtml(no_hp)}" required/></div>
          <div><label>Google Maps URL</label><input name="maps_url" value="${escapeHtml(maps_url)}"/></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px">
          <button class="btn" type="submit">Simpan Perubahan</button>
          <a class="btn secondary" href="/kontak-info">Batal</a>
        </div>
      </form>
    </div>`;

  res.send(page('Edit Kontak', formHtml, req.user));
});

router.post('/kontak-info/update', authRequired, requireRoles('admin', 'pengurus'), async (req, res) => {
  const { alamat, email, no_hp, maps_url } = req.body;
  const pool = getPool();

  // Check if exists
  const [[exists]] = await pool.query(`SELECT id FROM kontak LIMIT 1`);
  if (exists) {
    await pool.query(`UPDATE kontak SET alamat=?, email=?, no_hp=?, maps_url=? WHERE id=?`, [alamat, email, no_hp, maps_url, exists.id]);
  } else {
    await pool.query(`INSERT INTO kontak (alamat, email, no_hp, maps_url) VALUES (?,?,?,?)`, [alamat, email, no_hp, maps_url]);
  }

  res.redirect('/kontak-info');
});

module.exports = router;
