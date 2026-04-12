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
      <!-- Kartu Audio: Mulai Hari Ini -->
      <div class="card" style="max-width:680px; padding:0; overflow:hidden; margin-bottom:16px; border:1px solid var(--brand-soft); box-shadow: 0 12px 30px rgba(31,158,105,0.12)">
        <figure style="margin:0; position:relative; aspect-ratio:16/9; background:#eaf8f1">
          <img
            src="/assets/gambarmengajibraille.png"
            alt="Ilustrasi tilawah: Seorang tunanetra sedang membaca Al-Qur'an braille"
            loading="lazy"
            style="width:100%; height:100%; object-fit:cover; display:block"
          />
          <div style="position:absolute; bottom:0; left:0; right:0; background:linear-gradient(transparent, rgba(0,0,0,0.6)); height:40%"></div>
        </figure>
        <div style="padding:20px; position:relative">
          <h3 style="margin:0 0 10px; color:var(--brand-700); font-size:1.4rem" class="qalam">Mulai Hari Ini dengan Al-Qur’an</h3>
          <p class="muted" style="margin-bottom:16px">Dengarkan lantunan ayat suci Al-Qur'an untuk menenangkan hati dan menjemput keberkahan di setiap langkah kita.</p>
          <audio id="quran-audio" preload="none">
            <source src="/assets/audio/mulai-hari-ini-dengan-alquran.mp3" type="audio/mpeg">
            Browser Anda tidak mendukung pemutar audio.
          </audio>
          <button
            class="btn"
            id="btn-quran"
            style="display:flex; align-items:center; gap:8px; padding:12px 20px"
            aria-controls="quran-audio"
            aria-pressed="false"
            aria-label="Dengarkan Al Quran">
            <span style="font-size:1.2rem">🎧</span> Dengarkan Al Quran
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
          <p class="muted">Melalui donasi, Anda membantu membuka akses pendidikan, menegakkan dakwah, dan menguatkan kemanusiaan—karena kebaikan sekecil apa pun tak pernah sia-sia.</p>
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
