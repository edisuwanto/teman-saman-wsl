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
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Amiri:wght@400;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">

<style>
/* ======= DESIGN TOKENS — Sky Blue Palette (Light) ======= */
:root {
  --brand: #0ea5e9;
  --brand-600: #0284c7;
  --brand-700: #0369a1;
  --brand-800: #075985;
  --brand-soft: #e0f2fe;
  --brand-softer: #f0f9ff;

  --bg: #f8fafc;
  --bg-elev: #ffffff;
  --line: #e2e8f0;
  --text: #0f172a;
  --muted: #64748b;
  --accent: #1e3a5f;

  --success: #22c55e;
  --warning: #eab308;
  --danger: #ef4444;

  --radius: 14px;
  --radius-sm: 10px;
  --radius-lg: 20px;
  --shadow: 0 1px 3px rgba(15,23,42,.04), 0 4px 16px rgba(15,23,42,.06);
  --shadow-md: 0 4px 12px rgba(15,23,42,.07), 0 10px 30px rgba(15,23,42,.10);
  --motion: 180ms;
}

/* ======= Dark Mode ======= */
html.dark {
  --brand: #38bdf8;
  --brand-600: #0ea5e9;
  --brand-700: #7dd3fc;
  --brand-800: #bae6fd;
  --brand-soft: rgba(56,189,248,.12);
  --brand-softer: rgba(56,189,248,.06);

  --bg: #0f172a;
  --bg-elev: #1e293b;
  --line: #334155;
  --text: #f1f5f9;
  --muted: #94a3b8;
  --accent: #7dd3fc;

  --shadow: 0 1px 3px rgba(0,0,0,.2), 0 4px 16px rgba(0,0,0,.25);
  --shadow-md: 0 4px 12px rgba(0,0,0,.3), 0 10px 30px rgba(0,0,0,.35);
}

@media (prefers-reduced-motion: reduce) {
  :root { --motion: 0ms; }
}

