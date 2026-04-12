// Helpers defined below for self-containment as per requirements

/* ================== HELPERS ================== */
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function pad2(n) { return String(n).padStart(2, '0'); }

function fmtDateOnly(d) {
  if (!d) return '-';
  const dt = (typeof d === 'string') ? new Date(d) : d;
  if (dt instanceof Date && !isNaN(dt)) {
    return `${pad2(dt.getDate())}-${pad2(dt.getMonth() + 1)}-${dt.getFullYear()}`;
  }
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return String(d);
}

function fmtTime24Dot(t) {
  if (!t) return '-';
  const s = String(t);
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return s.replace(':', '.');
  let hh = Math.min(24, Math.max(0, parseInt(m[1], 10)));
  let mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  if (hh === 24) mm = 0;
  return `${pad2(hh)}.${pad2(mm)}`;
}

function monthOptions(selected) {
  return MONTHS
    .map(function (b) {
      return '<option ' + (selected === b ? 'selected' : '') + ' value="' + b + '">' + b + '</option>';
    })
    .join('');
}

/* ================== UI COMPONENTS ================== */

const head = `
<meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>SISTEM MANAJEMEN SAM'AN</title>

<!-- Arabic & Latin fonts -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&family=Amiri:wght@400;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">

<style>
/* ======= THEME TOKENS (Arabic, soft-green) ======= */
:root{
  /* palette – green minty */
  --brand:#1f9e69;         /* primary emerald */
  --brand-600:#188a5a;
  --brand-700:#127a50;
  --brand-soft:#dff6ec;    /* very light green wash */
  --bg:#f6fbf8;            /* page background */
  --bg-elev:#ffffff;       /* card background */
  --line:#e6f1ea;          /* subtle borders */
  --text:#102318;          /* main text */
  --muted:#5b6f63;         /* secondary text */

  --success:#1f9e69; --warning:#b88716; --danger:#c94040;
  --radius:16px; --radius-sm:12px; --radius-lg:22px; --shadow:0 10px 24px rgba(7, 48, 28, .08);
}

.light{ /* keep for toggle parity (same look since base is light) */ }

@media (prefers-reduced-motion:no-preference){
  :root{ --motion:200ms; }
}

/* ======= Base reset & typography ======= */
*{box-sizing:border-box}
html,body{height:100%}
body{
  margin:0;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
  color:var(--text);
  background:
    radial-gradient(1200px 600px at 120% -10%, #eaf8f1 0%, transparent 55%),
    radial-gradient(1000px 500px at -15% -10%, #e9f7f0 0%, transparent 50%),
    var(--bg);
}

.arabic{ font-family: "Cairo", Inter, ui-sans-serif; }      /* helper class if you need Arabic UI blocks */
.qalam{ font-family: "Amiri","Cairo", serif; }              /* for headings/callouts (Arabic look) */

a{ color:var(--brand-700); text-decoration:none }
a:hover{ text-decoration:underline }

.container{ max-width:1120px; margin:24px auto; padding:0 16px }

h1,h2,h3{ font-family: "Cairo", Inter, ui-sans-serif; letter-spacing:.2px; margin:0 0 8px 0 }
h1{ font-weight:700; font-size:clamp(1.35rem,2vw,1.6rem) }
h2{ font-weight:700; font-size:1.2rem }
h3{ font-weight:600; font-size:1.05rem }
p{ line-height:1.6 }

.muted{ color:var(--muted) }

/* subtle geometric arabesque wash on top of cards & header */
:root{
  --ornament: url("data:image/svg+xml;utf8,\\
  <svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'>\\
    <g fill='none' stroke='%23bfe7d3' stroke-opacity='.35'>\\
      <path d='M0 60h120M60 0v120'/>\\
      <circle cx='60' cy='60' r='18'/>\\
      <path d='M30 60l30-30 30 30-30 30z'/>\\
    </g></svg>");
}

/* ======= Brand & Header ======= */
.brand{
  display:flex; align-items:center; justify-content:center; gap:12px; padding:18px 0 6px;
}
.brand img{
  width:64px; height:64px; object-fit:contain; border-radius:14px;
  box-shadow:0 8px 18px rgba(31,158,105,.18);
  border:1px solid var(--line); background:#fff;
}
.brand .title{
  font-family:"Cairo"; font-weight:800; letter-spacing:.4px;
  background: linear-gradient(90deg, var(--brand-700), #0d5d3e);
  -webkit-background-clip:text; background-clip:text; color:transparent;
}

/* sticky header with ornamental top border */
header{
  display:flex; gap:16px; align-items:center; justify-content:space-between;
  padding:12px 20px;
  background:linear-gradient(0deg, rgba(255,255,255,.92), rgba(255,255,255,.92)), var(--bg);
  border-top:4px solid var(--brand);
  border-image:linear-gradient(90deg, var(--brand) 0%, #60c395 70%, var(--brand) 100%) 1;
  position:sticky; top:0; z-index:40;
  backdrop-filter:saturate(1.2) blur(6px);
}

/* Navigation */
nav{ display:flex; align-items:center; gap:12px; flex-wrap:wrap }
nav > a{ padding:8px 12px; border-radius:var(--radius-sm); border:1px solid transparent }
nav > a:hover{ background:var(--brand-soft); border-color:var(--line); text-decoration:none }

/* Dropdown menu */
.menu{ position:relative; display:inline-block }
.menu-btn{
  border:1px solid var(--line); padding:8px 12px; border-radius:var(--radius-sm);
  background:#fff; color:var(--text); cursor:pointer; font-weight:600;
}
.menu-btn:hover{ background:var(--brand-soft) }
.menu-list{
  display:none; position:absolute; min-width:240px; right:0;
  background:var(--bg-elev); border:1px solid var(--line);
  border-radius:var(--radius); padding:8px; margin-top:8px; z-index:50;
  box-shadow:var(--shadow);
  background-image:var(--ornament); background-size:120px 120px; background-repeat:repeat; background-position:center;
  mask-image: linear-gradient(#000, #000); -webkit-mask-image:linear-gradient(#000,#000);
}
.menu.open .menu-list{ display:block }
.menu-list a{ display:block; padding:9px 10px; border-radius:12px; font-weight:600; color:var(--text) }
.menu-list a:hover, .menu-list a:focus{ background:var(--brand-soft); outline:none }

/* Footer */
footer{
  margin-top:48px; padding:20px; background:var(--bg-elev); border-top:1px solid var(--line);
  background-image: radial-gradient(600px 180px at 50% -20%, #e9f7f0 0%, transparent 60%);
}
footer .links a{ margin-right:10px; }

/* ======= Cards ======= */
.card{
  background:var(--bg-elev);
  border:1px solid var(--line);
  border-radius:var(--radius);
  padding:18px;
  box-shadow:var(--shadow);
  position:relative;
}
.card::after{
  content:""; position:absolute; inset:0; pointer-events:none; border-radius:inherit;
  background-image:var(--ornament); background-size:120px 120px; opacity:.06;
}

/* ======= Buttons ======= */
.btn{
  display:inline-block; padding:10px 14px; border-radius:12px;
  background:var(--brand); color:white; border:1px solid var(--brand-600); cursor:pointer;
  font-weight:700; letter-spacing:.2px; transition:transform var(--motion), box-shadow var(--motion), background var(--motion);
  box-shadow:0 8px 18px rgba(31,158,105,.22);
}
.btn:hover{ transform:translateY(-1px); background:var(--brand-600) }
.btn:active{ transform:translateY(0) }
.btn.secondary{
  background:#fff; color:var(--brand-700); border:1px solid var(--line);
  box-shadow:none;
}
.btn.secondary:hover{ background:var(--brand-soft) }

/* ======= Forms ======= */
label{ font-size:.9rem; color:var(--muted); display:block; margin:0 0 6px 2px; font-weight:600 }
input, select, textarea{
  width:100%; padding:10px 12px; border-radius:12px; border:1px solid var(--line);
  background:#fff; color:var(--text); outline:none; transition:border-color var(--motion), box-shadow var(--motion);
}
input::placeholder, textarea::placeholder{ color: #8aa095 }
input:focus, select:focus, textarea:focus{
  border-color:var(--brand-600);
  box-shadow:0 0 0 3px rgba(31,158,105,.12);
}
.grid{ display:grid; gap:16px; grid-template-columns: repeat(auto-fit,minmax(220px,1fr)) }

/* accessible helper */
.sr-only{ position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden }

/* ======= Tables ======= */
table{ width:100%; border-collapse:separate; border-spacing:0; background:#fff; border:1px solid var(--line); border-radius:14px; overflow:hidden }
th, td{ padding:12px 10px; text-align:left; border-bottom:1px solid var(--line) }
thead th{
  background:linear-gradient(0deg,#f1fbf6,#f9fdfb); color:#0d5d3e; font-weight:800; letter-spacing:.3px;
  position:sticky; top:0; z-index:1;
}
tbody tr:hover{ background:#f7fbf9 }
tbody tr:last-child td{ border-bottom:none }

/* ======= Links inside cards ======= */
.card a:not(.btn){
  color:var(--brand-700); font-weight:600; border-bottom:1px dashed rgba(31,158,105,.35);
}
.card a:not(.btn):hover{ border-bottom-color:transparent; background:var(--brand-soft) }

/* ======= Dashboard pills ======= */
.chip{
  display:inline-block; padding:6px 10px; border-radius:999px; border:1px solid var(--line);
  background:#fff; color:var(--text); font-weight:600;
}

/* ======= Theme Toggle (ID & structure kept for compatibility) ======= */
#themeToggle{
  background:#fff; color:var(--text); border:1px solid var(--line);
  display:inline-flex; align-items:center; gap:8px;
}
#themeToggle .label{ font-weight:700 }

/* we keep .light class semantics for future extension, now it just slightly lifts whites */
.light body{ background:var(--bg) }

/* ======= Fancy corner ornaments for important cards ======= */
.card[data-ornament="corner"]::before,
.card[data-ornament="corner"]::after{
  content:""; position:absolute; width:26px; height:26px; border:2px solid #bfe7d3; opacity:.7
}
.card[data-ornament="corner"]::before{ top:10px; left:10px; border-right:none; border-bottom:none; border-radius:10px 0 0 0 }
.card[data-ornament="corner"]::after{ bottom:10px; right:10px; border-left:none; border-top:none; border-radius:0 0 10px 0 }

/* ======= Focus ring for keyboard users ======= */
:focus-visible{
  outline:3px solid rgba(31,158,105,.35);
  outline-offset:2px;
  border-radius:10px;
}

/* ======= Utility: subtle divider ======= */
.hr{
  height:1px; margin:10px 0; background:linear-gradient(90deg, transparent, var(--line), transparent);
}
</style>

<script>
/* Aksesibel: simpan & terapkan preferensi tema (kompatibel dengan implementasi saat ini) */
(function(){
  const KEY='saman-theme';
  function applyTheme(state){
    const root=document.documentElement;
    const isLight = state==='light';
    root.classList.toggle('light', isLight);
    const btn=document.getElementById('themeToggle');
    const status=document.getElementById('themeStatus');
    if(btn){
      const darkActive = !isLight; // kami pertahankan semantik lama
      btn.setAttribute('aria-pressed', String(darkActive));
      btn.title = darkActive ? 'Mode gelap aktif' : 'Mode gelap nonaktif';
      const label = btn.querySelector('.label');
      if(label) label.textContent = darkActive ? 'Mode Gelap: ON' : 'Mode Gelap: OFF';
      if(status){ status.textContent = darkActive ? 'Mode gelap aktif' : 'Mode gelap nonaktif'; }
    }
  }
  function current(){ return localStorage.getItem(KEY) || 'light'; } // default light (sesuai tema baru)
  function toggle(){ const next=(current()==='light')?'dark':'light'; localStorage.setItem(KEY,next); applyTheme(next); }
  window.addEventListener('DOMContentLoaded', ()=>{
    applyTheme(current());
    // Dropdown a11y (tetap sama class .menu)
    document.querySelectorAll('.menu').forEach((menu, idx)=>{
      const btn = menu.querySelector('.menu-btn');
      const list = menu.querySelector('.menu-list');
      const listId = 'menu-list-' + idx;
      if(!btn || !list) return;
      list.id = listId; btn.setAttribute('aria-haspopup','true'); btn.setAttribute('aria-controls', listId); btn.setAttribute('aria-expanded','false');
      const toggleMenu = (open)=>{ menu.classList.toggle('open',open); btn.setAttribute('aria-expanded',open?'true':'false'); if(open){ const a=list.querySelector('a'); if(a) a.focus(); } };
      btn.addEventListener('click', e=>{ e.preventDefault(); toggleMenu(!menu.classList.contains('open')); });
      btn.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggleMenu(!menu.classList.contains('open')); } if(e.key==='Escape'){ toggleMenu(false); btn.focus(); } });
      document.addEventListener('click', e=>{ if(!menu.contains(e.target)) toggleMenu(false); });
      list.addEventListener('keydown', e=>{ if(e.key==='Escape'){ e.preventDefault(); toggleMenu(false); btn.focus(); } });
    });
    const t=document.getElementById('themeToggle');
    if(t){ t.addEventListener('click', e=>{ e.preventDefault(); toggle(); }); t.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggle(); } }); }
  });
})();
</script>
`;

