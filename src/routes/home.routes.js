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
      <style>
        .features { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); margin-bottom: 32px }
        .feat-card { padding: 24px; border-left: 3px solid var(--brand) }
        .feat-icon { font-size: 1.8rem; margin-bottom: 10px }
        .feat-card h3 { margin: 0 0 8px; color: var(--text); font-size: 1rem }
        .feat-card p { font-size: .88rem; color: var(--muted); line-height: 1.5; margin: 0 0 12px }

        .audio-strip {
          display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
          padding: 16px 20px; margin-bottom: 32px;
          background: var(--brand-softer); border: 1px solid var(--brand-soft);
          border-radius: var(--radius);
        }
        .audio-strip .qalam { font-size: 1.1rem; color: var(--brand-800); flex: 1; min-width: 200px }
        .audio-strip .btn { flex-shrink: 0 }

        .agenda-section { margin-bottom: 16px }
        .agenda-section h2 { margin-bottom: 14px }
      </style>

      <!-- ===== Audio Strip ===== -->
      <div class="audio-strip" role="region" aria-label="Pemutar Al-Qur'an">
        <div class="qalam" style="font-weight:600">🎧 Mulai Hari Ini dengan Al-Qur'an</div>
        <audio id="quran-audio" preload="none">
          <source src="/assets/audio/mulai-hari-ini-dengan-alquran.mp3" type="audio/mpeg">
          Browser Anda tidak mendukung pemutar audio.
        </audio>
        <button class="btn sm" id="btn-quran" aria-controls="quran-audio" aria-pressed="false" aria-label="Dengarkan Al Quran">
          ▶ Dengarkan
        </button>
      </div>

      <script>
      (function(){
        const audio = document.getElementById('quran-audio');
        const btn   = document.getElementById('btn-quran');
        if(!audio || !btn) return;
        btn.addEventListener('click', ()=>{
          if (audio.paused) {
            audio.play();
            btn.textContent = '⏸ Pause';
            btn.setAttribute('aria-pressed', 'true');
          } else {
            audio.pause();
            btn.textContent = '▶ Dengarkan';
            btn.setAttribute('aria-pressed', 'false');
          }
        });
        audio.addEventListener('ended', ()=>{ btn.textContent = '▶ Dengarkan'; btn.setAttribute('aria-pressed', 'false'); });
      })();
      </script>

      <!-- ===== Feature Grid ===== -->
      <section class="features">
        <div class="card feat-card">
          <div class="feat-icon">✅</div>
          <h3>Presensi Digital</h3>
          <p>Satu sentuhan untuk mencatat kehadiran. Cepat, akurat, dan transparan—karena setiap waktu adalah amanah.</p>
          <a class="btn sm outline" href="/login">Isi Presensi</a>
        </div>

        <div class="card feat-card">
          <div class="feat-icon">🤝</div>
          <h3>Buku Tamu</h3>
          <p>Proses kunjungan lebih tertib dan profesional. Setiap tamu membawa peluang kebaikan.</p>
          <a class="btn sm outline" href="/login">Isi Buku Tamu</a>
        </div>

        <div class="card feat-card">
          <div class="feat-icon">💝</div>
          <h3>Donasi</h3>
          <p>Bantu membuka akses pendidikan dan menguatkan kemanusiaan. Kebaikan tak pernah sia-sia.</p>
          <a class="btn sm outline" href="/login">Mari Berdonasi</a>
        </div>

        <div class="card feat-card">
          <div class="feat-icon">📋</div>
          <h3>Izin Penelitian</h3>
          <p>Proses izin yang praktis dan cepat untuk peneliti dan mahasiswa yang ingin berkarya.</p>
          <a class="btn sm outline" href="/izin-penelitian">Ajukan Izin</a>
        </div>
      </section>

      <!-- ===== Agenda Bulan Ini ===== -->
      <section class="agenda-section">
        <div class="card" style="padding:24px">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:16px">
            <h2 style="margin:0">📅 Agenda Bulan Ini</h2>
            <a class="btn sm" href="https://us02web.zoom.us/j/82149988684?pwd=VWNHcjNkdDBzTkpzSGt1bmtocllMdz09" target="_blank" rel="noopener">
              📹 Meeting Zoom
            </a>
          </div>
          <div class="table-wrap">
            <table class="striped">
              <thead>
                <tr>
                  <th>Hari</th><th>Tanggal</th><th>Waktu</th><th>Acara</th><th>Lokasi</th><th>Penyelenggara</th><th>Pendamping</th>
                </tr>
              </thead>
              <tbody>
                ${agendaRows || '<tr><td colspan="7" style="text-align:center;padding:24px" class="muted">Belum ada agenda bulan ini.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `,
    user,
    '',
    {
      homeHero: true,
      heroWelcome: "Selamat Datang di TEMAN SAM'AN",
      heroDesc: "Sistem Manajemen Pesantren Sam'an Cinta Quran — platform terpadu untuk akademik, operasional, dan pelayanan publik. Rapi datanya, cepat keputusannya, berkah pelayanannya."
    }
  ));
});