/* ======= Base Reset & Typography ======= */
*, *::before, *::after { box-sizing: border-box }
html, body { height: 100% }
body {
  margin: 0;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: var(--text);
  background: var(--bg);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.arabic { font-family: "Cairo", Inter, ui-sans-serif, sans-serif }
.qalam  { font-family: "Amiri", "Cairo", serif }

a { color: var(--brand-700); text-decoration: none; transition: color var(--motion) }
a:hover { color: var(--brand); text-decoration: underline }

.container { max-width: 1120px; margin: 28px auto; padding: 0 16px }

h1, h2, h3 { font-family: "Cairo", Inter, ui-sans-serif, sans-serif; letter-spacing: .2px; margin: 0 0 8px 0 }
h1 { font-weight: 700; font-size: clamp(1.35rem, 2vw, 1.6rem) }
h2 { font-weight: 700; font-size: 1.2rem }
h3 { font-weight: 600; font-size: 1.05rem }
p  { line-height: 1.6 }

.muted { color: var(--muted) }

/* ======= Skip-to-Content (A11y) ======= */
.skip-link {
  position: absolute; left: -9999px; top: auto;
  padding: 10px 18px; background: var(--brand); color: #fff;
  font-weight: 700; border-radius: 0 0 var(--radius-sm) var(--radius-sm);
  z-index: 9999; font-size: .9rem;
}
.skip-link:focus {
  left: 16px; top: 0;
  outline: 3px solid var(--brand-700);
}

/* ======= Sticky Header / Navbar ======= */
header.site-header {
  position: sticky; top: 0; z-index: 100;
  background: var(--bg-elev);
  border-bottom: 1px solid var(--line);
  backdrop-filter: blur(14px) saturate(1.15);
  box-shadow: 0 1px 6px rgba(15,23,42,.05);
}
.header-inner {
  display: flex; align-items: center; justify-content: space-between;
  max-width: 1180px; margin: 0 auto;
  padding: 0 20px; height: 64px;
}

/* Logo area (left) */
.nav-brand {
  display: flex; align-items: center; gap: 10px;
  text-decoration: none; flex-shrink: 0;
}
.nav-brand img {
  width: 40px; height: 40px; object-fit: contain; border-radius: 10px;
  border: 1px solid var(--line); background: #fff;
}
.nav-brand .brand-text {
  font-family: "Cairo", sans-serif; font-weight: 800; font-size: 1.15rem;
  letter-spacing: .4px;
  background: linear-gradient(135deg, var(--brand-700), var(--accent));
  -webkit-background-clip: text; background-clip: text; color: transparent;
}

/* Center nav links */
.nav-links {
  display: flex; align-items: center; gap: 4px;
  list-style: none; padding: 0; margin: 0;
}
.nav-links > li > a, .nav-links > li > .menu-btn {
  padding: 8px 12px; border-radius: var(--radius-sm);
  font-weight: 500; font-size: .88rem; color: var(--text);
  text-decoration: none; border: 1px solid transparent;
  transition: background var(--motion), border-color var(--motion), color var(--motion);
  display: inline-flex; align-items: center; gap: 4px;
}
.nav-links > li > a:hover, .nav-links > li > a:focus-visible,
.nav-links > li > .menu-btn:hover, .nav-links > li > .menu-btn:focus-visible {
  background: var(--brand-soft); border-color: var(--line); color: var(--brand-700); text-decoration: none;
}
/* Active state */
.nav-links > li > a.active {
  background: var(--brand-soft); color: var(--brand-700);
  border-color: var(--brand); font-weight: 600;
}

/* Right side actions */
.nav-actions {
  display: flex; align-items: center; gap: 8px; flex-shrink: 0;
}
.nav-actions .nav-user {
  font-size: .85rem; color: var(--muted); font-weight: 500;
}

/* Dropdown */
.menu { position: relative; display: inline-block }
.menu-btn {
  border: 1px solid transparent; padding: 8px 12px; border-radius: var(--radius-sm);
  background: transparent; color: var(--text); cursor: pointer;
  font-weight: 500; font-size: .88rem; font-family: inherit;
  transition: background var(--motion), border-color var(--motion);
}
.menu-btn:hover, .menu-btn:focus-visible { background: var(--brand-soft); border-color: var(--line); color: var(--brand-700) }
.menu-list {
  display: none; position: absolute; min-width: 210px; left: 0;
  background: var(--bg-elev); border: 1px solid var(--line);
  border-radius: var(--radius); padding: 6px; margin-top: 4px; z-index: 120;
  box-shadow: var(--shadow-md);
}
.menu.open .menu-list { display: block }
.menu-list a {
  display: block; padding: 9px 12px; border-radius: var(--radius-sm);
  font-weight: 500; color: var(--text); font-size: .88rem;
  transition: background var(--motion); text-decoration: none;
}
.menu-list a:hover, .menu-list a:focus-visible {
  background: var(--brand-soft); color: var(--brand-700); outline: none;
}

/* ======= Hamburger Button (Mobile) ======= */
.hamburger {
  display: none; background: none; border: 1px solid var(--line);
  border-radius: var(--radius-sm); padding: 8px; cursor: pointer;
  color: var(--text); font-size: 0; line-height: 1;
  transition: background var(--motion);
}
.hamburger:hover, .hamburger:focus-visible { background: var(--brand-soft) }
.hamburger svg { width: 22px; height: 22px; display: block }
.hamburger .icon-close { display: none }
.hamburger[aria-expanded="true"] .icon-open  { display: none }
.hamburger[aria-expanded="true"] .icon-close { display: block }

/* ======= Mobile Nav ======= */
@media (max-width: 768px) {
  .hamburger { display: flex; align-items: center }
  .nav-links {
    display: none; position: absolute; top: 64px; left: 0; right: 0;
    flex-direction: column; gap: 2px;
    background: var(--bg-elev); border-bottom: 1px solid var(--line);
    padding: 8px 16px 16px; z-index: 110;
    box-shadow: 0 8px 24px rgba(15,23,42,.08);
    max-height: 80vh; overflow-y: auto;
  }
  .nav-links.open { display: flex }
  .nav-links > li > a, .nav-links > li > .menu-btn {
    width: 100%; padding: 12px 14px; font-size: .92rem;
    justify-content: space-between;
  }
  .menu-list {
    position: static; box-shadow: none; border: none;
    padding: 0 0 0 16px; margin-top: 2px;
    background: transparent;
  }
  .menu-list a { padding: 10px 14px }
  .nav-actions { gap: 6px }
  .nav-actions .nav-user { display: none }
}

/* ======= Footer — Navy/Dark Sky Blue ======= */
footer {
  margin-top: 48px; padding: 40px 0 0;
  background: var(--accent);
  color: #cbd5e1;
}
html.dark footer { background: #0c1425 }
footer a { color: #93c5fd; transition: color var(--motion) }
footer a:hover { color: #bae6fd; text-decoration: underline }
footer h3 { color: #f1f5f9 }
footer .hr { background: linear-gradient(90deg, transparent, rgba(148,163,184,.25), transparent) }

/* ======= Cards ======= */
.card {
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 20px;
  box-shadow: var(--shadow);
  position: relative;
  transition: box-shadow var(--motion), border-color var(--motion);
}

/* ======= Buttons ======= */
.btn {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 10px 16px; border-radius: var(--radius-sm);
  background: var(--brand); color: #fff; border: 1px solid var(--brand-600); cursor: pointer;
  font-weight: 600; font-size: .9rem; letter-spacing: .2px; font-family: inherit;
  transition: transform var(--motion), box-shadow var(--motion), background var(--motion);
  box-shadow: 0 2px 8px rgba(14,165,233,.22);
  text-decoration: none;
}
.btn:hover  { transform: translateY(-1px); background: var(--brand-600); text-decoration: none; color: #fff; box-shadow: 0 4px 14px rgba(14,165,233,.28) }
.btn:active { transform: translateY(0) }
.btn:focus-visible { outline: 3px solid rgba(14,165,233,.4); outline-offset: 2px }
.btn.secondary {
  background: var(--bg-elev); color: var(--brand-700); border: 1px solid var(--line);
  box-shadow: none;
}
.btn.secondary:hover { background: var(--brand-soft); border-color: var(--brand); color: var(--brand-700) }

/* ======= Forms ======= */
label { font-size: .9rem; color: var(--muted); display: block; margin: 0 0 6px 2px; font-weight: 600 }
input, select, textarea {
  width: 100%; padding: 10px 14px; border-radius: var(--radius-sm); border: 1px solid var(--line);
  background: var(--bg-elev); color: var(--text); outline: none;
  font-size: .95rem; font-family: inherit;
  transition: border-color var(--motion), box-shadow var(--motion);
}
input::placeholder, textarea::placeholder { color: var(--muted) }
input:focus, select:focus, textarea:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px rgba(14,165,233,.15);
}
.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)) }

/* Accessible SR-only */
.sr-only { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden }

/* ======= Tables ======= */
table {
  width: 100%; border-collapse: separate; border-spacing: 0;
  background: var(--bg-elev); border: 1px solid var(--line);
  border-radius: var(--radius); overflow: hidden;
}
th, td { padding: 12px 12px; text-align: left; border-bottom: 1px solid var(--line) }
thead th {
  background: var(--brand-softer); color: var(--accent); font-weight: 700;
  letter-spacing: .3px; position: sticky; top: 0; z-index: 1;
  font-size: .88rem;
}
tbody tr { transition: background var(--motion) }
tbody tr:hover { background: var(--brand-softer) }
tbody tr:last-child td { border-bottom: none }

/* ======= Links inside cards ======= */
.card a:not(.btn) {
  color: var(--brand-700); font-weight: 600;
  border-bottom: 1px dashed rgba(14,165,233,.3);
}
.card a:not(.btn):hover { border-bottom-color: transparent; background: var(--brand-soft) }

/* ======= Dashboard chips ======= */
.chip {
  display: inline-block; padding: 6px 10px; border-radius: 999px;
  border: 1px solid var(--line); background: var(--bg-elev); color: var(--text); font-weight: 600;
}

/* ======= Theme Toggle ======= */
#themeToggle {
  background: var(--bg-elev); color: var(--text); border: 1px solid var(--line);
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 12px; cursor: pointer; font-size: .85rem;
}
#themeToggle:hover { background: var(--brand-soft); border-color: var(--brand) }
#themeToggle .label { font-weight: 600 }

/* ======= Corner ornaments ======= */
.card[data-ornament="corner"]::before,
.card[data-ornament="corner"]::after {
  content: ""; position: absolute; width: 22px; height: 22px;
  border: 2px solid var(--brand-soft); opacity: .5;
}
.card[data-ornament="corner"]::before { top: 10px; left: 10px; border-right: none; border-bottom: none; border-radius: 8px 0 0 0 }
.card[data-ornament="corner"]::after  { bottom: 10px; right: 10px; border-left: none; border-top: none; border-radius: 0 0 8px 0 }

/* ======= Focus ring (keyboard a11y) ======= */
:focus-visible {
  outline: 3px solid rgba(14,165,233,.4);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

/* ======= Utility divider ======= */
.hr {
  height: 1px; margin: 10px 0;
  background: linear-gradient(90deg, transparent, var(--line), transparent);
}

/* ======= Responsive ======= */
@media (max-width: 640px) {
  .container { padding: 0 12px; margin: 16px auto }
  header { padding: 8px 12px; gap: 8px }
  .card { padding: 16px }
  .brand img { width: 42px; height: 42px }
  .brand .title { font-size: 1.1rem }
}

/* ================================================================
   COMPONENT SYSTEM — Reusable UI Components
   ================================================================ */

/* ======= Buttons: outline variant ======= */
.btn.outline {
  background: transparent; color: var(--brand); border: 1.5px solid var(--brand);
  box-shadow: none;
}
.btn.outline:hover { background: var(--brand-soft); color: var(--brand-700); border-color: var(--brand-600) }
.btn.outline:active { background: var(--brand); color: #fff }

/* Button sizes */
.btn.sm { padding: 6px 12px; font-size: .82rem; border-radius: 8px }
.btn.lg { padding: 14px 24px; font-size: 1rem; border-radius: var(--radius) }

/* Button danger */
.btn.danger { background: var(--danger); border-color: var(--danger); box-shadow: 0 2px 8px rgba(239,68,68,.22) }
.btn.danger:hover { background: #dc2626; transform: translateY(-1px) }

/* Button success */
.btn.success { background: var(--success); border-color: var(--success); box-shadow: 0 2px 8px rgba(34,197,94,.22) }
.btn.success:hover { background: #16a34a; transform: translateY(-1px) }

/* Button disabled */
.btn:disabled, .btn[aria-disabled="true"] {
  opacity: .5; cursor: not-allowed; pointer-events: none;
}

/* ======= Alerts / Notifications ======= */
.alert {
  display: flex; align-items: flex-start; gap: 12px;
  padding: 14px 18px; border-radius: var(--radius-sm);
  border: 1px solid var(--line); background: var(--bg-elev);
  font-size: .92rem; line-height: 1.5; position: relative;
}
.alert .alert-icon { font-size: 1.3rem; flex-shrink: 0; line-height: 1 }
.alert .alert-content { flex: 1 }
.alert .alert-title { font-weight: 700; margin-bottom: 2px }
.alert .alert-close {
  position: absolute; top: 10px; right: 12px;
  background: none; border: none; font-size: 1.1rem; cursor: pointer;
  color: var(--muted); padding: 4px; border-radius: 6px;
  transition: background var(--motion);
}
.alert .alert-close:hover { background: var(--line) }

.alert.info    { background: var(--brand-softer); border-color: var(--brand-soft); color: var(--brand-800) }
.alert.success { background: #f0fdf4; border-color: #bbf7d0; color: #166534 }
.alert.warning { background: #fefce8; border-color: #fef08a; color: #854d0e }
.alert.error   { background: #fef2f2; border-color: #fecaca; color: #991b1b }

html.dark .alert.info    { background: rgba(56,189,248,.08); border-color: rgba(56,189,248,.2); color: var(--brand-700) }
html.dark .alert.success { background: rgba(34,197,94,.08); border-color: rgba(34,197,94,.2); color: #4ade80 }
html.dark .alert.warning { background: rgba(234,179,8,.08); border-color: rgba(234,179,8,.2); color: #facc15 }
html.dark .alert.error   { background: rgba(239,68,68,.08); border-color: rgba(239,68,68,.2); color: #f87171 }

/* ======= Modal (Accessible) ======= */
.modal-overlay {
  display: none; position: fixed; inset: 0; z-index: 999;
  background: rgba(15,23,42,.5); backdrop-filter: blur(4px);
  align-items: center; justify-content: center; padding: 16px;
}
.modal-overlay.open { display: flex }
.modal-overlay[aria-hidden="false"] { display: flex }

.modal {
  background: var(--bg-elev); border: 1px solid var(--line);
  border-radius: var(--radius-lg); padding: 0;
  width: 100%; max-width: 520px; max-height: 90vh;
  box-shadow: 0 20px 60px rgba(15,23,42,.2);
  overflow: hidden; position: relative;
  animation: modalIn 200ms ease-out;
}
@keyframes modalIn {
  from { opacity: 0; transform: translateY(12px) scale(.97) }
  to   { opacity: 1; transform: translateY(0) scale(1) }
}
.modal-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 22px; border-bottom: 1px solid var(--line);
}
.modal-header h3 { margin: 0; font-size: 1.1rem }
.modal-close {
  background: none; border: none; font-size: 1.3rem; cursor: pointer;
  color: var(--muted); padding: 6px; border-radius: 8px; line-height: 1;
  transition: background var(--motion), color var(--motion);
}
.modal-close:hover { background: var(--line); color: var(--text) }
.modal-body { padding: 22px; overflow-y: auto; max-height: 60vh }
.modal-footer {
  display: flex; gap: 10px; justify-content: flex-end;
  padding: 16px 22px; border-top: 1px solid var(--line);
}

/* ======= Pagination ======= */
.pagination {
  display: flex; align-items: center; gap: 4px;
  list-style: none; padding: 0; margin: 20px 0;
  flex-wrap: wrap;
}
.pagination li a, .pagination li span {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 36px; height: 36px; padding: 0 10px;
  border-radius: var(--radius-sm); border: 1px solid var(--line);
  background: var(--bg-elev); color: var(--text);
  font-weight: 600; font-size: .88rem; text-decoration: none;
  transition: background var(--motion), border-color var(--motion), color var(--motion);
}
.pagination li a:hover { background: var(--brand-soft); border-color: var(--brand); color: var(--brand-700) }
.pagination li a:focus-visible { outline: 3px solid rgba(14,165,233,.4); outline-offset: 1px }
.pagination li.active span {
  background: var(--brand); color: #fff; border-color: var(--brand-600);
}
.pagination li.disabled span {
  opacity: .4; cursor: not-allowed;
}

/* ======= Breadcrumb ======= */
.breadcrumb {
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
  list-style: none; padding: 0; margin: 0 0 16px;
  font-size: .88rem; color: var(--muted);
}
.breadcrumb li { display: flex; align-items: center; gap: 6px }
.breadcrumb li + li::before {
  content: "/"; color: var(--line); font-weight: 400;
}
.breadcrumb a {
  color: var(--brand-700); font-weight: 500; text-decoration: none;
  padding: 2px 6px; border-radius: 6px;
  transition: background var(--motion), color var(--motion);
}
.breadcrumb a:hover { background: var(--brand-soft); color: var(--brand) }
.breadcrumb .current { font-weight: 600; color: var(--text) }

/* ======= Checkbox & Radio (Custom) ======= */
.checkbox-wrap, .radio-wrap {
  display: flex; align-items: center; gap: 10px;
  cursor: pointer; font-size: .92rem; padding: 4px 0;
  user-select: none;
}
.checkbox-wrap input[type="checkbox"],
.radio-wrap input[type="radio"] {
  width: 20px; height: 20px; margin: 0; cursor: pointer;
  accent-color: var(--brand); flex-shrink: 0;
}
.checkbox-wrap input:focus-visible,
.radio-wrap input:focus-visible {
  outline: 3px solid rgba(14,165,233,.4); outline-offset: 2px;
}

/* ======= Loading State ======= */
.loading {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 40px 20px; gap: 14px;
}
.loading-spinner {
  width: 40px; height: 40px;
  border: 3px solid var(--line);
  border-top-color: var(--brand);
  border-radius: 50%;
  animation: spin .7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg) } }
.loading-text { color: var(--muted); font-size: .92rem; font-weight: 500 }

/* Skeleton loader */
.skeleton {
  background: linear-gradient(90deg, var(--line) 25%, var(--brand-softer) 50%, var(--line) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: var(--radius-sm);
  min-height: 16px;
}
.skeleton.text { height: 14px; margin-bottom: 8px; width: 80% }
.skeleton.text.short { width: 50% }
.skeleton.avatar { width: 44px; height: 44px; border-radius: 50% }
.skeleton.card { height: 120px }
@keyframes shimmer { to { background-position: -200% 0 } }

/* ======= Empty State ======= */
.empty-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 48px 20px; text-align: center;
}
.empty-state .empty-icon {
  font-size: 3rem; margin-bottom: 12px; opacity: .6;
  width: 80px; height: 80px; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; background: var(--brand-softer);
}
.empty-state .empty-title {
  font-weight: 700; font-size: 1.1rem; margin-bottom: 6px; color: var(--text);
}
.empty-state .empty-desc {
  color: var(--muted); font-size: .92rem; max-width: 380px; line-height: 1.5; margin-bottom: 16px;
}

/* ======= Badge / Tag ======= */
.badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 10px; border-radius: 999px;
  font-size: .75rem; font-weight: 600; line-height: 1.4;
  white-space: nowrap;
}
.badge.blue    { background: var(--brand-soft); color: var(--brand-800) }
.badge.green   { background: #dcfce7; color: #166534 }
.badge.yellow  { background: #fef9c3; color: #854d0e }
.badge.red     { background: #fee2e2; color: #991b1b }
.badge.gray    { background: var(--line); color: var(--muted) }

html.dark .badge.green  { background: rgba(34,197,94,.15); color: #4ade80 }
html.dark .badge.yellow { background: rgba(234,179,8,.15); color: #facc15 }
html.dark .badge.red    { background: rgba(239,68,68,.15); color: #f87171 }
html.dark .badge.gray   { background: var(--line); color: var(--muted) }

/* ======= Form group helper ======= */
.form-group { margin-bottom: 16px }
.form-group label { margin-bottom: 6px }
.form-hint { font-size: .8rem; color: var(--muted); margin-top: 4px }
.form-error { font-size: .8rem; color: var(--danger); margin-top: 4px }
input.error, select.error, textarea.error {
  border-color: var(--danger);
  box-shadow: 0 0 0 3px rgba(239,68,68,.12);
}

/* ======= Table enhancements ======= */
.table-wrap { overflow-x: auto; border-radius: var(--radius); border: 1px solid var(--line) }
.table-wrap table { border: none; border-radius: 0 }
table.striped tbody tr:nth-child(even) { background: var(--brand-softer) }
table.compact th, table.compact td { padding: 8px 10px; font-size: .88rem }

/* ======= Utility spacing ======= */
.mt-0 { margin-top: 0 } .mt-1 { margin-top: 8px } .mt-2 { margin-top: 16px } .mt-3 { margin-top: 24px } .mt-4 { margin-top: 32px }
.mb-0 { margin-bottom: 0 } .mb-1 { margin-bottom: 8px } .mb-2 { margin-bottom: 16px } .mb-3 { margin-bottom: 24px }
.gap-1 { gap: 8px } .gap-2 { gap: 16px } .gap-3 { gap: 24px }
.flex { display: flex } .flex-col { flex-direction: column } .flex-wrap { flex-wrap: wrap }
.items-center { align-items: center } .justify-between { justify-content: space-between }
.text-center { text-align: center } .text-right { text-align: right }
.w-full { width: 100% } .hidden { display: none }
</style>

<script>
/* Theme: persist & apply light/dark preference */
(function(){
  const KEY = 'saman-theme';

  function applyTheme(theme) {
    const root = document.documentElement;
    const isDark = theme === 'dark';
    root.classList.toggle('dark', isDark);

    const btn = document.getElementById('themeToggle');
    const status = document.getElementById('themeStatus');
    if (btn) {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.title = isDark ? 'Mode gelap aktif' : 'Mode terang aktif';
      const label = btn.querySelector('.label');
      if (label) label.textContent = isDark ? 'Mode Gelap' : 'Mode Terang';
      const icon = btn.querySelector('.theme-icon');
      if (icon) icon.textContent = isDark ? '🌙' : '☀️';
      if (status) status.textContent = isDark ? 'Mode gelap aktif' : 'Mode terang aktif';
    }
  }

  function current() { return localStorage.getItem(KEY) || 'light'; }
  function toggle()  { const next = current() === 'light' ? 'dark' : 'light'; localStorage.setItem(KEY, next); applyTheme(next); }

  window.addEventListener('DOMContentLoaded', () => {
    applyTheme(current());

    // Dropdown a11y
    document.querySelectorAll('.menu').forEach((menu, idx) => {
      const btn = menu.querySelector('.menu-btn');
      const list = menu.querySelector('.menu-list');
      const listId = 'menu-list-' + idx;
      if (!btn || !list) return;
      list.id = listId;
      btn.setAttribute('aria-haspopup', 'true');
      btn.setAttribute('aria-controls', listId);
      btn.setAttribute('aria-expanded', 'false');
      const toggleMenu = (open) => {
        menu.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) { const a = list.querySelector('a'); if (a) a.focus(); }
      };
      btn.addEventListener('click', e => { e.preventDefault(); toggleMenu(!menu.classList.contains('open')); });
      btn.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMenu(!menu.classList.contains('open')); }
        if (e.key === 'Escape') { toggleMenu(false); btn.focus(); }
      });
      document.addEventListener('click', e => { if (!menu.contains(e.target)) toggleMenu(false); });
      list.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); toggleMenu(false); btn.focus(); } });
    });

    const t = document.getElementById('themeToggle');
    if (t) {
      t.addEventListener('click', e => { e.preventDefault(); toggle(); });
      t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    }

    // Hamburger mobile menu toggle
    const burger = document.getElementById('hamburgerBtn');
    const mobileNav = document.getElementById('navLinks');
    if (burger && mobileNav) {
      const toggleMobile = () => {
        const isOpen = mobileNav.classList.toggle('open');
        burger.setAttribute('aria-expanded', String(isOpen));
      };
      burger.addEventListener('click', e => { e.preventDefault(); toggleMobile(); });
      burger.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMobile(); } });
      // Close on Escape
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && mobileNav.classList.contains('open')) { mobileNav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.focus(); } });
      // Close when clicking outside
      document.addEventListener('click', e => { if (!burger.contains(e.target) && !mobileNav.contains(e.target) && mobileNav.classList.contains('open')) { mobileNav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });
    }
  });
})();
</script>
`;

const brand = `
<a href="/" class="nav-brand" aria-label="TEMAN SAM'AN">
  <img src="/assets/logosaman.png" alt="Logo Sam'an">
  <span class="brand-text">TEMAN SAM'AN</span>