const brand = `
<div class="brand" role="banner" aria-label="Sam'an Management">
  <img src="/assets/logosaman.png" alt="Logo Sam'an">
  <div class="title">TEMAN SAM'AN</div>
</div>
`;

function nav(user = null) {
  const role = user?.role || null;
  const canData = role && ['admin', 'pengurus', 'staff_admin', 'staff_hr'].includes(role);
  const notSantri = !role || role !== 'santri';
  const showKeuangan = notSantri && role !== 'karyawan_asatidz';
  return `
${brand}
<header>
  <nav style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
    <a href="/">Beranda</a>
    
    <div class="menu">
      <button class="menu-btn">Tentang ▾</button>
      <div class="menu-list">
        <a href="/tentang/sejarah">Sejarah</a>
        <a href="/tentang/visi-misi">Visi Misi</a>
        <a href="/tentang/struktur-organisasi">Struktur Organisasi</a>
      </div>
    </div>

    <div class="menu">
      <button class="menu-btn">Akademik ▾</button>
      <div class="menu-list">
        <a href="/akademik/jadwal">Jadwal Pelajaran</a>
        <a href="/akademik/progress">Progres Santri</a>
        <a href="/akademik/rapor">Rapor Santri</a>

      </div>
    </div>

    ${canData ? `
    <div class="menu">
      <button class="menu-btn">Data ▾</button>
      <div class="menu-list">
        <a href="/data/pengurus">Pengurus</a>
        <a href="/data/karyawan-asatidz">Karyawan & Asatidz</a>
        <a href="/data/santri">Santri</a>
        <a href="/data/alumni">Alumni</a>
        <a href="/data/keluarga-saman">Keluarga Sam'an</a>
        <a href="/data/donatur">Donatur</a>
      </div>
    </div>` : ''}

    ${showKeuangan ? `
    <div class="menu">
      <button class="menu-btn">Keuangan ▾</button>
      <div class="menu-list">
        <a href="/keuangan/smart">Smart</a>
        <a href="/keuangan/coffee-shop">Coffee Shop</a>
        <a href="/keuangan/pesantren">Pesantren</a>
      </div>
    </div>` : ''}

    ${notSantri ? `
    <div class="menu">
      <button class="menu-btn">Stok Gudang ▾</button>
      <div class="menu-list">
        <a href="/gudang/ikhwan">Pondok Ikhwan</a>
        <a href="/gudang/akhwat">Pondok Akhwat</a>
      </div>
    </div>

    <a href="/inventaris">Inventaris Aset</a>` : ''}
    <a href="/kritik-saran">Kritik & Saran</a>
    <a href="/kontak-info">Kontak</a>

    <span class="muted" aria-hidden="true" style="margin-left:auto"></span>

    ${user ? `<span class="muted">Hi, ${escapeHtml(user.name)}</span> <a href="/dashboard">Dashboard</a> <a href="/logout">Logout</a>` : `<a href="/login">Masuk</a>`}

    <button id="themeToggle" class="btn secondary" aria-pressed="false" aria-label="Toggle mode gelap" title="Mode gelap">🌓 <span class="label">Mode Gelap: OFF</span></button>
    <span id="themeStatus" class="sr-only" role="status" aria-live="polite"></span>
  </nav>
</header>
`;
}

