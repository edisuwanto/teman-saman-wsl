const express = require('express');
const router = express.Router();
const { page, escapeHtml } = require('../ui/ui');
const { getUserFromReq } = require('../middlewares/auth');

// Halaman Sejarah
router.get('/sejarah', (req, res) => {
    const user = getUserFromReq(req);
    res.send(page('Sejarah Singkat', `
        <div class="card">
            <h2 class="qalam" style="color:var(--brand); margin-bottom:16px">Sejarah Sam'an Netra Mulia Berkah</h2>
            
            <h3 style="margin-top:24px">Fase Pra Pesantren</h3>
            <p>Lembaga pendidikan dan sosial yang dideklarasikan pada 1 Januari 2014 ini awalnya bernama <strong>Sam'an Institute</strong>. Gerakan ini berawal dari metode pembelajaran Bahasa Arab, yaitu metode Sam'an, yang diinisiasi oleh Ustadz Ridwan Effendi. Yayasan Sam’an Netra Mulia kemudian menjadi lembaga formal yang menaungi gerakan yang tumbuh <em>from method to movement</em> — dari sebuah metode pembelajaran bahasa Arab menjadi gerakan pendidikan dan pemberdayaan.</p>
            <p>Program yang pernah dijalankan antara lain Majelis Ta’lim Sam’an, Training of Trainer untuk pengajar Al-Qur’an Braille “Akademi Barisan Sam’an”, serta memfasilitasi beberapa tunanetra untuk melanjutkan kuliah di salah satu STAI di Kabupaten Bandung.</p>

            <h3 style="margin-top:24px">Fase Pesantren</h3>
            <p>Pada Juli 2018, Yayasan Sam'an mendirikan <strong>Pesantren Tahfidz Tunanetra Sam’an Darushudur</strong>. Pada masa ini, nama lembaga berubah menjadi Yayasan Sam'an Netra Mulia Berkah, berfungsi sebagai payung hukum pesantren. Pesantren bertujuan mencetak para hafidz dan dai tunanetra yang Qurani dan mandiri. Lokasi pesantren berada di Kampung Sekegawir, Desa Cimenyan, Kabupaten Bandung.</p>

            <h3 style="margin-top:24px">Fase Transformasi</h3>
            <p>Pesantren telah membantu puluhan santri tunanetra, mencetak 10 hafidz Qur'an (30 juz), dan mengantarkan 3 santri ke perguruan tinggi. Pada akhir 2023, pesantren bertransformasi menjadi <strong>Sam’an Cinta Quran</strong> melalui kolaborasi dengan Cinta Quran Foundation.</p>

            <h3 style="margin-top:24px">Pembangunan Pesantren Tunanetra Putri</h3>
            <p>Pada Desember 2024 dilakukan peletakan batu pertama pembangunan Pesantren Tahfidz Tunanetra Putri Pertama di Indonesia di Komplek Setiabudi Regency, Parongpong, Bandung Barat. Pembangunan ini merupakan hasil kolaborasi Pesantren Sam'an dengan Cinta Quran Foundation.</p>
        </div>
    `, user));
});

// Halaman Visi Misi
router.get('/visi-misi', (req, res) => {
    const user = getUserFromReq(req);
    res.send(page('Visi & Misi', `
        <div class="grid" style="grid-template-columns: 1fr">
            <div class="card" data-ornament="corner">
                <h2 class="qalam" style="color:var(--brand); text-align:center">Visi</h2>
                <div style="font-size:1.2rem; font-weight:600; text-align:center; padding:16px; line-height:1.6">
                    “Mewujudkan generasi tunanetra Qurani yang berilmu, mandiri, berdaya, dan bermakna dalam kehidupan sosial.”
                </div>
                <div class="hr"></div>
                <p style="text-align:center" class="muted">
                    Membangun pesantren yang berkualitas dan berkarakter dalam aspek:<br>
                    kemandirian, kesehatan, teknologi informasi, inklusivitas, dan penguasaan beberapa bahasa.
                </p>
            </div>

            <div class="card">
                <h2 class="qalam" style="color:var(--brand)">Misi</h2>
                <ol style="line-height:1.8; padding-left:20px; font-weight:500">
                    <li style="margin-bottom:8px">Menumbuhkan empati, semangat memberi, dan menjadi pribadi yang bermanfaat.</li>
                    <li style="margin-bottom:8px">Menanamkan nilai-nilai keislaman dan kecintaan terhadap Al-Qur’an.</li>
                    <li style="margin-bottom:8px">Mengembangkan potensi akademik, keterampilan hidup, dan kepemimpinan.</li>
                    <li>Menciptakan lingkungan yang inklusif, aksesibel, dan adaptif bagi seluruh santri.</li>
                </ol>
            </div>
        </div>
    `, user));
});