</a>
`;

function nav(user = null) {
  const role = user?.role || null;
  const canData = role && ['admin', 'pengurus', 'staff_admin', 'staff_hr'].includes(role);
  const notSantri = !role || role !== 'santri';
  const showKeuangan = notSantri && role !== 'karyawan_asatidz';
  return `
<a href="#main-content" class="skip-link">Langsung ke konten utama</a>
<header class="site-header">
  <div class="header-inner">

    <!-- Logo (left) -->
    ${brand}

    <!-- Hamburger (mobile) -->
    <button class="hamburger" id="hamburgerBtn" aria-label="Buka menu navigasi" aria-expanded="false" aria-controls="navLinks">
      <svg class="icon-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      <svg class="icon-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
    </button>

    <!-- Navigation links (center) -->
    <ul class="nav-links" id="navLinks" role="menubar">
      <li><a href="/">Beranda</a></li>

      <li class="menu">
        <button class="menu-btn">Tentang ▾</button>
        <div class="menu-list">
          <a href="/tentang/sejarah">Sejarah</a>
          <a href="/tentang/visi-misi">Visi Misi</a>
          <a href="/tentang/struktur-organisasi">Struktur Organisasi</a>
        </div>
      </li>

      <li class="menu">
        <button class="menu-btn">Akademik ▾</button>
        <div class="menu-list">
          <a href="/akademik/jadwal">Jadwal Pelajaran</a>
          <a href="/akademik/progress">Progres Santri</a>
          <a href="/akademik/rapor">Rapor Santri</a>
        </div>
      </li>

      ${canData ? `
      <li class="menu">
        <button class="menu-btn">Data ▾</button>
        <div class="menu-list">
          <a href="/data/pengurus">Pengurus</a>
          <a href="/data/karyawan-asatidz">Karyawan & Asatidz</a>
          <a href="/data/santri">Santri</a>
          <a href="/data/alumni">Alumni</a>
          <a href="/data/keluarga-saman">Keluarga Sam'an</a>
          <a href="/data/donatur">Donatur</a>
        </div>
      </li>` : ''}

      ${showKeuangan ? `
      <li class="menu">
        <button class="menu-btn">Keuangan ▾</button>
        <div class="menu-list">
          <a href="/keuangan/smart">Smart</a>
          <a href="/keuangan/coffee-shop">Coffee Shop</a>
          <a href="/keuangan/pesantren">Pesantren</a>
        </div>
      </li>` : ''}

      ${notSantri ? `
      <li class="menu">
        <button class="menu-btn">Stok Gudang ▾</button>
        <div class="menu-list">
          <a href="/gudang/ikhwan">Pondok Ikhwan</a>
          <a href="/gudang/akhwat">Pondok Akhwat</a>
        </div>
      </li>
      <li><a href="/inventaris">Inventaris Aset</a></li>` : ''}
      <li><a href="/kritik-saran">Kritik & Saran</a></li>
      <li><a href="/kontak-info">Kontak</a></li>
    </ul>

    <!-- Right side: user + CTA + theme toggle -->
    <div class="nav-actions">
      ${user
        ? `<span class="nav-user">Hi, ${escapeHtml(user.name)}</span>
           <a href="/dashboard" class="btn sm">Dashboard</a>
           <a href="/logout" class="btn sm outline">Logout</a>`
        : `<a href="/login" class="btn sm">Masuk</a>`}

      <button id="themeToggle" class="btn secondary sm" aria-pressed="false" aria-label="Toggle mode gelap" title="Mode terang">
        <span class="theme-icon">☀️</span> <span class="label">Mode Terang</span>
      </button>
      <span id="themeStatus" class="sr-only" role="status" aria-live="polite"></span>
    </div>

  </div>