function footer() {
  const year = new Date().getFullYear();
  return `
  <footer>
    <style>
      .ft-wrap{display:grid;gap:16px}
      @media(min-width:800px){
        .ft-wrap{grid-template-columns: 1.2fr .8fr}
      }
      .ft-card{
        background:var(--bg-elev);
        border:1px solid var(--line);
        border-radius:var(--radius);
        padding:14px;
        box-shadow:var(--shadow);
      }
      .ft-title{margin:.2rem 0 .6rem;font-weight:800}
      .ft-item{display:flex;align-items:center;gap:10px;margin:8px 0}
      .ft-item img{
        width:22px;height:22px;object-fit:cover;border-radius:6px;
        border:1px solid var(--line);background:#fff;
      }
      .ft-mute{color:var(--muted)}
      .ft-address p{margin:.2rem 0}
      .ft-copy{
        margin-top:14px;padding-top:12px;border-top:1px solid var(--line);
        font-size:.95rem;color:var(--muted)
      }
    </style>

    <div class="container">
      <div class="ft-wrap">

        <!-- Alamat & Kontak -->
        <div class="ft-card">
          <h3 class="ft-title">Kontak Pesantren Sam'an Cinta Quran</h3>
          <div class="ft-address">
            <p><strong>Pondok Putera</strong></p>
            <p>Jl. Pasir Honje No. 130, Sekegawir, Cimenyan, Kab. Bandung</p>
            <div class="hr"></div>
            <p><strong>Pondok Puteri</strong></p>
            <p>Setiabudi Regency, Jl. Pirus, Cigugur Girang, Parongpong, Kab. Bandung Barat</p>
          </div>
          <div class="hr"></div>
          <p>Email: <a href="mailto:office@temansaman.com">office@temansaman.com</a></p>
        </div>

        <!-- Website & Sosial (vertikal berurutan) -->
        <div class="ft-card">
          <h3 class="ft-title">Website & Media Sosial</h3>

          <div class="ft-item">
            <img src="/assets/website.png" alt="Website"/>
            <a href="https://samanquran.or.id" target="_blank" rel="noopener">samanquran.or.id</a>
          </div>

          <div class="ft-item">
            <img src="/assets/facebook.png" alt="Facebook"/>
            <a href="https://facebook.com/pesantrensaman" target="_blank" rel="noopener">Facebook</a>
          </div>

          <div class="ft-item">
            <img src="/assets/instagram.png" alt="Instagram"/>
            <a href="https://instagram.com/pesantrensaman" target="_blank" rel="noopener">Instagram</a>
          </div>

          <div class="ft-item">
            <img src="/assets/youtube.png" alt="YouTube"/>
            <a href="https://youtube.com/@pesantrensaman" target="_blank" rel="noopener">YouTube</a>
          </div>

          <div class="ft-item">
            <img src="/assets/tiktok.webp" alt="TikTok"/>
            <a href="https://tiktok.com/@pesantrensaman" target="_blank" rel="noopener">TikTok</a>
          </div>
        </div>

      </div>

      <div class="ft-copy">
        © ${year} Pesantren Sam'an Cinta Quran. All rights reserved.
      </div>
    </div>
  </footer>`;
}