// Halaman Struktur Organisasi
router.get('/struktur-organisasi', (req, res) => {
    const user = getUserFromReq(req);
    res.send(page('Struktur Organisasi', `
        <div class="grid">
            <!-- Struktur Yayasan -->
            <div class="card">
                <h3 class="qalam" style="color:var(--brand); border-bottom:1px solid var(--line); padding-bottom:8px; margin-bottom:16px">Struktur Yayasan</h3>
                
                <div style="margin-bottom:16px">
                    <label>Penasihat</label>
                    <div>Ir. Edwin Dwidjajanto</div>
                </div>
                
                <div style="margin-bottom:16px">
                    <label>Pembina</label>
                    <ul style="margin:4px 0 0 20px; padding:0">
                        <li>Dr. Ridwan Effendi, M.Ag</li>
                        <li>Dani Nurakhman, S.Pd</li>
                    </ul>
                </div>

                <div style="margin-bottom:16px">
                    <label>Ketua</label>
                    <div>Zuhud Al Gifari, M.Pd.I</div>
                </div>

                <div style="margin-bottom:16px">
                    <label>Bendahara</label>
                    <div>Sandi Rahman</div>
                </div>

                <div>
                    <label>Sekretaris</label>
                    <div>Edi Suwanto, S.Pd</div>
                </div>
            </div>

            <!-- Struktur Pesantren -->
            <div class="card">
                <h3 class="qalam" style="color:var(--brand); border-bottom:1px solid var(--line); padding-bottom:8px; margin-bottom:16px">Struktur Pesantren</h3>

                <div style="margin-bottom:16px">
                    <label>Chairmen</label>
                    <ul style="margin:4px 0 0 20px; padding:0">
                        <li>Dr. Ridwan Effendi, M.Ag</li>
                        <li>Dani Nurakhman, S.Pd</li>
                    </ul>
                </div>

                <div style="margin-bottom:16px">
                    <label>Manager Finance & Administration</label>
                    <div><strong>Sandi Rahman</strong></div>
                    <div class="muted" style="font-size:0.9rem; margin-top:4px">Anggota:</div>
                    <ul style="margin:0 0 0 20px; padding:0; font-size:0.95rem">
                        <li>Padsah Kusaeri</li>
                        <li>Samsu Rizal</li>
                        <li>Niar Irawati</li>
                        <li>Solehudin, S.Pd</li>
                    </ul>
                </div>

                <div style="margin-bottom:16px">
                    <label>Manager Education</label>
                    <div><strong>Zuhud Al Gifari, M.Pd.I</strong></div>
                    <div class="muted" style="font-size:0.9rem; margin-top:4px">Anggota:</div>
                    <ul style="margin:0 0 0 20px; padding:0; font-size:0.95rem">
                        <li>Agus Purwanto</li>
                        <li>Samsu Hidayat, S.S</li>
                        <li>Abdullah Abdul Jawad, M. Hum</li>
                        <li>Dede Sukandar, M.Pd</li>
                        <li>Eka Agustina</li>
                        <li>Megawati Tanjung</li>
                    </ul>
                </div>

                <div>
                    <label>Manager Marketing & Entrepreneur</label>
                    <div><strong>Edi Suwanto, S.Pd</strong></div>
                    <div class="muted" style="font-size:0.9rem; margin-top:4px">Anggota:</div>
                    <ul style="margin:0 0 0 20px; padding:0; font-size:0.95rem">
                        <li>Yunita Rosa Aditya, S.T</li>
                        <li>Masrurohtul Mahfudzoh</li>
                        <li>Via Faradilla</li>
                        <li>Rahmat Ramdani</li>
                        <li>Fenna Fatharani</li>
                    </ul>
                </div>
            </div>
        </div>
    `, user));
});

module.exports = router;