</header>
`;
}

function footer() {
  const year = new Date().getFullYear();
  return `
  <footer>
    <style>
      .ft-inner {
        max-width: 1180px; margin: 0 auto; padding: 0 20px;
      }
      .ft-grid {
        display: grid; gap: 32px; padding-bottom: 32px;
      }
      @media(min-width: 800px) {
        .ft-grid { grid-template-columns: 1.4fr 1fr 1fr }
      }
      .ft-section h3 {
        font-size: 1rem; font-weight: 700; margin: 0 0 14px;
        color: #f1f5f9; letter-spacing: .3px;
      }
      .ft-section p { margin: .2rem 0; font-size: .88rem; color: #94a3b8; line-height: 1.6 }
      .ft-section strong { color: #cbd5e1 }
      .ft-social { display: flex; flex-direction: column; gap: 10px }
      .ft-social-link {
        display: flex; align-items: center; gap: 10px;
        text-decoration: none; color: #93c5fd;
        font-weight: 500; font-size: .88rem;
        padding: 6px 10px; border-radius: var(--radius-sm);
        transition: background var(--motion), color var(--motion);
      }
      .ft-social-link:hover {
        background: rgba(147,197,253,.1); color: #bae6fd; text-decoration: none;
      }
      .ft-social-link img {
        width: 22px; height: 22px; border-radius: 5px;
        object-fit: cover; background: #fff;
      }
      .ft-bottom {
        border-top: 1px solid rgba(148,163,184,.15);
        padding: 20px 0;
        display: flex; align-items: center; justify-content: space-between;
        flex-wrap: wrap; gap: 12px;
        font-size: .82rem; color: #64748b;
      }
      .ft-bottom a { color: #93c5fd; font-weight: 500 }
    </style>

    <div class="ft-inner">
      <div class="ft-grid">

        <!-- Kolom 1: Tentang -->
        <div class="ft-section">
          <h3>Pesantren Sam'an Cinta Quran</h3>
          <p>Platform terpadu untuk mengelola ekosistem pesantren—mulai dari akademik, operasional, hingga pelayanan publik.</p>
          <p style="margin-top:12px">📧 <a href="mailto:office@temansaman.com">office@temansaman.com</a></p>
        </div>

        <!-- Kolom 2: Alamat -->
        <div class="ft-section">
          <h3>Alamat</h3>
          <p><strong>Pondok Putera</strong></p>
          <p>Jl. Pasir Honje No. 130, Sekegawir, Cimenyan, Kab. Bandung</p>
          <div style="height:12px"></div>
          <p><strong>Pondok Puteri</strong></p>
          <p>Setiabudi Regency, Jl. Pirus, Cigugur Girang, Parongpong, Kab. Bandung Barat</p>
        </div>

        <!-- Kolom 3: Sosial Media -->
        <div class="ft-section">
          <h3>Media Sosial</h3>
          <div class="ft-social">
            <a class="ft-social-link" href="https://samanquran.or.id" target="_blank" rel="noopener">
              <img src="/assets/website.png" alt=""/> samanquran.or.id
            </a>
            <a class="ft-social-link" href="https://facebook.com/pesantrensaman" target="_blank" rel="noopener">
              <img src="/assets/facebook.png" alt=""/> Facebook
            </a>
            <a class="ft-social-link" href="https://instagram.com/pesantrensaman" target="_blank" rel="noopener">
              <img src="/assets/instagram.png" alt=""/> Instagram
            </a>
            <a class="ft-social-link" href="https://youtube.com/@pesantrensaman" target="_blank" rel="noopener">
              <img src="/assets/youtube.png" alt=""/> YouTube
            </a>
            <a class="ft-social-link" href="https://tiktok.com/@pesantrensaman" target="_blank" rel="noopener">
              <img src="/assets/tiktok.webp" alt=""/> TikTok
            </a>
          </div>
        </div>

      </div>

      <div class="ft-bottom">
        <span>© ${year} Pesantren Sam'an Cinta Quran. All rights reserved.</span>
        <span>Dibuat dengan ❤️ untuk umat</span>
      </div>
    </div>
  </footer>`;
}

function page(title, body, user = null, subtitle = '', opts = {}) {
  const isHome = opts.homeHero === true;

  const heroBismillah = opts.heroBismillah || "بِسْمِ ٱللّٰهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
  const heroWelcome   = opts.heroWelcome   || "Selamat Datang di TEMAN SAM'AN";
  const heroDesc      = opts.heroDesc      || "Platform terpadu untuk mengelola ekosistem pesantren—mulai dari akademik, operasional, hingga pelayanan publik—dengan alur kerja yang aksesibel, mudah, dan transparan.";

  const heroBlock = `
    <style>
      .hero {
        background: linear-gradient(135deg, var(--accent) 0%, #0c4a6e 50%, var(--brand-700) 100%);
        color: #f1f5f9; padding: 56px 0 48px; margin-bottom: 32px;
        position: relative; overflow: hidden;
      }
      html.dark .hero { background: linear-gradient(135deg, #0c1425 0%, #0a2540 50%, #0c4a6e 100%) }
      .hero::before {
        content: ""; position: absolute; inset: 0; opacity: .07;
        background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><g fill='none' stroke='%23fff' stroke-opacity='.5'><circle cx='40' cy='40' r='16'/><path d='M20 40l20-20 20 20-20 20z'/></g></svg>");
      }
      .hero-inner {
        max-width: 1180px; margin: 0 auto; padding: 0 20px;
        display: grid; gap: 32px; align-items: center;
      }
      @media(min-width: 800px) {
        .hero-inner { grid-template-columns: 1.2fr .8fr }
      }
      .hero-text { position: relative; z-index: 1 }
      .hero-bismillah {
        font-family: "Amiri","Cairo",serif; font-size: clamp(1.5rem,3.5vw,2rem);
        font-weight: 700; color: #bae6fd; margin-bottom: 12px; letter-spacing: .3px;
        text-shadow: 0 2px 8px rgba(0,0,0,.15);
      }
      .hero-headline {
        font-family: "Cairo",sans-serif; font-size: clamp(1.6rem,4vw,2.4rem);
        font-weight: 800; line-height: 1.25; margin: 0 0 14px; color: #fff;
        letter-spacing: .4px;
      }
      .hero-sub {
        font-size: clamp(.92rem,1.3vw,1.05rem); line-height: 1.7;
        color: #cbd5e1; max-width: 540px; margin-bottom: 24px;
      }
      .hero-actions { display: flex; flex-wrap: wrap; gap: 10px }
      .hero-actions .btn { padding: 12px 22px; font-size: .92rem }
      .hero-actions .btn.hero-secondary {
        background: rgba(255,255,255,.12); border-color: rgba(255,255,255,.3);
        color: #fff; backdrop-filter: blur(4px);
      }
      .hero-actions .btn.hero-secondary:hover {
        background: rgba(255,255,255,.22); border-color: rgba(255,255,255,.5);
        transform: translateY(-1px);
      }
      .hero-visual {
        display: flex; align-items: center; justify-content: center;
        position: relative; z-index: 1;
      }
      .hero-img-wrap {
        width: 100%; max-width: 380px; border-radius: var(--radius-lg);
        overflow: hidden; border: 2px solid rgba(255,255,255,.15);
        box-shadow: 0 16px 48px rgba(0,0,0,.25);
        aspect-ratio: 4/3; background: rgba(255,255,255,.05);
      }
      .hero-img-wrap img {
        width: 100%; height: 100%; object-fit: cover; display: block;
      }
      @media(max-width: 799px) {
        .hero { padding: 40px 0 36px }
        .hero-visual { order: -1 }
        .hero-img-wrap { max-width: 320px }
      }
    </style>
    <section class="hero" aria-label="Hero section">
      <div class="hero-inner">
        <div class="hero-text">
          <div class="hero-bismillah qalam" dir="rtl" lang="ar">${heroBismillah}</div>
          <h1 class="hero-headline">${heroWelcome}</h1>
          <p class="hero-sub">${heroDesc}</p>

        </div>
        <div class="hero-visual">
          <div class="hero-img-wrap">
            <img src="/assets/gambarmengajibraille.png" alt="Santri tunanetra membaca Al-Qur'an braille" loading="lazy">
          </div>
        </div>
      </div>
    </section>
  `;

  const normalHeader = `
    <h1 style="margin:0 0 8px 0">${title}</h1>
    <p class="muted" style="margin-top:0">${subtitle || "Sistem Manajemen Sam'an"}</p>
  `;

  // For homepage, hero goes BEFORE .container (full-width), body goes inside .container
  if (isHome) {
    return `<!doctype html><html lang="id"><head>${head}</head><body>
      ${nav(user)}
      ${heroBlock}
      <main id="main-content" class="container">
        ${body}
      </main>
      ${footer()}
    </body></html>`;
  }

  return `<!doctype html><html lang="id"><head>${head}</head><body>
    ${nav(user)}
    <main id="main-content" class="container">
      ${normalHeader}
      ${body}
    </main>
    ${footer()}
  </body></html>`;
}

/* ================================================================
   COMPONENT HELPER FUNCTIONS — Reusable across all routes
   ================================================================ */

/**
 * Alert / notification component
 * @param {'info'|'success'|'warning'|'error'} type
 * @param {string} message - Main message text
 * @param {object} opts - { title, dismissible, id }
 */
function alert(type = 'info', message = '', opts = {}) {
  const icons = { info: 'ℹ️', success: '✅', warning: '⚠️', error: '❌' };
  const id = opts.id ? ` id="${opts.id}"` : '';
  const closeBtn = opts.dismissible !== false
    ? `<button class="alert-close" aria-label="Tutup notifikasi" onclick="this.closest('.alert').remove()">&times;</button>`
    : '';
  const titleHtml = opts.title ? `<div class="alert-title">${escapeHtml(opts.title)}</div>` : '';
  return `<div class="alert ${type}" role="alert"${id}>
    <span class="alert-icon" aria-hidden="true">${icons[type] || icons.info}</span>
    <div class="alert-content">${titleHtml}<div>${message}</div></div>
    ${closeBtn}
  </div>`;
}

/**
 * Modal dialog component (accessible)
 * @param {string} id - Unique modal ID
 * @param {string} title - Modal title
 * @param {string} bodyHtml - Inner content
 * @param {object} opts - { footerHtml, size }
 */
function modal(id, title, bodyHtml, opts = {}) {
  const sizeStyle = opts.size === 'lg' ? 'max-width:720px' : opts.size === 'sm' ? 'max-width:380px' : '';
  const footerBlock = opts.footerHtml
    ? `<div class="modal-footer">${opts.footerHtml}</div>`
    : '';
  return `<div class="modal-overlay" id="${id}" role="dialog" aria-modal="true" aria-labelledby="${id}-title" aria-hidden="true">
  <div class="modal" style="${sizeStyle}">
    <div class="modal-header">
      <h3 id="${id}-title">${escapeHtml(title)}</h3>
      <button class="modal-close" aria-label="Tutup dialog" onclick="closeModal('${id}')">&times;</button>
    </div>
    <div class="modal-body">${bodyHtml}</div>
    ${footerBlock}
  </div>
</div>
<script>
function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
  el.querySelector('.modal-close')?.focus();
  document.body.style.overflow = 'hidden';
  // Close on overlay click
  el.addEventListener('click', function handler(e) {
    if (e.target === el) { closeModal(id); el.removeEventListener('click', handler); }
  });
  // Close on Escape
  document.addEventListener('keydown', function handler(e) {
    if (e.key === 'Escape') { closeModal(id); document.removeEventListener('keydown', handler); }
  });
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
</script>`;
}

/**
 * Pagination component
 * @param {number} currentPage
 * @param {number} totalPages
 * @param {string} baseUrl - URL pattern, page number appended as ?page=N
 */
function pagination(currentPage, totalPages, baseUrl) {
  if (totalPages <= 1) return '';
  const items = [];

  // Previous
  if (currentPage > 1) {
    items.push(`<li><a href="${baseUrl}?page=${currentPage - 1}" aria-label="Halaman sebelumnya">&laquo;</a></li>`);
  } else {
    items.push(`<li class="disabled"><span aria-disabled="true">&laquo;</span></li>`);
  }

  // Page numbers (show max 5 around current)
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  if (start > 1) items.push(`<li><a href="${baseUrl}?page=1">1</a></li>`);
  if (start > 2) items.push(`<li><span style="border:none;background:none">…</span></li>`);
  for (let i = start; i <= end; i++) {
    if (i === currentPage) {
      items.push(`<li class="active"><span aria-current="page">${i}</span></li>`);
    } else {
      items.push(`<li><a href="${baseUrl}?page=${i}">${i}</a></li>`);
    }
  }
  if (end < totalPages - 1) items.push(`<li><span style="border:none;background:none">…</span></li>`);
  if (end < totalPages) items.push(`<li><a href="${baseUrl}?page=${totalPages}">${totalPages}</a></li>`);

  // Next
  if (currentPage < totalPages) {
    items.push(`<li><a href="${baseUrl}?page=${currentPage + 1}" aria-label="Halaman berikutnya">&raquo;</a></li>`);
  } else {
    items.push(`<li class="disabled"><span aria-disabled="true">&raquo;</span></li>`);
  }

  return `<nav aria-label="Navigasi halaman"><ul class="pagination">${items.join('')}</ul></nav>`;
}

/**
 * Breadcrumb component
 * @param {Array<[string, string]>} crumbs - Array of [label, url], last item has no url
 */
function breadcrumb(crumbs = []) {
  if (crumbs.length === 0) return '';
  const items = crumbs.map((c, i) => {
    const isLast = i === crumbs.length - 1;
    if (isLast) {
      return `<li><span class="current" aria-current="page">${escapeHtml(c[0])}</span></li>`;
    }
    return `<li><a href="${c[1]}">${escapeHtml(c[0])}</a></li>`;
  }).join('');
  return `<nav aria-label="Breadcrumb"><ol class="breadcrumb">${items}</ol></nav>`;
}

/**
 * Loading spinner component
 * @param {string} text - Optional loading text
 */
function loading(text = 'Memuat data...') {
  return `<div class="loading" role="status" aria-live="polite">
    <div class="loading-spinner" aria-hidden="true"></div>
    <span class="loading-text">${escapeHtml(text)}</span>
  </div>`;
}

/**
 * Empty state component
 * @param {string} icon - Emoji icon
 * @param {string} title - Title text
 * @param {string} desc - Description text
 * @param {object} opts - { actionLabel, actionHref }
 */
function emptyState(icon = '📭', title = 'Belum ada data', desc = '', opts = {}) {
  const actionBtn = opts.actionLabel && opts.actionHref
    ? `<a class="btn" href="${opts.actionHref}">${escapeHtml(opts.actionLabel)}</a>`
    : '';
  return `<div class="empty-state">
    <div class="empty-icon" aria-hidden="true">${icon}</div>
    <div class="empty-title">${escapeHtml(title)}</div>
    ${desc ? `<div class="empty-desc">${escapeHtml(desc)}</div>` : ''}
    ${actionBtn}
  </div>`;
}

/**
 * Badge / tag component
 * @param {string} text
 * @param {'blue'|'green'|'yellow'|'red'|'gray'} color
 */
function badge(text, color = 'blue') {
  return `<span class="badge ${color}">${escapeHtml(text)}</span>`;
}

/**
 * Form group wrapper
 * @param {string} labelText
 * @param {string} inputHtml - raw HTML for the input
 * @param {object} opts - { hint, error, required }
 */
function formGroup(labelText, inputHtml, opts = {}) {
  const req = opts.required ? ' <span style="color:var(--danger)">*</span>' : '';
  const hint = opts.hint ? `<div class="form-hint">${escapeHtml(opts.hint)}</div>` : '';
  const error = opts.error ? `<div class="form-error">${escapeHtml(opts.error)}</div>` : '';
  return `<div class="form-group">
    <label>${escapeHtml(labelText)}${req}</label>
    ${inputHtml}
    ${hint}${error}
  </div>`;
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
  MONTHS,
  // Component helpers
  alert,
  modal,
  pagination,
  breadcrumb,
  loading,
  emptyState,
  badge,
  formGroup
};