function page(title, body, user = null, subtitle = '', opts = {}) {
  const isHome = opts.homeHero === true;

  // Konten hero khusus BERANDA (terpisah Bismillah & Welcome)
  const heroBismillah = opts.heroBismillah || "بِسْمِ ٱللّٰهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
  const heroWelcome = opts.heroWelcome || "Selamat Datang di TEMAN SAM'AN";
  const heroDesc = opts.heroDesc || "Sistem Manajemen Sam’an adalah platform terpadu untuk mengelola ekosistem pesantren—mulai dari akademik, operasional, hingga pelayanan publik—dengan alur kerja yang aksesibel, mudah, dan transparan. Rapi datanya, cepat keputusannya, berkah pelayanannya.";

  const heroBlock = `
    <section class="card" style="margin-bottom:16px">
      <!-- Bismillah (Arab) di atas -->
      <div class="qalam" dir="rtl" lang="ar"
           style="font-size:clamp(1.6rem,4vw,2.2rem); font-weight:700; margin:0 0 6px; text-align:center; letter-spacing:.3px">
        ${heroBismillah}
      </div>
      <!-- Welcome (Latin) di bawah -->
      <h1 class="arabic" style="margin:0 0 6px 0; text-align:center">${heroWelcome}</h1>
      <p class="muted" style="margin-top:0; text-align:center">${heroDesc}</p>
    </section>
  `;

  // Header default untuk halaman selain beranda
  const normalHeader = `
    <h1 style="margin:0 0 8px 0">${title}</h1>
    <p class="muted" style="margin-top:0">${subtitle || "Sistem Manajemen Sam'an"}</p>
  `;

  return `<!doctype html><html lang="id"><head>${head}</head><body>
    ${nav(user)}
    <main class="container">
      ${isHome ? heroBlock : normalHeader}
      ${body}
    </main>
    ${footer()}
  </body></html>`;
}

module.exports = {
  escapeHtml,
  pad2,
  fmtDateOnly,
  fmtTime24Dot,
  monthOptions,
  head,
  brand,
  nav,
  footer,
  page,
  MONTHS
};
