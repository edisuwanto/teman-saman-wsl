const mysql = require('mysql2/promise');
const { DB_HOST, DB_USER, DB_NAME } = require('./src/config/env');

async function run() {
  const conn = await mysql.createConnection({ host: DB_HOST, user: DB_USER, database: DB_NAME });
  try {
    const q = `INSERT INTO rapor_santri (id_santri, nama_santri, no_induk_santri, kelas, semester, tahun_ajaran, rata_rata_mapel, rata_rata_hafalan, status_rapor, created_by,
      nama_musyrif, nama_mudir, tanggal_rapor, total_hari_efektif, jumlah_hadir, jumlah_sakit, jumlah_izin, jumlah_alfa,
      sikap_spiritual, sikap_sosial, catatan_akhlak, target_hafalan, capaian_hafalan, total_hafalan_keseluruhan, catatan_hafalan,
      catatan_musyrif, catatan_mudir, keputusan, kelas_selanjutnya, peringkat, jumlah_siswa_kelas) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
    const [result] = await conn.query(q, [null, 'Test2', null, 'Mubaligin Awal', 'ganjil', '2024/2025', null, null, 'draft', 1, null, null, null, 0, 0, 0, 0, 0, null, null, null, null, null, null, null, null, null, 'belum_ditentukan', null, null, null]);
    const raporId = result.insertId;
    
    // Simulate frontend payload
    const mapel = [{nama: 'Aqidah', angka: 90, huruf: 'A', kkm: 70, capaian: ''}];
    const hafalan = [{juz: 'Juz 30', murotal: 80, kelancaran: 80, tajwid: 80, adab: 80}];
    const ekskul = [{nama: 'Pramuka', nilai: 'B', keterangan: ''}];
    const prestasi = [{nama: 'Juara 1', tingkat: 'Internal', peringkat: '1'}];

    for (const m of (mapel || [])) {
      if (!m.nama) continue;
      await conn.query('INSERT INTO rapor_santri_mapel (id_rapor,nama_mata_pelajaran,nilai_angka,nilai_huruf,kkm,capaian_kompetensi) VALUES (?,?,?,?,?,?)', [raporId, m.nama, m.angka, m.huruf || null, m.kkm || 70, m.capaian || null]);
    }
    for (const h of (hafalan || [])) {
      if (!h.juz) continue;
      const vals = [h.murotal, h.kelancaran, h.tajwid, h.adab].filter(v => v !== null && v !== undefined);
      const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) : null;
      await conn.query('INSERT INTO rapor_santri_hafalan (id_rapor,juz,murotal,kelancaran,tajwid,adab,rata_rata) VALUES (?,?,?,?,?,?,?)', [raporId, h.juz, h.murotal, h.kelancaran, h.tajwid, h.adab, avg]);
    }
    for (const e of (ekskul || [])) {
      if (!e.nama) continue;
      await conn.query('INSERT INTO rapor_santri_ekskul (id_rapor,nama_ekskul,nilai,keterangan) VALUES (?,?,?,?)', [raporId, e.nama, e.nilai || null, e.keterangan || null]);
    }
    for (const p of (prestasi || [])) {
      if (!p.nama) continue;
      await conn.query('INSERT INTO rapor_santri_prestasi (id_rapor,nama_prestasi,tingkat,peringkat) VALUES (?,?,?,?)', [raporId, p.nama, p.tingkat || null, p.peringkat || null]);
    }

    console.log('INSERT SUCCESS!');
  } catch (e) {
    console.error('ERROR:', e.message);
  } finally {
    conn.end();
  }
}
run();
