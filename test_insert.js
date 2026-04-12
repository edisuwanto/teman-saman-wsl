const mysql = require('mysql2/promise');
const { DB_HOST, DB_USER, DB_NAME } = require('./src/config/env');

async function run() {
  const conn = await mysql.createConnection({ host: DB_HOST, user: DB_USER, database: DB_NAME });
  try {
    const q = `INSERT INTO rapor_santri (id_santri, nama_santri, no_induk_santri, kelas, semester, tahun_ajaran, rata_rata_mapel, rata_rata_hafalan, status_rapor, created_by,
      nama_musyrif, nama_mudir, tanggal_rapor, total_hari_efektif, jumlah_hadir, jumlah_sakit, jumlah_izin, jumlah_alfa,
      sikap_spiritual, sikap_sosial, catatan_akhlak, target_hafalan, capaian_hafalan, total_hafalan_keseluruhan, catatan_hafalan,
      catatan_musyrif, catatan_mudir, keputusan, kelas_selanjutnya, peringkat, jumlah_siswa_kelas) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
    await conn.query(q, [null, 'Test', null, 'Mubaligin Awal', 'ganjil', '2024/2025', null, null, 'draft', 1, null, null, null, 0, 0, 0, 0, 0, null, null, null, null, null, null, null, null, null, 'belum_ditentukan', null, null, null]);
    console.log('INSERT SUCCESS!');
  } catch (e) {
    console.error('ERROR:', e.message);
  } finally {
    conn.end();
  }
}
run();