router.get('/tentang/sejarah', async (req, res) => {
  const user = getUserFromReq(req);
  res.send(page(
    'Sejarah',
    `
      <div class="card">
        <h2 class="qalam" style="font-size: 1.8rem; margin-bottom: 12px;">Sejarah Pesantren Sam'an</h2>
        <p>Sejarah Sam’an Netra Mulia Berkah bermula dari fase pra pesantren, ketika pada 1 Januari 2014 didirikan sebuah lembaga pendidikan dan sosial bernama Sam’an Institute. Gerakan ini lahir dari inisiatif Ust. Ridwan Effendi melalui metode pembelajaran Bahasa Arab yang dikenal sebagai metode Sam’an. Dari sebuah metode sederhana, inisiatif ini berkembang menjadi gerakan yang lebih luas di bidang pendidikan dan pemberdayaan, yang kemudian dinaungi secara formal oleh Yayasan Sam’an Netra Mulia. Dalam perjalanannya, berbagai program telah dijalankan, seperti Majelis Ta’lim Sam’an, Training of Trainer untuk pengajar Al-Qur’an Braille melalui Akademi Barisan Sam’an, hingga memfasilitasi penyandang tunanetra untuk melanjutkan pendidikan ke perguruan tinggi di Kabupaten Bandung.</p>
        <p>Memasuki fase pesantren, pada Juli 2018 yayasan ini mendirikan Pesantren Tahfidz Tunanetra Sam’an Darushudur. Seiring dengan perkembangan tersebut, nama lembaga berubah menjadi Yayasan Sam’an Netra Mulia Berkah sebagai payung hukum resmi pesantren. Pesantren ini memiliki visi mencetak hafidz dan dai tunanetra yang berkarakter Qurani serta mandiri. Lokasinya berada di Kampung Sekegawir, Desa Cimenyan, Kabupaten Bandung, menjadi tempat tumbuhnya para santri yang tidak hanya kuat secara hafalan, tetapi juga siap berkontribusi di masyarakat.</p>
        <p>Dalam fase transformasi, lembaga ini menunjukkan dampak nyata dengan membantu puluhan santri tunanetra, melahirkan hafidz Al-Qur’an 30 juz, serta mengantarkan beberapa santri ke jenjang perguruan tinggi. Pada akhir tahun 2023, terjadi transformasi penting melalui kolaborasi dengan Cinta Quran Foundation, yang kemudian melahirkan identitas baru sebagai Sam’an Cinta Quran. Transformasi ini menjadi langkah strategis untuk memperluas dampak dan memperkuat ekosistem pendidikan Qurani bagi tunanetra.</p>
        <p>Perjalanan ini terus berlanjut dengan langkah besar berikutnya. Pada Desember 2024, dilakukan peletakan batu pertama pembangunan Pesantren Tahfidz Tunanetra Putri pertama di Indonesia. Pesantren ini berlokasi di Komplek Setiabudi Regency, Desa Cigugur, Kecamatan Parongpong, Kabupaten Bandung Barat. Pembangunan tersebut merupakan hasil kolaborasi antara Pesantren Sam’an dan Cinta Quran Foundation, menjadi simbol komitmen berkelanjutan dalam menghadirkan akses pendidikan Al-Qur’an yang inklusif dan bermartabat bagi para muslimah tunanetra di Indonesia.</p>
      </div>
    `,
    user,
    'Perjalanan Penuh Berkah'
  ));
});

