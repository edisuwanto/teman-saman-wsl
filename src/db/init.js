const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { DB_HOST, DB_PORT, DB_USER, DB_PASS, DB_NAME } = require('../config/env');
const { db, createPoolConnection } = require('./pool');

async function addColIfMissing(pool, table, columnName, columnDDL) {
  const [rows] = await pool.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=? LIMIT 1`,
    [DB_NAME, table, columnName]
  );
  if (rows.length === 0) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${columnName}\` ${columnDDL}`);
  }
}

async function addCommonCols(pool, table) {
  await addColIfMissing(pool, table, 'agama', 'VARCHAR(40) NULL');
  await addColIfMissing(pool, table, 'status_pernikahan', "ENUM('Belum Menikah','Menikah','Pernah Menikah') NULL");
  await addColIfMissing(pool, table, 'golongan_darah', "ENUM('A','B','AB','O') NULL");
  await addColIfMissing(pool, table, 'pekerjaan', 'VARCHAR(120) NULL');
  await addColIfMissing(pool, table, 'kode_pos', 'VARCHAR(10) NULL');
  await addColIfMissing(pool, table, 'pendidikan_terakhir', 'VARCHAR(60) NULL');
  await addColIfMissing(pool, table, 'nama_institusi', 'VARCHAR(160) NULL');
  await addColIfMissing(pool, table, 'keahlian', 'VARCHAR(160) NULL');
  await addColIfMissing(pool, table, 'facebook', 'VARCHAR(160) NULL');
  await addColIfMissing(pool, table, 'instagram', 'VARCHAR(160) NULL');
  await addColIfMissing(pool, table, 'tiktok', 'VARCHAR(160) NULL');
  await addColIfMissing(pool, table, 'youtube', 'VARCHAR(160) NULL');
};

