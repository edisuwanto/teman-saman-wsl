const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const { page, escapeHtml, nav, fmtDateOnly, fmtTime24Dot } = require('../ui/ui');
const { getUserFromReq } = require('../middlewares/auth');

router.get('/', async (req, res) => {
  const user = getUserFromReq(req);
  const pool = getPool();

  // ambil agenda (opsional, aman kalau kosong)
  const [agenda] = await pool.query(`
    SELECT tanggal_event, jam_mulai, jam_selesai, acara, lokasi, penyelenggara, pendamping
    FROM agenda_bulan
    ORDER BY tanggal_event ASC, jam_mulai ASC
    LIMIT 10
  `);

  const fmtTime = (t) => t ? fmtTime24Dot(t) : '';
  const hariNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const getHari = (d) => { if (!d) return '-'; const dt = new Date(d); return hariNames[dt.getDay()] || '-'; };

  const agendaRows = (agenda || []).map(r => {
    const timeStr = (r.jam_mulai && r.jam_selesai)
      ? `${fmtTime(r.jam_mulai)} - ${fmtTime(r.jam_selesai)}`
      : (r.jam_mulai ? fmtTime(r.jam_mulai) : '-');

    return `<tr>
      <td>${getHari(r.tanggal_event)}</td>
      <td>${r.tanggal_event ? fmtDateOnly(r.tanggal_event) : '-'}</td>
      <td>${timeStr}</td>
      <td>${escapeHtml(r.acara || '-')}</td>
      <td>${escapeHtml(r.lokasi || '-')}</td>
      <td>${escapeHtml(r.penyelenggara || '-')}</td>
      <td>${escapeHtml(r.pendamping || '-')}</td>
    </tr>`;
  }).join('');

  res.send(page(
    'Beranda',
    `
      <!-- Kartu Audio -->
      <div class="card" style="max-width:680px; padding:0; overflow:hidden; margin-bottom:16px">
        <figure style="margin:0; position:relative; aspect-ratio:16/9; background:#eaf8f1">
          <img
            src="/assets/gambar.png"
            alt="Ilustrasi tilawah: Seorang tunanetra sedang membaca Al-Qur'an braille"
            loading="lazy"
            style="width:100%; height:100%; object-fit:cover; display:block"
          />
        </figure>
        <div style="padding:16px 18px 18px">
          <h3 style="margin:0 0 8px" class="qalam">Mulai Hari Ini dengan Al-Qur’an</h3>
          <audio id="quran-audio" preload="none">
            <source src="/assets/audio/mulai-hari-ini-dengan-alquran.mp3" type="audio/mpeg">
            Browser Anda tidak mendukung pemutar audio.
          </audio>
          <button
            class="btn"
            id="btn-quran"
            aria-controls="quran-audio"
            aria-pressed="false"
            aria-label="Dengarkan Al Quran">
            🎧 Dengarkan Al Quran
          </button>
        </div>
      </div>

      <script>
      (function(){
        const audio = document.getElementById('quran-audio');
        const btn   = document.getElementById('btn-quran');
        if(!audio || !btn) return;
        btn.addEventListener('click', ()=>{
          if (audio.paused) {
            audio.play();
            btn.setAttribute('aria-pressed', 'true');
          } else {
            audio.pause();
            btn.setAttribute('aria-pressed', 'false');
          }
        });
        audio.addEventListener('ended', ()=> btn.setAttribute('aria-pressed', 'false'));
      })();
      </script>

      <!-- Grid fitur utama -->
      <div class="grid" style="grid-template-columns:1fr 1fr">
        <div class="card">
          <h3 style="margin:0 0 8px 0">Presensi</h3>
          <p class="muted">Cukup satu sentuhan untuk mencatat kehadiran! Sistem presensi digital kami membantu tim lebih disiplin dan terkoordinasi. Cepat, akurat, dan transparan — karena setiap waktu yang dihabiskan adalah bagian dari amal dan tanggung jawab bersama.</p>
          <a class="btn" href="/login">Isi presensi sekarang.</a>
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px 0">Tamu</h3>
          <p class="muted">Kami percaya, setiap tamu membawa peluang kebaikan. Melalui sistem tamu digital, proses kunjungan jadi lebih tertib, hangat, dan profesional. </p>
          <a class="btn" href="/login">Silakan isi buku Tamu</a>
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px 0">Donasi</h3>
          <p class="muted">Melalui donasi online, Anda membantu membuka akses pendidikan, menegakkan dakwah, dan menguatkan kemanusiaan—karena kebaikan sekecil apa pun tak pernah sia-sia.</p>
          <a class="btn" href="/login">Mari Donasi sekarang.</a>
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px 0">Izin Penelitian</h3>
          <p class="muted">Kami mendukung para peneliti dan mahasiswa untuk berkarya demi kemajuan ilmu dan umat. Proses izin penelitian dibuat praktis dan cepat, agar energi Anda tersalur pada hal yang paling penting: menemukan solusi dan menebar manfaat.</p>
          <a class="btn" href="/izin-penelitian">Ajukan Izin Penelitian</a>
        </div>

        <div class="card" style="grid-column:1/3">
          <h3 style="margin:0 0 8px 0">Agenda Bulan Ini</h3>

          <!-- Tombol Zoom (opsional) -->
          <div style="margin:8px 0 12px">
            <a
              class="btn"
              href="https://us02web.zoom.us/j/82149988684?pwd=VWNHcjNkdDBzTkpzSGt1bmtocllMdz09"
              target="_blank"
              rel="noopener"
              aria-label="Meeting sekarang dengan Zoom">
              📹 Meeting sekarang dengan Zoom
            </a>
          </div>

          <div style="overflow:auto">
            <table>
              <thead>
                <tr>
                  <th>Hari</th><th>Tanggal</th><th>Waktu</th><th>Acara</th><th>Lokasi</th><th>Penyelenggara</th><th>Pendamping</th>
                </tr>
              </thead>
              <tbody>
                ${agendaRows || '<tr><td colspan="7" class="muted">Belum ada agenda.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `,
    user,
    '', // subtitle kosong karena kita pakai hero
    {
      homeHero: true,
      heroTitle: "بِسْمِ ٱللّٰهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ Selamat Datang di TEMAN SAM'an",
      heroDesc: "Sistem Manajemen Sam’an adalah platform terpadu untuk mengelola ekosistem pesantren—mulai dari akademik, operasional, hingga pelayanan publik—dengan alur kerja yang aksesibel, mudah, dan transparan."
    }
  ));
});

module.exports = router;