router.get('/tentang/visi-misi', async (req, res) => {
  const user = getUserFromReq(req);
  res.send(page(
    'Visi & Misi',
    `
      <div class="grid" style="grid-template-columns: 1fr;">
        <div class="card">
          <h2 style="margin-bottom: 8px; color: var(--brand-700);">Visi</h2>
          <p class="muted" style="font-size: 1.1rem; line-height: 1.6;">Visi dari Sam’an Netra Mulia Berkah adalah mewujudkan generasi tunanetra Qurani yang tidak hanya kuat dalam nilai spiritual, tetapi juga berilmu, mandiri, berdaya, serta mampu memberi makna dalam kehidupan sosial. Visi ini juga diperkuat dengan komitmen membangun pesantren yang berkualitas dan berkarakter, terutama dalam aspek kemandirian, kesehatan, penguasaan teknologi informasi, inklusivitas, serta kemampuan berbahasa.</p>
        </div>
        <div class="card">
          <h2 style="margin-bottom: 8px; color: var(--brand-700);">Misi</h2>
          <ul class="muted" style="padding-left: 20px; line-height: 1.8; font-size: 1.05rem; margin: 0;">
            <li>Menumbuhkan empati dan semangat memberi sehingga setiap individu mampu menjadi pribadi yang bermanfaat bagi orang lain.</li>
            <li>Menanamkan nilai-nilai keislaman serta kecintaan yang mendalam terhadap Al-Qur’an sebagai fondasi kehidupan.</li>
            <li>Mengembangkan potensi santri tidak hanya dalam aspek akademik, tetapi juga keterampilan hidup dan kepemimpinan agar siap menghadapi tantangan masa depan.</li>
            <li>Menciptakan lingkungan yang inklusif, aksesibel, dan adaptif, sehingga setiap santri, termasuk tunanetra, dapat belajar dan berkembang secara optimal tanpa hambatan.</li>
          </ul>
        </div>
      </div>
    `,
    user,
    'Arah dan Langkah Pesantren'
  ));
});

router.get('/tentang/struktur-organisasi', async (req, res) => {
  const user = getUserFromReq(req);
  res.send(page(
    'Struktur Organisasi',
    `
      <div class="card">
        <h2 class="qalam" style="font-size: 1.8rem; margin-bottom: 16px;">Struktur Kepengurusan Pesantren Sam'an Cinta Quran</h2>
        <p style="margin-bottom: 16px;">Struktur organisasi Sam’an Cinta Quran dibangun dengan prinsip profesionalitas, amanah, dan tanggung jawab sebagai fondasi utama dalam menjalankan setiap program dan aktivitas lembaga. Setiap elemen dalam struktur memiliki peran yang jelas dan saling terintegrasi, sehingga tercipta sistem kerja yang efektif, transparan, dan berorientasi pada kebermanfaatan.</p>
        <p style="margin-bottom: 16px;">Pada tingkat pimpinan, terdapat pembina dan pengawas yang berfungsi memberikan arah kebijakan serta memastikan lembaga berjalan sesuai dengan visi, nilai, dan prinsip syariah. Di bawahnya, pengurus harian memegang peran strategis dalam mengelola operasional lembaga, mulai dari perencanaan, pelaksanaan, hingga evaluasi program. Kepemimpinan dijalankan secara kolektif dan kolaboratif, dengan mengedepankan integritas serta akuntabilitas dalam setiap pengambilan keputusan.</p>
        <p style="margin-bottom: 16px;">Selanjutnya, unit-unit pelaksana program menjadi garda terdepan dalam implementasi kegiatan, baik di bidang pendidikan, dakwah, maupun pemberdayaan santri. Setiap unit bekerja secara profesional dengan standar kerja yang terukur, didukung oleh sumber daya manusia yang kompeten dan memiliki komitmen tinggi terhadap pelayanan umat, khususnya bagi penyandang tunanetra.</p>
        <p style="margin-bottom: 24px;">Dengan struktur yang tertata dan berfungsi optimal, Sam’an Cinta Quran berupaya menjaga kepercayaan para pemangku kepentingan melalui pengelolaan yang transparan, pelaporan yang akuntabel, serta kinerja yang berdampak nyata. Seluruh elemen organisasi bergerak dalam satu semangat yang sama, yaitu menghadirkan lembaga yang tidak hanya profesional dalam sistem, tetapi juga amanah dalam menjalankan setiap tanggung jawab yang diemban.</p>
      </div>
    `,
    user,
    'Kolaborasi dalam Kebaikan'
  ));
});

module.exports = router;