async function initDatabase() {
  // 1. Create DB if not exists
  const root = await mysql.createConnection({
    host: DB_HOST, port: DB_PORT, user: DB_USER, password: DB_PASS, multipleStatements: true
  });
  await root.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
  await root.end();

  // 2. Initialize Pool
  const pool = await createPoolConnection();

  // 3. Define Tables & Migrations
  // roles + users
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name ENUM('admin','pengurus','santri','karyawan_asatidz','staff_admin','staff_hr') UNIQUE NOT NULL,
      guard_name VARCHAR(50) DEFAULT 'web'
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role_id INT NOT NULL,
      no_identitas VARCHAR(50) UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
    ) ENGINE=InnoDB;`);

  try {
    await pool.query(`
      ALTER TABLE roles
      MODIFY COLUMN name ENUM('admin','pengurus','santri','karyawan_asatidz','staff_admin','staff_hr')
      UNIQUE NOT NULL
    `);
  } catch (e) { }

  // Tentang
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tentang (
      id INT AUTO_INCREMENT PRIMARY KEY,
      kategori ENUM('sejarah','visi_misi','struktur_organisasi') NOT NULL,
      judul VARCHAR(200),
      deskripsi TEXT,
      file_path VARCHAR(255),
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`);

  // Jadwal Pelajaran
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jadwal_pelajaran (
      id INT AUTO_INCREMENT PRIMARY KEY,
      hari ENUM('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'),
      jam_mulai TIME,
      jam_selesai TIME,
      mata_pelajaran VARCHAR(120),
      kelas ENUM('idad','mubaligin','takhossus'),
      semester ENUM('ganjil','genap'),
      tahun_ajaran VARCHAR(20),
      pengajar VARCHAR(120) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;
  `);
  try {
    await pool.query(`ALTER TABLE jadwal_pelajaran ADD COLUMN pengajar VARCHAR(120) NULL`);
  } catch (e) { }

  try {
    // Update kelas to VARCHAR to support "Takhosus Awal", "Mubaligin Akhir", etc.
    await pool.query(`ALTER TABLE jadwal_pelajaran MODIFY COLUMN kelas VARCHAR(100)`);
  } catch (e) { }

  // Progress Santri
  await pool.query(`
    CREATE TABLE IF NOT EXISTS progress_santri (
      id INT AUTO_INCREMENT PRIMARY KEY,
      santri_id INT NULL,
      nama_santri VARCHAR(120),
      bulan DATE,
      tahun INT NULL,
      kelas VARCHAR(100) NULL,
      semester ENUM('ganjil','genap') NULL,
      bulan_nama ENUM('Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember') NULL,
      jumlah_jiyadah INT DEFAULT 0,
      jumlah_murojaah INT DEFAULT 0,
      jumlah_hafalan_quran INT DEFAULT 0,
      jumlah_murojaah_hadits INT DEFAULT 0,
      jumlah_hafalan_hadits INT DEFAULT 0,
      pembimbing VARCHAR(120),
      deskripsi TEXT,
      file_path VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;
  `);

  try {
    await addColIfMissing(pool, 'progress_santri', 'tahun', 'INT NULL AFTER bulan');
    // Modify kelas to VARCHAR if it was ENUM
    try { await pool.query(`ALTER TABLE progress_santri MODIFY COLUMN kelas VARCHAR(100) NULL`); } catch (e) { }

    await addColIfMissing(pool, 'progress_santri', 'semester', "ENUM('ganjil','genap') NULL");
    await addColIfMissing(pool, 'progress_santri', 'bulan_nama', "ENUM('Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember') NULL");
    await addColIfMissing(pool, 'progress_santri', 'jumlah_jiyadah', 'INT DEFAULT 0');
    await addColIfMissing(pool, 'progress_santri', 'jumlah_murojaah', 'INT DEFAULT 0');
    await addColIfMissing(pool, 'progress_santri', 'jumlah_hafalan_quran', 'INT DEFAULT 0');
    await addColIfMissing(pool, 'progress_santri', 'jumlah_murojaah_hadits', 'INT DEFAULT 0');
    await addColIfMissing(pool, 'progress_santri', 'jumlah_hafalan_hadits', 'INT DEFAULT 0');
    await addColIfMissing(pool, 'progress_santri', 'pembimbing', 'VARCHAR(120) NULL');
    await addColIfMissing(pool, 'progress_santri', 'no_induk', 'VARCHAR(50) NULL');

    // Backfill logic
    await pool.query(`UPDATE progress_santri SET tahun = YEAR(bulan) WHERE tahun IS NULL AND bulan IS NOT NULL`);
    await pool.query(`UPDATE progress_santri SET jumlah_hafalan_quran = COALESCE(jumlah_jiyadah,0) + COALESCE(jumlah_murojaah,0) WHERE (jumlah_hafalan_quran IS NULL OR jumlah_hafalan_quran = 0)`);
  } catch (e) {
    console.warn('Migrasi progress_santri warning:', e.message);
  }

  // --- RAPOR SANTRI ---
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rapor_santri (
      id_rapor INT AUTO_INCREMENT PRIMARY KEY,
      id_santri INT NULL,
      nama_santri VARCHAR(120) NOT NULL,
      no_induk_santri VARCHAR(50) NULL,
      kelas VARCHAR(100) NULL,
      semester ENUM('ganjil','genap') NOT NULL,
      tahun_ajaran VARCHAR(20) NOT NULL,
      rata_rata_mapel DECIMAL(5,2) NULL,
      rata_rata_hafalan DECIMAL(5,2) NULL,
      status_rapor ENUM('draft','tersimpan','terkirim') DEFAULT 'draft',
      created_by INT NULL,
      updated_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_rapor_santri (id_santri, semester, tahun_ajaran)
    ) ENGINE=InnoDB;
  `);

  try {
    await pool.query(`ALTER TABLE rapor_santri RENAME COLUMN id TO id_rapor`);
    await pool.query(`ALTER TABLE rapor_santri RENAME COLUMN santri_id TO id_santri`);
    await pool.query(`ALTER TABLE rapor_santri RENAME COLUMN no_induk TO no_induk_santri`);
    await pool.query(`ALTER TABLE rapor_santri RENAME COLUMN status TO status_rapor`);
    await addColIfMissing(pool, 'rapor_santri', 'updated_by', 'INT NULL');
  } catch (e) { }

  // --- Rapor Santri: New columns (kehadiran, sikap, hafalan summary, info, catatan, keputusan) ---
  await addColIfMissing(pool, 'rapor_santri', 'total_hari_efektif', 'INT DEFAULT 0');
  await addColIfMissing(pool, 'rapor_santri', 'jumlah_hadir', 'INT DEFAULT 0');
  await addColIfMissing(pool, 'rapor_santri', 'jumlah_sakit', 'INT DEFAULT 0');
  await addColIfMissing(pool, 'rapor_santri', 'jumlah_izin', 'INT DEFAULT 0');
  await addColIfMissing(pool, 'rapor_santri', 'jumlah_alfa', 'INT DEFAULT 0');
  await addColIfMissing(pool, 'rapor_santri', 'sikap_spiritual', "ENUM('A','B','C','D') NULL");
  await addColIfMissing(pool, 'rapor_santri', 'sikap_sosial', "ENUM('A','B','C','D') NULL");
  await addColIfMissing(pool, 'rapor_santri', 'catatan_akhlak', 'TEXT NULL');
  await addColIfMissing(pool, 'rapor_santri', 'target_hafalan', 'VARCHAR(100) NULL');
  await addColIfMissing(pool, 'rapor_santri', 'capaian_hafalan', 'VARCHAR(100) NULL');
  await addColIfMissing(pool, 'rapor_santri', 'total_hafalan_keseluruhan', 'VARCHAR(100) NULL');
  await addColIfMissing(pool, 'rapor_santri', 'catatan_hafalan', 'TEXT NULL');
  await addColIfMissing(pool, 'rapor_santri', 'nama_musyrif', 'VARCHAR(120) NULL');
  await addColIfMissing(pool, 'rapor_santri', 'nama_mudir', 'VARCHAR(120) NULL');
  await addColIfMissing(pool, 'rapor_santri', 'tanggal_rapor', 'DATE NULL');
  await addColIfMissing(pool, 'rapor_santri', 'catatan_musyrif', 'TEXT NULL');
  await addColIfMissing(pool, 'rapor_santri', 'catatan_mudir', 'TEXT NULL');
  await addColIfMissing(pool, 'rapor_santri', 'keputusan', "ENUM('naik_kelas','tetap_di_kelas','lulus','belum_ditentukan') DEFAULT 'belum_ditentukan'");
  await addColIfMissing(pool, 'rapor_santri', 'kelas_selanjutnya', 'VARCHAR(100) NULL');
  await addColIfMissing(pool, 'rapor_santri', 'peringkat', 'INT NULL');
  await addColIfMissing(pool, 'rapor_santri', 'jumlah_siswa_kelas', 'INT NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS rapor_santri_mapel (
      id INT AUTO_INCREMENT PRIMARY KEY,
      id_rapor INT NOT NULL,
      nama_mata_pelajaran VARCHAR(120) NOT NULL,
      nilai_angka INT NULL,
      nilai_huruf VARCHAR(5) NULL,
      kkm INT DEFAULT 70,
      capaian_kompetensi TEXT NULL,
      CONSTRAINT fk_rapor_mapel FOREIGN KEY (id_rapor) REFERENCES rapor_santri(id_rapor) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `);

  try {
    await pool.query(`ALTER TABLE rapor_santri_mapel RENAME COLUMN rapor_id TO id_rapor`);
    await pool.query(`ALTER TABLE rapor_santri_mapel RENAME COLUMN nama_mapel TO nama_mata_pelajaran`);
  } catch (e) { }
  await addColIfMissing(pool, 'rapor_santri_mapel', 'kkm', 'INT DEFAULT 70');
  await addColIfMissing(pool, 'rapor_santri_mapel', 'capaian_kompetensi', 'TEXT NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS rapor_santri_hafalan (
      id INT AUTO_INCREMENT PRIMARY KEY,
      id_rapor INT NOT NULL,
      juz VARCHAR(10) NOT NULL,
      murotal INT NULL,
      kelancaran INT NULL,
      tajwid INT NULL,
      adab INT NULL,
      rata_rata DECIMAL(5,2) NULL,
      CONSTRAINT fk_rapor_hafalan FOREIGN KEY (id_rapor) REFERENCES rapor_santri(id_rapor) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `);

  try {
    await pool.query(`ALTER TABLE rapor_santri_hafalan RENAME COLUMN rapor_id TO id_rapor`);
  } catch (e) { }

  // --- Rapor Santri: Ekstrakurikuler ---
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rapor_santri_ekskul (
      id INT AUTO_INCREMENT PRIMARY KEY,
      id_rapor INT NOT NULL,
      nama_ekskul VARCHAR(120) NOT NULL,
      nilai VARCHAR(20) NULL,
      keterangan VARCHAR(255) NULL,
      CONSTRAINT fk_rapor_ekskul FOREIGN KEY (id_rapor) REFERENCES rapor_santri(id_rapor) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `);

  // --- Rapor Santri: Prestasi ---
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rapor_santri_prestasi (
      id INT AUTO_INCREMENT PRIMARY KEY,
      id_rapor INT NOT NULL,
      nama_prestasi VARCHAR(200) NOT NULL,
      tingkat VARCHAR(50) NULL,
      peringkat VARCHAR(50) NULL,
      CONSTRAINT fk_rapor_prestasi FOREIGN KEY (id_rapor) REFERENCES rapor_santri(id_rapor) ON DELETE CASCADE
    ) ENGINE=InnoDB;
  `);

  // Data Human Resources
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pengurus (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL, no_identitas VARCHAR(50) UNIQUE, nama VARCHAR(120),
      no_kontak VARCHAR(60), email VARCHAR(120), alamat VARCHAR(255),
      jenis_kelamin VARCHAR(10), tempat_lahir VARCHAR(80), tanggal_lahir DATE,
      provinsi VARCHAR(80), kota_kabupaten VARCHAR(80), kecamatan VARCHAR(80), kelurahan VARCHAR(80),
      jabatan VARCHAR(120), keterangan VARCHAR(255)
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS karyawan_asatidz (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL, no_identitas VARCHAR(50) UNIQUE, nama VARCHAR(120),
      no_kontak VARCHAR(60), email VARCHAR(120), alamat VARCHAR(255),
      jenis_kelamin VARCHAR(10), tempat_lahir VARCHAR(80), tanggal_lahir DATE,
      provinsi VARCHAR(80), kota_kabupaten VARCHAR(80), kecamatan VARCHAR(80), kelurahan VARCHAR(80),
      jabatan VARCHAR(120), bidang VARCHAR(120)
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS santri (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL, no_identitas VARCHAR(50) UNIQUE, nama VARCHAR(120),
      no_kontak VARCHAR(60), email VARCHAR(120), alamat VARCHAR(255),
      jenis_kelamin VARCHAR(10), tempat_lahir VARCHAR(80), tanggal_lahir DATE,
      provinsi VARCHAR(80), kota_kabupaten VARCHAR(80), kecamatan VARCHAR(80), kelurahan VARCHAR(80),
      angkatan VARCHAR(20), kelas VARCHAR(40)
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS alumni (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL, no_identitas VARCHAR(50) UNIQUE, nama VARCHAR(120),
      no_kontak VARCHAR(60), email VARCHAR(120), alamat VARCHAR(255),
      jenis_kelamin VARCHAR(10), tempat_lahir VARCHAR(80), tanggal_lahir DATE,
      provinsi VARCHAR(80), kota_kabupaten VARCHAR(80), kecamatan VARCHAR(80), kelurahan VARCHAR(80),
      tahun_lulus VARCHAR(10), pekerjaan VARCHAR(120), angkatan VARCHAR(20)
    ) ENGINE=InnoDB;`);

  await addColIfMissing(pool, 'alumni', 'angkatan', 'VARCHAR(20) NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS keluarga_saman (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL, no_identitas VARCHAR(50) UNIQUE, nama VARCHAR(120),
      no_kontak VARCHAR(60), email VARCHAR(120), alamat VARCHAR(255),
      jenis_kelamin VARCHAR(10), tempat_lahir VARCHAR(80), tanggal_lahir DATE,
      provinsi VARCHAR(80), kota_kabupaten VARCHAR(80), kecamatan VARCHAR(80), kelurahan VARCHAR(80),
      hubungan VARCHAR(60)
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS donatur (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL, no_identitas VARCHAR(50) UNIQUE, nama VARCHAR(120),
      no_kontak VARCHAR(60), email VARCHAR(120), alamat VARCHAR(255),
      jenis_kelamin VARCHAR(10), tempat_lahir VARCHAR(80), tanggal_lahir DATE,
      provinsi VARCHAR(80), kota_kabupaten VARCHAR(80), kecamatan VARCHAR(80), kelurahan VARCHAR(80),
      kategori ENUM('orang_tua_asuh','umum')
    ) ENGINE=InnoDB;`);

  // Migrations for Common Cols
  const personTables = ['pengurus', 'karyawan_asatidz', 'santri', 'alumni', 'keluarga_saman', 'donatur'];
  for (const t of personTables) {
    await addCommonCols(pool, t);

    // Migration: Update status_pernikahan ENUM 'Cerai' -> 'Pernah Menikah'
    try {
      await pool.query(`ALTER TABLE ${t} MODIFY COLUMN status_pernikahan ENUM('Belum Menikah','Menikah','Cerai','Pernah Menikah') NULL`);
      await pool.query(`UPDATE ${t} SET status_pernikahan = 'Pernah Menikah' WHERE status_pernikahan = 'Cerai'`);
      await pool.query(`ALTER TABLE ${t} MODIFY COLUMN status_pernikahan ENUM('Belum Menikah','Menikah','Pernah Menikah') NULL`);
    } catch (e) { }

    // Migration: Update jenis_kelamin 'L'/'P' -> 'Laki-laki'/'Perempuan'
    try {
      await pool.query(`ALTER TABLE ${t} MODIFY COLUMN jenis_kelamin VARCHAR(20) NULL`);
      await pool.query(`UPDATE ${t} SET jenis_kelamin = 'Laki-laki' WHERE jenis_kelamin = 'L'`);
      await pool.query(`UPDATE ${t} SET jenis_kelamin = 'Perempuan' WHERE jenis_kelamin = 'P'`);
    } catch (e) { }
  }

  // Keuangan
  // Migrate old table name if exists
  const [koperasiExists] = await pool.query(`SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='koperasi'`);
  if (koperasiExists[0].cnt > 0) {
    const [smartExists] = await pool.query(`SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='smart'`);
    if (smartExists[0].cnt === 0) {
      await pool.query(`RENAME TABLE koperasi TO smart`);
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS smart (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tanggal DATE, bulan VARCHAR(20), jumlah_uang DECIMAL(14,2) DEFAULT 0,
      pemasukan DECIMAL(14,2) DEFAULT 0, pengeluaran DECIMAL(14,2) DEFAULT 0,
      total_uang_kas DECIMAL(14,2) DEFAULT 0, jumlah_uang_kas_per_tahun DECIMAL(14,2) DEFAULT 0,
      keterangan VARCHAR(255)
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS coffee_shop (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tanggal DATE, bulan VARCHAR(20), jumlah_uang DECIMAL(14,2) DEFAULT 0,
      pemasukan DECIMAL(14,2) DEFAULT 0, pengeluaran DECIMAL(14,2) DEFAULT 0,
      total_uang_kas DECIMAL(14,2) DEFAULT 0, jumlah_uang_kas_per_tahun DECIMAL(14,2) DEFAULT 0,
      keterangan VARCHAR(255)
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS pesantren_keuangan (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nama_transaksi VARCHAR(160),
      jenis ENUM('pemasukan','pengeluaran'),
      jumlah DECIMAL(14,2), tanggal DATE, keterangan VARCHAR(255)
    ) ENGINE=InnoDB;`);

  // Gudang & Inventaris
  await pool.query(`
    CREATE TABLE IF NOT EXISTS stok_gudang (
      id INT AUTO_INCREMENT PRIMARY KEY,
      kategori ENUM('pondok_ikhwan','pondok_akhwat'),
      nama_barang VARCHAR(160), jumlah INT DEFAULT 0, satuan VARCHAR(40),
      kondisi ENUM('baik','rusak') DEFAULT 'baik',
      bulan VARCHAR(20), deskripsi VARCHAR(255), tanggal_update DATE
    ) ENGINE=InnoDB;`);

  await addColIfMissing(pool, 'stok_gudang', 'lokasi', 'VARCHAR(160) NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gudang_penerimaan (
      id INT AUTO_INCREMENT PRIMARY KEY,
      kategori ENUM('pondok_ikhwan','pondok_akhwat') NOT NULL,
      tanggal_penerimaan DATE,
      pengirim_pemasok VARCHAR(160),
      nama_barang VARCHAR(160) NOT NULL,
      jumlah_diterima INT DEFAULT 0,
      satuan_barang VARCHAR(40),
      kondisi_barang ENUM('baik','rusak','habis pakai') DEFAULT 'baik',
      tanggal_kadaluarsa DATE NULL,
      lokasi_penyimpanan VARCHAR(160),
      petugas_penerima VARCHAR(120),
      keterangan VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gudang_pengeluaran (
      id INT AUTO_INCREMENT PRIMARY KEY,
      kategori ENUM('pondok_ikhwan','pondok_akhwat') NOT NULL,
      tanggal_pengeluaran DATE,
      nama_barang VARCHAR(160) NOT NULL,
      jumlah_barang INT DEFAULT 0,
      satuan_barang VARCHAR(40),
      petugas_pengeluar VARCHAR(120),
      penerima_barang VARCHAR(160),
      keterangan VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS inventaris_aset (
      id INT AUTO_INCREMENT PRIMARY KEY,
      kode_barang VARCHAR(60) UNIQUE,
      nama_aset VARCHAR(160), merek VARCHAR(120), tahun INT,
      asal_perolehan VARCHAR(120), jumlah INT DEFAULT 0,
      kondisi ENUM('baik','rusak') DEFAULT 'baik',
      lokasi VARCHAR(160), keterangan VARCHAR(255),
      tanggal_input DATE
    ) ENGINE=InnoDB;`);

  // Lain-lain
  await pool.query(`
    CREATE TABLE IF NOT EXISTS kritik_saran (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nama VARCHAR(120), kontak VARCHAR(120), isi TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS kontak (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alamat VARCHAR(255), email VARCHAR(120), no_hp VARCHAR(60), maps_url VARCHAR(255), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS presensi (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT, nama VARCHAR(120), jabatan VARCHAR(120), tanggal DATE, bulan VARCHAR(20), tahun INT,
      waktu_masuk TIME, waktu_pulang TIME, mata_pelajaran VARCHAR(120), halaqoh VARCHAR(120),
      mode ENUM('online','offline','hybrid'), keterangan VARCHAR(255),
      kehadiran ENUM('Hadir','Izin','Sakit','Cuti') DEFAULT 'Hadir'
    ) ENGINE=InnoDB;`);

  await addColIfMissing(pool, 'presensi', 'kehadiran', "ENUM('Hadir','Izin','Sakit','Cuti') DEFAULT 'Hadir'");
  try {
    await pool.query(`ALTER TABLE presensi MODIFY COLUMN mode ENUM('online','offline','hybrid')`);
  } catch (e) { }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tamu (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nama VARCHAR(120), tujuan VARCHAR(160), kontak VARCHAR(120), tanggal_kunjungan DATE, keterangan VARCHAR(255)
    ) ENGINE=InnoDB;`);

  await addColIfMissing(pool, 'tamu', 'keterangan', 'VARCHAR(255) NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS donasi_beranda (
      id INT AUTO_INCREMENT PRIMARY KEY,
      no_identitas VARCHAR(50) UNIQUE, nama_donatur VARCHAR(120), kontak VARCHAR(120),
      jenis ENUM('uang','barang','uang_barang'), metode ENUM('cash','transfer'),
      penerima VARCHAR(120), bank_tujuan ENUM('BSI','Mandiri','BCA'), keterangan VARCHAR(255)
    ) ENGINE=InnoDB;`);

  // Migration: add 'uang_barang' to jenis ENUM for existing tables
  try {
    await pool.query(`ALTER TABLE donasi_beranda MODIFY COLUMN jenis ENUM('uang','barang','uang_barang')`);
  } catch (e) { }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS agenda_bulan (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tanggal_event DATE, 
      jam_mulai TIME, jam_selesai TIME,
      acara VARCHAR(160), lokasi VARCHAR(160), penyelenggara VARCHAR(160), pendamping VARCHAR(160)
    ) ENGINE=InnoDB;`);

  await addColIfMissing(pool, 'agenda_bulan', 'jam_mulai', 'TIME NULL');
  await addColIfMissing(pool, 'agenda_bulan', 'jam_selesai', 'TIME NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS izin_penelitian (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nama_lengkap VARCHAR(160), lembaga VARCHAR(160), alamat_lembaga TEXT,
      no_kontak_peneliti VARCHAR(120), email_resmi_lembaga VARCHAR(160), status_jabatan VARCHAR(160),
      judul_penelitian VARCHAR(255), tujuan_penelitian TEXT,
      bidang_kajian ENUM('Pendidikan','Psikologi','Sosial','Teknologi','Lainnya'),
      subjek_penelitian VARCHAR(255), kepentingan_penelitian ENUM('Tugas akhir','Tugas kuliah','Perlombaan','Survei','Lainnya'),
      jenis_laporan VARCHAR(255),
      persetujuan_rahasia BOOLEAN, persetujuan_tidak_menyalahgunakan BOOLEAN, persetujuan_salinan BOOLEAN, persetujuan_jadwal BOOLEAN, persetujuan_sop BOOLEAN,
      file_surat_permohonan VARCHAR(255), file_berkas_lain VARCHAR(255),
      tanggal_pengajuan DATE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`);

  // Ensure kritik_saran table exists
  await pool.query(`
    CREATE TABLE IF NOT EXISTS kritik_saran (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nama VARCHAR(120), kontak VARCHAR(120), isi TEXT,
      is_read BOOLEAN DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB;`);

  // Migration: add is_read column for inbox tracking
  await addColIfMissing(pool, 'izin_penelitian', 'is_read', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addColIfMissing(pool, 'kritik_saran', 'is_read', 'TINYINT(1) NOT NULL DEFAULT 0');
  // Backfill any NULLs
  await pool.query(`UPDATE izin_penelitian SET is_read = 0 WHERE is_read IS NULL`);
  await pool.query(`UPDATE kritik_saran SET is_read = 0 WHERE is_read IS NULL`);

  // Seeding
  const [rc] = await pool.query(`SELECT COUNT(*) c FROM roles`);
  if (rc[0].c === 0) {
    await pool.query(`INSERT INTO roles (name) VALUES ('admin'),('pengurus'),('santri'),('karyawan_asatidz'),('staff_admin'),('staff_hr')`);
  } else {
    await pool.query(`INSERT IGNORE INTO roles (name) VALUES ('staff_hr')`);
  }

  const [[adminRole]] = await pool.query(`SELECT id FROM roles WHERE name='admin'`);
  const [exists] = await pool.query(`SELECT id FROM users WHERE role_id=? LIMIT 1`, [adminRole.id]);
  if (exists.length === 0) {
    const hash = await bcrypt.hash('teknologi2025', 12);
    await pool.query(
      `INSERT INTO users (name, email, password, role_id, no_identitas) VALUES (?,?,?,?,?)`,
      ["Admin Sam'an", "admin@saman.local", hash, adminRole.id, "ADM-0001"]
    );
    console.log('Seeded admin: admin@saman.local / teknologi2025');
  }

  console.log('Database initialization & migration complete.');
}

module.exports = { initDatabase, addColIfMissing, addCommonCols };

// Eksekusi otomatis jika file dijalankan langsung dari terminal (node src/db/init.js)
if (require.main === module) {
  initDatabase()
    .then(() => {
      console.log('Inisialisasi selesai. Aplikasi siap digunakan!');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Terjadi kesalahan saat inisialisasi database:', err);
      process.exit(1);
    });
}
