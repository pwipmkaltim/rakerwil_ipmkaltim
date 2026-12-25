/**
 * Backend Rakerwil PW IPM Kalimantan Timur
 * Google Apps Script yang terikat (bound) ke Google Sheets.
 *
 * Cara pasang ada di README.md bagian "Setup Backend".
 *
 * PENTING: password admin TIDAK ditulis di file ini.
 * Atur lewat Project Settings > Script Properties:
 *   ADMIN_PASSWORD_1  password Operator 1 (kalau kosong, memakai ADMIN_PASSWORD lama)
 *   ADMIN_PASSWORD_2  password Operator 2
 */

/* =====================================================================
 * PENGATURAN ACARA — UBAH BAGIAN INI SAJA
 * ===================================================================== */
const CONFIG = {
  NAMA_ACARA: 'Rapat Kerja Wilayah',
  PENYELENGGARA: 'Pimpinan Wilayah Ikatan Pelajar Muhammadiyah Kalimantan Timur',

  // Sumbangan Wajib Organisasi, sekali per pimpinan.
  // Tulis angka saja tanpa titik. Contoh: 200000
  SWO: 200000,

  // Rekening tujuan transfer
  BANK: 'Bank Syariah Nasional (BSN)',
  NO_REKENING: '2005783409',
  ATAS_NAMA: 'PW IKATAN PELAJAR MUHAMMADIYAH KALTIM',

  // Kalimat yang muncul kalau memilih bayar di tempat
  BATAS_BAYAR_OFFLINE: 'Paling lambat saat registrasi ulang di hari pelaksanaan.',

  // Daftar asal pimpinan (muncul di dropdown form)
  PIMPINAN: [
    'PD IPM Samarinda',
    'PD IPM Balikpapan',
    'PD IPM Bontang',
    'PD IPM Penajam Paser Utara',
    'PD IPM Paser',
    'PD IPM Berau',
    'PD IPM Kutai Kartanegara',
    'PD IPM Kutai Timur'
  ],

  // Pilihan khusus uji coba. Muncul di form hanya kalau dinyalakan dari
  // halaman admin. Boleh didaftarkan berkali-kali, datanya bisa dihapus
  // sekaligus dari halaman admin.
  PIMPINAN_UJI: 'Uji Coba (Testing)',

  // Agenda/program kerja yang butuh tuan rumah, untuk halaman tuan-rumah/.
  // id jangan diubah setelah pemilihan dimulai (dipakai untuk menyimpan pilihan).
  AGENDA: [
    { id: 'A1', nama: 'Sekolah Literasi', bidang: 'Bidang Pengkajian Ilmu Pengetahuan (PIP)' },
    { id: 'A2', nama: "Pelatihan Da'i Pelajar Muhammadiyah III", bidang: 'Bidang Kajian Dakwah Islam (KDI)' },
    { id: 'A3', nama: 'Sekolah Advokasi', bidang: 'Bidang Advokasi dan Kebijakan Publik (AKP)' },
    { id: 'A4', nama: 'Konferensi Pimpinan Wilayah', bidang: 'Bidang Organisasi (BIDOR)' },
    { id: 'A5', nama: 'Musyawarah Wilayah', bidang: 'Bidang Organisasi (BIDOR)' },
    { id: 'A6', nama: 'Pelatihan Fasilitator Pendamping 2 Batch 1', bidang: 'Bidang Perkaderan (BIDER)' },
    { id: 'A7', nama: 'Pelatihan Fasilitator Pendamping 2 Batch 2', bidang: 'Bidang Perkaderan (BIDER)' },
    { id: 'A8', nama: 'Pelatihan Kader Taruna Melati Utama (PKTMU)', bidang: 'Bidang Perkaderan (BIDER)' }
  ],

  MAKS_PESERTA: 30,  // batas jumlah peserta per pimpinan
  MAKS_PESERTA_PENUH: 3, // peserta penuh (punya hak suara di forum) per pimpinan, sisanya penggembira
  MAKS_FILE_MB: 5,   // batas ukuran satu file upload

  // ID folder Google Drive untuk simpan berkas. Kosongkan = dibuat otomatis.
  FOLDER_ID: '',

  // true = berkas bisa dibuka siapa pun yang punya link
  // (biar panitia meja registrasi bisa lihat tanpa minta akses).
  BERKAS_BISA_DIBUKA_DENGAN_LINK: true,

  ZONA_WAKTU: 'Asia/Makassar' // WITA
};
/* ===================================================================== */

const SHEET_DAFTAR = 'Pendaftaran';
const SHEET_PESERTA = 'Peserta';
const SHEET_PILIH = 'Pemilihan Tuan Rumah';
const HEAD_PILIH = ['Waktu Kirim', 'Asal Pimpinan', 'Jumlah Pilihan', 'Pilihan (sesuai urutan)', 'ID Agenda'];
const T = { WAKTU: 0, PIMPINAN: 1, JUMLAH: 2, TEKS: 3, ID: 4 };

const HEAD_DAFTAR = [
  'ID Pendaftaran', 'Waktu Daftar', 'Asal Pimpinan', 'Nama Pengisi', 'No. WA Pengisi',
  'Jumlah Peserta', 'SWO', 'Metode Bayar', 'Status Bayar',
  'Surat Mandat', 'Bukti Transfer', 'Waktu Lunas'
];
// Posisi kolom sheet Pendaftaran (mulai 0)
const D = {
  ID: 0, WAKTU: 1, PIMPINAN: 2, PENGISI: 3, WA: 4, JUMLAH: 5, SWO: 6,
  METODE: 7, STATUS: 8, MANDAT: 9, BUKTI: 10, LUNAS: 11
};

const HEAD_PESERTA = [
  'ID Peserta', 'ID Pendaftaran', 'Nama', 'Asal Pimpinan', 'Status KTA', 'KTA',
  'Status Hadir', 'Waktu Hadir', 'Cara Absen', 'ID Perangkat',
  'Foto Absen', 'Lokasi Absen', 'Alamat Absen',
  'Status Peserta', 'Ditandai Oleh'
];
// Posisi kolom sheet Peserta (mulai 0)
const P = {
  ID: 0, ID_DAFTAR: 1, NAMA: 2, PIMPINAN: 3, STATUS_KTA: 4, KTA: 5,
  HADIR: 6, WAKTU_HADIR: 7, CARA: 8, DEVICE: 9,
  FOTO: 10, LOKASI: 11, ALAMAT: 12,
  PERAN: 13, PERAN_OLEH: 14
};
const PENUH = 'Peserta Penuh';
const PENGGEMBIRA = 'Penggembira';
const KOSONG_ABSEN = ['Belum Hadir', '', '', '', '', '', '']; // Status Hadir s.d. Alamat Absen

const STATUS_BAYAR = ['Belum Bayar', 'Menunggu Verifikasi', 'Lunas'];

// Jenis berkas: format yang diterima dan aturan nama file
const BERKAS = {
  mandat: { tipe: { 'application/pdf': '.pdf' }, pesan: 'Surat mandat harus berformat PDF.' },
  bukti: { tipe: TIPE_GAMBAR_PDF_(), pesan: 'Format bukti bayar harus PDF, JPG, PNG, WEBP, atau HEIC.' },
  kta: { tipe: TIPE_GAMBAR_PDF_(), pesan: 'Format KTA harus PDF, JPG, PNG, WEBP, atau HEIC.' },
  selfie: { tipe: { 'image/jpeg': '.jpg' }, pesan: 'Foto absen tidak valid, ambil ulang.' }
};

function TIPE_GAMBAR_PDF_() {
  return {
    'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png',
    'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif'
  };
}

const ACTIONS = {
  config: config_,
  unggah: unggah_,
  daftar: daftar_,
  absenNama: absenNama_,
  tuanRumah: tuanRumah_,
  kirimTuanRumah: kirimTuanRumah_,
  resetTuanRumah: resetTuanRumah_,
  absen: absen_,
  operator: operatorStatus_,
  login: function (p) { return { operator: p._op }; },
  setModeUji: setModeUji_,
  setPenuh: setPenuh_,
  hapusUji: hapusUji_,
  logout: logout_,
  adminData: adminData_,
  setAbsen: setAbsen_,
  setBayar: setBayar_,
  absenManual: absenManual_
};
const ADMIN_ACTIONS = ['login', 'logout', 'adminData', 'setAbsen', 'setBayar', 'absenManual', 'setModeUji', 'hapusUji', 'setPenuh', 'resetTuanRumah'];
const JUMLAH_OPERATOR = 2;
const OPERATOR_AKTIF_DETIK = 45; // dianggap aktif kalau ada kegiatan dalam 45 detik terakhir (halaman admin lapor tiap 20 detik)

/* ---------- Entry point ---------- */

function doGet(e) {
  return handle_(Object.assign({ action: 'config' }, (e && e.parameter) || {}));
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: 'Format permintaan tidak valid.' });
  }
  return handle_(body);
}

function handle_(p) {
  try {
    const fn = ACTIONS[p.action];
    if (!fn) throw new Error('Aksi tidak dikenal.');
    if (ADMIN_ACTIONS.indexOf(p.action) > -1) {
      p._op = cekAdmin_(p.operator, p.password);
      if (p.action !== 'logout') tandaiAktif_(p._op);
    }
    return out_({ ok: true, data: fn(p) });
  } catch (err) {
    return out_({ ok: false, error: err.message });
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Jalankan sekali dari editor untuk membuat sheet, folder, dan memberi izin.
 * Kalau ada sheet versi lama (kolomnya beda), sheet itu diganti nama jadi
 * "... (lama)" dan sheet baru dibuat.
 */
function setup() {
  [[SHEET_DAFTAR, HEAD_DAFTAR], [SHEET_PESERTA, HEAD_PESERTA], [SHEET_PILIH, HEAD_PILIH]].forEach(function (x) {
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName(x[0]);
    if (sh && !headerCocok_(sh, x[1]) && !tambahKolom_(sh, x[1])) {
      sh.setName(x[0] + ' (lama ' + Utilities.formatDate(new Date(), CONFIG.ZONA_WAKTU, 'dd-MM HH.mm') + ')');
    }
    sheet_(x[0], x[1]);
  });
  const f = folder_();
  Logger.log('Siap. Folder berkas: ' + f.getUrl());
}

/* ---------- Publik ---------- */

function config_() {
  const terdaftar = rows_(SHEET_DAFTAR, HEAD_DAFTAR).map(function (r) { return r[D.PIMPINAN]; });
  return {
    namaAcara: CONFIG.NAMA_ACARA,
    penyelenggara: CONFIG.PENYELENGGARA,
    swo: Number(CONFIG.SWO) || 0,
    bank: CONFIG.BANK,
    noRekening: CONFIG.NO_REKENING,
    atasNama: CONFIG.ATAS_NAMA,
    batasBayarOffline: CONFIG.BATAS_BAYAR_OFFLINE,
    pimpinan: daftarPimpinan_(),
    pimpinanUji: CONFIG.PIMPINAN_UJI,
    terdaftar: terdaftar.filter(function (x, i) { return terdaftar.indexOf(x) === i; }),
    maksPeserta: CONFIG.MAKS_PESERTA,
    maksFileMB: CONFIG.MAKS_FILE_MB,
    absenBuka: absenBuka_()
  };
}

/**
 * Upload satu berkas. Dipanggil berkali-kali sebelum "daftar".
 * p = { pimpinan, jenis: 'mandat'|'bukti'|'kta', nama (untuk kta), file: {type, data} }
 * File dengan nama yang sama di folder yang sama diganti (aman kalau upload diulang).
 */
function unggah_(p) {
  const pimpinan = cekPimpinan_(p.pimpinan);
  if (pimpinan !== CONFIG.PIMPINAN_UJI && sudahTerdaftar_(pimpinan)) throw new Error(pimpinan + ' sudah terdaftar.');
  const aturan = BERKAS[p.jenis];
  if (!aturan) throw new Error('Jenis berkas tidak dikenal.');

  let folder = folderPimpinan_(pimpinan);
  let nama;
  if (p.jenis === 'mandat') nama = 'Mandat_' + pimpinan;
  else if (p.jenis === 'bukti') nama = 'Bukti Bayar_' + pimpinan;
  else {
    const orang = rapikanNama_(p.nama);
    if (!orang) throw new Error('Nama pemilik KTA kosong.');
    folder = subfolder_(folder, 'KTA');
    nama = 'KTA_' + orang;
  }
  const file = simpanFile_(folder, p.file, nama, aturan);
  return { fileId: file.getId(), url: file.getUrl() };
}

/**
 * p = {
 *   pimpinan, pengisi, wa, metode: 'transfer'|'offline',
 *   mandatId, buktiId,
 *   peserta: [{ nama, punyaKta: bool, ktaId }]
 * }
 */
function daftar_(p) {
  const pimpinan = cekPimpinan_(p.pimpinan);

  const pengisi = rapikanNama_(p.pengisi);
  if (!pengisi) throw new Error('Nama pengisi wajib diisi.');
  const wa = rapikanWa_(p.wa);
  if (!wa) throw new Error('Nomor WA pengisi tidak valid.');

  const list = (p.peserta || []).map(function (x) {
    return { nama: rapikanNama_(x.nama), punyaKta: !!x.punyaKta, ktaId: String(x.ktaId || '') };
  }).filter(function (x) { return x.nama; });
  if (!list.length) throw new Error('Isi minimal satu peserta.');
  if (list.length > CONFIG.MAKS_PESERTA) throw new Error('Maksimal ' + CONFIG.MAKS_PESERTA + ' peserta.');
  const unik = {};
  list.forEach(function (x) {
    const k = x.nama.toLowerCase();
    if (unik[k]) throw new Error('Nama "' + x.nama + '" ditulis lebih dari sekali.');
    unik[k] = true;
    if (x.punyaKta && !x.ktaId) throw new Error('KTA ' + x.nama + ' belum diunggah.');
  });

  const metode = p.metode === 'transfer' ? 'transfer' : (p.metode === 'offline' ? 'offline' : '');
  if (!metode) throw new Error('Pilih metode pembayaran.');

  const folder = folderPimpinan_(pimpinan);
  const urlMandat = urlBerkas_(p.mandatId, folder, 'Surat mandat');
  const urlBukti = metode === 'transfer' ? urlBerkas_(p.buktiId, folder, 'Bukti transfer') : '';
  const folderKta = subfolder_(folder, 'KTA');
  list.forEach(function (x) {
    x.ktaUrl = x.punyaKta ? urlBerkas_(x.ktaId, folderKta, 'KTA ' + x.nama) : '';
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheet_(SHEET_DAFTAR, HEAD_DAFTAR);
    const data = sh.getDataRange().getValues().slice(1).filter(function (r) { return String(r[D.ID]).trim() !== ''; });
    if (pimpinan !== CONFIG.PIMPINAN_UJI && data.some(function (r) { return r[D.PIMPINAN] === pimpinan; })) {
      throw new Error(pimpinan + ' sudah terdaftar. Hubungi panitia kalau ada perubahan data.');
    }

    // Nomor = nomor terbesar yang masih ada + 1 (aman kalau ada baris dihapus)
    const maks = data.reduce(function (m, r) {
      const n = parseInt(String(r[D.ID]).replace(/\D/g, ''), 10);
      return n > m ? n : m;
    }, 0);
    const id = 'RKW-' + ('00' + (maks + 1)).slice(-3);

    const swo = Number(CONFIG.SWO) || 0;
    const status = metode === 'transfer' ? 'Menunggu Verifikasi' : 'Belum Bayar';
    const now = new Date();

    const baris = [];
    baris[D.ID] = id; baris[D.WAKTU] = now; baris[D.PIMPINAN] = pimpinan;
    baris[D.PENGISI] = pengisi; baris[D.WA] = "'" + wa; baris[D.JUMLAH] = list.length;
    baris[D.SWO] = swo; baris[D.METODE] = metode === 'transfer' ? 'Transfer' : 'Bayar di Tempat';
    baris[D.STATUS] = status; baris[D.MANDAT] = urlMandat; baris[D.BUKTI] = urlBukti; baris[D.LUNAS] = '';
    sh.appendRow(baris);

    const shp = sheet_(SHEET_PESERTA, HEAD_PESERTA);
    const rows = list.map(function (x, i) {
      const r = [];
      r[P.ID] = id + '-' + (i + 1); r[P.ID_DAFTAR] = id; r[P.NAMA] = x.nama; r[P.PIMPINAN] = pimpinan;
      r[P.STATUS_KTA] = x.punyaKta ? 'Ada' : 'Belum Punya'; r[P.KTA] = x.ktaUrl;
      KOSONG_ABSEN.forEach(function (v, k) { r[P.HADIR + k] = v; });
      r[P.PERAN] = PENGGEMBIRA; r[P.PERAN_OLEH] = '';
      return r;
    });
    shp.getRange(shp.getLastRow() + 1, 1, rows.length, HEAD_PESERTA.length).setValues(rows);

    return {
      id: id, pimpinan: pimpinan, pengisi: pengisi, wa: wa,
      peserta: list.map(function (x) { return { nama: x.nama, punyaKta: x.punyaKta }; }),
      swo: swo, total: swo, metode: metode, statusBayar: status, waktu: fmt_(now)
    };
  } finally {
    lock.releaseLock();
  }
}

function absenNama_(p) {
  cekAbsenBuka_();
  const pimpinan = String(p.pimpinan || '');
  return rows_(SHEET_PESERTA, HEAD_PESERTA)
    .filter(function (r) { return r[P.PIMPINAN] === pimpinan; })
    .map(function (r) { return { id: r[P.ID], nama: r[P.NAMA], hadir: r[P.HADIR] === 'Hadir' }; });
}

/**
 * p = { idPeserta, deviceId, foto: {type, data}, lokasi: {lat, lng, akurasi} }
 * Foto disimpan dulu di luar kunci (lama), baru status hadir ditulis di dalam kunci.
 */
function absen_(p) {
  cekAbsenBuka_();
  const id = String(p.idPeserta || '');
  const deviceId = String(p.deviceId || '');
  const lok = p.lokasi || {};
  const lat = Number(lok.lat), lng = Number(lok.lng), akurasi = Math.round(Number(lok.akurasi) || 0);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) {
    throw new Error('Lokasi belum terbaca. Izinkan akses lokasi lalu ambil foto lagi.');
  }
  if (!p.foto) throw new Error('Foto absen belum diambil.');

  // Cek awal tanpa kunci supaya foto tidak terlanjur disimpan untuk absen yang pasti ditolak
  cekBolehAbsen_(sheet_(SHEET_PESERTA, HEAD_PESERTA).getDataRange().getValues(), id, deviceId);

  const peserta = rows_(SHEET_PESERTA, HEAD_PESERTA).filter(function (r) { return r[P.ID] === id; })[0];
  const file = simpanFile_(subfolder_(folder_(), 'Absen'), p.foto,
    'Absen_' + peserta[P.NAMA] + ' (' + peserta[P.PIMPINAN] + ')', BERKAS.selfie);
  const alamat = cariAlamat_(lat, lng);
  const lokasi = lat.toFixed(6) + ', ' + lng.toFixed(6) + (akurasi ? ' (±' + akurasi + ' m)' : '');

  let hasil;
  try {
    hasil = denganKunci_(function () {
      const sh = sheet_(SHEET_PESERTA, HEAD_PESERTA);
      const data = sh.getDataRange().getValues();
      const idx = cekBolehAbsen_(data, id, deviceId);
      const r = data[idx];
      const now = new Date();
      sh.getRange(idx + 1, P.HADIR + 1, 1, KOSONG_ABSEN.length)
        .setValues([['Hadir', now, 'Scan QR', deviceId, file.getUrl(), lokasi, alamat]]);
      const d = rows_(SHEET_DAFTAR, HEAD_DAFTAR).filter(function (x) { return x[D.ID] === r[P.ID_DAFTAR]; })[0] || [];
      return {
        nama: r[P.NAMA], pimpinan: r[P.PIMPINAN], waktu: fmt_(now), alamat: alamat, lokasi: lokasi,
        statusBayar: d[D.STATUS] || '', totalBayar: Number(d[D.SWO]) || 0
      };
    });
  } catch (err) {
    file.setTrashed(true);
    throw err;
  }
  return hasil;
}

/** Mengembalikan index baris peserta kalau boleh absen, kalau tidak lempar error */
function cekBolehAbsen_(data, id, deviceId) {
  let idx = -1;
  for (let i = 1; i < data.length; i++) {
    if (data[i][P.ID] === id) idx = i;
    if (deviceId && data[i][P.DEVICE] === deviceId && data[i][P.HADIR] === 'Hadir' && data[i][P.ID] !== id) {
      throw new Error('HP ini sudah dipakai absen atas nama ' + data[i][P.NAMA] +
        '. Satu HP untuk satu peserta, silakan ke meja registrasi.');
    }
  }
  if (idx < 0) throw new Error('Data peserta tidak ditemukan.');
  if (data[idx][P.HADIR] === 'Hadir') {
    throw new Error(data[idx][P.NAMA] + ' sudah tercatat hadir pukul ' + fmtJam_(data[idx][P.WAKTU_HADIR]) + '.');
  }
  return idx;
}

/** Alamat perkiraan dari koordinat, memakai layanan Maps bawaan Apps Script */
function cariAlamat_(lat, lng) {
  try {
    const res = Maps.newGeocoder().setLanguage('id').reverseGeocode(lat, lng);
    if (res && res.results && res.results.length) return res.results[0].formatted_address;
  } catch (e) { /* kuota habis atau layanan tidak tersedia */ }
  return '';
}

/* ---------- Pemilihan tuan rumah (halaman tuan-rumah/) ---------- */

function hasilTuanRumah_() {
  return rows_(SHEET_PILIH, HEAD_PILIH).map(function (r) {
    return {
      pimpinan: r[T.PIMPINAN], waktu: fmt_(r[T.WAKTU]),
      pilihan: String(r[T.ID] || '').split(',').filter(String)
    };
  });
}

/**
 * Pimpinan yang boleh memilih: yang sudah terdaftar. Saat mode uji menyala,
 * pimpinan uji coba ikut muncul walau belum didaftarkan, supaya gampang dites.
 */
function pemilihTuanRumah_() {
  const daftar = rows_(SHEET_DAFTAR, HEAD_DAFTAR).map(function (r) { return r[D.PIMPINAN]; });
  const uji = modeUji_();
  return daftarPimpinan_().filter(function (p) {
    return daftar.indexOf(p) > -1 || (uji && p === CONFIG.PIMPINAN_UJI);
  });
}

function tuanRumah_() {
  return {
    agenda: CONFIG.AGENDA,
    pimpinan: pemilihTuanRumah_(),
    sudah: hasilTuanRumah_().map(function (h) { return h.pimpinan; })
  };
}

/** p = { pimpinan, pilihan: ['A3', 'A1', ...] } sesuai urutan dipilih. Boleh kosong. */
function kirimTuanRumah_(p) {
  const pimpinan = String(p.pimpinan || '').trim();
  if (pemilihTuanRumah_().indexOf(pimpinan) < 0) throw new Error('Asal pimpinan tidak valid atau belum terdaftar.');
  const byId = {};
  CONFIG.AGENDA.forEach(function (a) { byId[a.id] = a; });
  const pilihan = [];
  (p.pilihan || []).forEach(function (id) {
    id = String(id);
    if (!byId[id]) throw new Error('Ada agenda yang tidak dikenal. Muat ulang halaman lalu pilih lagi.');
    if (pilihan.indexOf(id) < 0) pilihan.push(id);
  });
  return denganKunci_(function () {
    if (hasilTuanRumah_().some(function (h) { return h.pimpinan === pimpinan; })) {
      throw new Error(pimpinan + ' sudah mengirim pilihan. Hubungi panitia kalau ada kesalahan.');
    }
    const now = new Date();
    const teks = pilihan.length
      ? pilihan.map(function (id, i) { return (i + 1) + '. ' + byId[id].nama; }).join('\n')
      : '(Tidak memilih)';
    sheet_(SHEET_PILIH, HEAD_PILIH).appendRow([now, pimpinan, pilihan.length, teks, pilihan.join(',')]);
    return {
      pimpinan: pimpinan, waktu: fmt_(now),
      pilihan: pilihan.map(function (id) { return byId[id]; })
    };
  });
}

/** Hapus kiriman satu pimpinan supaya bisa mengisi ulang */
function resetTuanRumah_(p) {
  return denganKunci_(function () {
    const sh = sheet_(SHEET_PILIH, HEAD_PILIH);
    const data = sh.getDataRange().getValues();
    let n = 0;
    for (let i = data.length - 1; i >= 1; i--) {
      if (data[i][T.PIMPINAN] === p.pimpinan) { sh.deleteRow(i + 1); n++; }
    }
    if (!n) throw new Error(p.pimpinan + ' belum mengirim pilihan.');
    return true;
  });
}

/* ---------- Admin ---------- */

function adminData_() {
  const peserta = rows_(SHEET_PESERTA, HEAD_PESERTA);
  const list = rows_(SHEET_DAFTAR, HEAD_DAFTAR).map(function (r) {
    return {
      id: r[D.ID], waktu: fmt_(r[D.WAKTU]), pimpinan: r[D.PIMPINAN],
      pengisi: r[D.PENGISI], wa: String(r[D.WA]).replace(/^'/, ''),
      jumlah: Number(r[D.JUMLAH]) || 0, swo: Number(r[D.SWO]) || 0, total: Number(r[D.SWO]) || 0,
      metode: r[D.METODE], statusBayar: r[D.STATUS],
      suratMandat: r[D.MANDAT], bukti: r[D.BUKTI], waktuLunas: fmt_(r[D.LUNAS]),
      peserta: peserta.filter(function (x) { return x[P.ID_DAFTAR] === r[D.ID]; }).map(function (x) {
        return {
          id: x[P.ID], nama: x[P.NAMA], statusKta: x[P.STATUS_KTA], kta: x[P.KTA],
          hadir: x[P.HADIR] === 'Hadir', waktuHadir: fmt_(x[P.WAKTU_HADIR]), cara: x[P.CARA],
          foto: x[P.FOTO], lokasi: x[P.LOKASI], alamat: x[P.ALAMAT],
          penuh: x[P.PERAN] === PENUH, penuhOleh: x[P.PERAN_OLEH]
        };
      })
    };
  });
  return {
    absenBuka: absenBuka_(), modeUji: modeUji_(), pimpinanUji: CONFIG.PIMPINAN_UJI,
    maksPenuh: CONFIG.MAKS_PESERTA_PENUH,
    pendaftaran: list, operator: operatorStatus_(), diperbarui: fmt_(new Date()),
    tuanRumah: { agenda: CONFIG.AGENDA, hasil: hasilTuanRumah_() }
  };
}

function setAbsen_(p) {
  PropertiesService.getScriptProperties().setProperty('ABSEN_BUKA', p.buka ? 'true' : 'false');
  return { absenBuka: absenBuka_() };
}

function setBayar_(p) {
  if (STATUS_BAYAR.indexOf(p.status) < 0) throw new Error('Status bayar tidak valid.');
  return denganKunci_(function () {
    const sh = sheet_(SHEET_DAFTAR, HEAD_DAFTAR);
    const data = sh.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][D.ID] !== p.id) continue;
      const lama = data[i][D.STATUS];
      // Operator lain mungkin sudah mengubahnya lebih dulu
      if (p.status === 'Lunas' && lama === 'Lunas') {
        throw new Error(data[i][D.PIMPINAN] + ' sudah ditandai lunas pukul ' + fmtJam_(data[i][D.LUNAS]) + '.');
      }
      if (p.status !== 'Lunas' && lama !== 'Lunas') return true;
      sh.getRange(i + 1, D.STATUS + 1, 1, 1).setValue(p.status);
      sh.getRange(i + 1, D.LUNAS + 1).setValue(p.status === 'Lunas' ? new Date() : '');
      return true;
    }
    throw new Error('Pendaftaran tidak ditemukan.');
  });
}

function absenManual_(p) {
  return denganKunci_(function () {
    const sh = sheet_(SHEET_PESERTA, HEAD_PESERTA);
    const data = sh.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][P.ID] !== p.idPeserta) continue;
      const r = data[i];
      const sudah = r[P.HADIR] === 'Hadir';
      // Bisa jadi peserta baru saja scan QR atau diabsenkan operator lain
      if (p.hadir && sudah) {
        throw new Error(r[P.NAMA] + ' sudah tercatat hadir pukul ' + fmtJam_(r[P.WAKTU_HADIR]) + ' (' + r[P.CARA] + ').');
      }
      if (!p.hadir && !sudah) return true;
      const v = p.hadir
        ? ['Hadir', new Date(), 'Manual (Operator ' + p._op + ')', '', '', '', '']
        : KOSONG_ABSEN.slice();
      sh.getRange(i + 1, P.HADIR + 1, 1, KOSONG_ABSEN.length).setValues([v]);
      // Yang batal hadir tidak bisa jadi peserta penuh
      if (!p.hadir && r[P.PERAN] === PENUH) sh.getRange(i + 1, P.PERAN + 1, 1, 2).setValues([[PENGGEMBIRA, '']]);
      // Foto absen lama ikut dibuang kalau kehadiran dibatalkan
      if (!p.hadir && r[P.FOTO]) buangFile_(r[P.FOTO]);
      return true;
    }
    throw new Error('Peserta tidak ditemukan.');
  });
}

/**
 * Tandai / batalkan peserta penuh. Hanya untuk peserta yang sudah hadir,
 * maksimal CONFIG.MAKS_PESERTA_PENUH per pimpinan.
 */
function setPenuh_(p) {
  return denganKunci_(function () {
    const sh = sheet_(SHEET_PESERTA, HEAD_PESERTA);
    const data = sh.getDataRange().getValues();
    let idx = -1;
    for (let i = 1; i < data.length; i++) if (data[i][P.ID] === p.idPeserta) idx = i;
    if (idx < 0) throw new Error('Peserta tidak ditemukan.');
    const r = data[idx];
    if (!p.penuh) {
      sh.getRange(idx + 1, P.PERAN + 1, 1, 2).setValues([[PENGGEMBIRA, '']]);
      return true;
    }
    if (r[P.PERAN] === PENUH) throw new Error(r[P.NAMA] + ' sudah ditandai peserta penuh oleh ' + (r[P.PERAN_OLEH] || 'operator lain') + '.');
    if (r[P.HADIR] !== 'Hadir') throw new Error(r[P.NAMA] + ' belum hadir. Peserta penuh hanya bisa ditandai setelah absen.');
    const penuh = data.filter(function (x, i) {
      return i > 0 && x[P.ID_DAFTAR] === r[P.ID_DAFTAR] && x[P.PERAN] === PENUH;
    });
    if (penuh.length >= CONFIG.MAKS_PESERTA_PENUH) {
      throw new Error(r[P.PIMPINAN] + ' sudah punya ' + penuh.length + ' peserta penuh (' +
        penuh.map(function (x) { return x[P.NAMA]; }).join(', ') + '). Batalkan salah satu dulu.');
    }
    sh.getRange(idx + 1, P.PERAN + 1, 1, 2).setValues([[PENUH, 'Operator ' + p._op]]);
    return true;
  });
}

function setModeUji_(p) {
  PropertiesService.getScriptProperties().setProperty('MODE_UJI', p.nyala ? 'true' : 'false');
  return { modeUji: modeUji_() };
}

/** Hapus semua baris dan berkas milik pimpinan uji coba */
function hapusUji_() {
  const uji = CONFIG.PIMPINAN_UJI;
  const jumlah = denganKunci_(function () {
    let n = 0;
    [[SHEET_DAFTAR, HEAD_DAFTAR, D.PIMPINAN], [SHEET_PESERTA, HEAD_PESERTA, P.PIMPINAN], [SHEET_PILIH, HEAD_PILIH, T.PIMPINAN]].forEach(function (x, k) {
      const sh = sheet_(x[0], x[1]);
      const data = sh.getDataRange().getValues();
      // dari bawah supaya nomor baris tidak bergeser
      for (let i = data.length - 1; i >= 1; i--) {
        if (data[i][x[2]] === uji) {
          sh.deleteRow(i + 1);
          if (k === 0) n++;
        }
      }
    });
    return n;
  });
  const it = folder_().getFoldersByName(uji);
  while (it.hasNext()) it.next().setTrashed(true);
  const foto = subfolder_(folder_(), 'Absen').getFiles();
  while (foto.hasNext()) {
    const f = foto.next();
    if (f.getName().indexOf('(' + uji + ')') > -1) f.setTrashed(true);
  }
  return { dihapus: jumlah };
}

function logout_(p) {
  CacheService.getScriptCache().remove('op_aktif_' + p._op);
  return true;
}

/** Status tiap operator untuk layar login: sudah diatur passwordnya? sedang aktif? */
function operatorStatus_() {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const list = [];
  for (let n = 1; n <= JUMLAH_OPERATOR; n++) {
    list.push({ no: n, siap: !!passwordOperator_(props, n), aktif: !!cache.get('op_aktif_' + n) });
  }
  return list;
}

/* ---------- Helper ---------- */

/**
 * Cari password operator ke-n di Script Properties.
 * Nama property dibuat longgar: ADMIN_PASSWORD_1, ADMIN_PASSWORD1,
 * admin_password_1, atau "ADMIN PASSWORD 1" semuanya terbaca.
 */
function passwordOperator_(props, n) {
  const semua = props.getProperties();
  const cari = function (target) {
    for (const k in semua) {
      if (k.toUpperCase().replace(/[^A-Z0-9]/g, '') === target) return String(semua[k]).trim();
    }
    return '';
  };
  return cari('ADMINPASSWORD' + n) || (n === 1 ? cari('ADMINPASSWORD') : '');
}

/** Mengembalikan nomor operator kalau password cocok */
function cekAdmin_(op, pw) {
  const n = Number(op) || 1;
  if (n < 1 || n > JUMLAH_OPERATOR) throw new Error('Operator tidak dikenal.');
  const asli = passwordOperator_(PropertiesService.getScriptProperties(), n);
  if (!asli) throw new Error('Password Operator ' + n + ' belum diatur di Script Properties (ADMIN_PASSWORD_' + n + ').');
  if (String(pw || '').trim() !== asli) throw new Error('Password salah.');
  return n;
}

function tandaiAktif_(n) {
  CacheService.getScriptCache().put('op_aktif_' + n, String(Date.now()), OPERATOR_AKTIF_DETIK);
}

function denganKunci_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function absenBuka_() {
  return PropertiesService.getScriptProperties().getProperty('ABSEN_BUKA') === 'true';
}

function cekAbsenBuka_() {
  if (!absenBuka_()) throw new Error('Absensi sedang ditutup.');
}

function modeUji_() {
  return PropertiesService.getScriptProperties().getProperty('MODE_UJI') === 'true';
}

function daftarPimpinan_() {
  return modeUji_() ? CONFIG.PIMPINAN.concat([CONFIG.PIMPINAN_UJI]) : CONFIG.PIMPINAN.slice();
}

function cekPimpinan_(x) {
  const pimpinan = String(x || '').trim();
  if (daftarPimpinan_().indexOf(pimpinan) < 0) throw new Error('Asal pimpinan tidak valid.');
  return pimpinan;
}

function sudahTerdaftar_(pimpinan) {
  return rows_(SHEET_DAFTAR, HEAD_DAFTAR).some(function (r) { return r[D.PIMPINAN] === pimpinan; });
}

/**
 * Kalau sheet cuma kekurangan kolom baru di ujung kanan, tambahkan judulnya
 * saja. Data lama tetap di tempatnya. Mengembalikan true kalau berhasil.
 */
function tambahKolom_(sh, head) {
  const lebar = Math.max(sh.getLastColumn(), head.length);
  const ada = sh.getRange(1, 1, 1, lebar).getValues()[0];
  let n = 0;
  while (n < head.length && ada[n] === head[n]) n++;
  if (n === 0 || n === head.length) return n === head.length;
  for (let i = n; i < lebar; i++) if (ada[i] !== '') return false;
  sh.getRange(1, n + 1, 1, head.length - n).setValues([head.slice(n)]).setFontWeight('bold');
  return true;
}

function buangFile_(url) {
  const m = String(url).match(/[-\w]{25,}/);
  if (!m) return;
  try { DriveApp.getFileById(m[0]).setTrashed(true); } catch (e) { /* sudah tidak ada */ }
}

function headerCocok_(sh, head) {
  const ada = sh.getRange(1, 1, 1, head.length).getValues()[0];
  return head.every(function (h, i) { return ada[i] === h; });
}

function sheet_(nama, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
    return sh;
  }
  if (!headerCocok_(sh, head) && !tambahKolom_(sh, head)) {
    throw new Error('Sheet "' + nama + '" masih versi lama. Admin perlu menjalankan fungsi setup di Apps Script.');
  }
  return sh;
}

function rows_(nama, head) {
  const sh = sheet_(nama, head);
  const v = sh.getDataRange().getValues();
  // Baris yang kolom ID-nya kosong (misal isinya sudah dihapus) dianggap tidak ada
  return v.slice(1).filter(function (r) { return String(r[0]).trim() !== ''; });
}

function folder_() {
  if (CONFIG.FOLDER_ID) return DriveApp.getFolderById(CONFIG.FOLDER_ID);
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* folder terhapus, buat baru */ }
  }
  const f = DriveApp.createFolder('Berkas Rakerwil PW IPM Kaltim');
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

function subfolder_(induk, nama) {
  const ada = induk.getFoldersByName(nama);
  return ada.hasNext() ? ada.next() : induk.createFolder(nama);
}

function folderPimpinan_(pimpinan) {
  return subfolder_(folder_(), pimpinan);
}

/** Simpan file; file lama dengan nama sama di folder itu dibuang ke sampah. */
function simpanFile_(folder, f, nama, aturan) {
  if (!f || !aturan.tipe[f.type]) throw new Error(aturan.pesan);
  const bytes = Utilities.base64Decode(f.data);
  if (bytes.length > CONFIG.MAKS_FILE_MB * 1024 * 1024) {
    throw new Error('Ukuran file maksimal ' + CONFIG.MAKS_FILE_MB + ' MB.');
  }
  const namaFile = nama + aturan.tipe[f.type];
  const lama = folder.getFiles();
  while (lama.hasNext()) {
    const x = lama.next();
    if (x.getName().replace(/\.[^.]+$/, '') === nama) x.setTrashed(true);
  }
  const file = folder.createFile(Utilities.newBlob(bytes, f.type, namaFile));
  if (CONFIG.BERKAS_BISA_DIBUKA_DENGAN_LINK) {
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) { /* akun organisasi bisa melarang berbagi publik */ }
  }
  return file;
}

/** Pastikan file hasil upload benar-benar ada di folder yang seharusnya. */
function urlBerkas_(fileId, folder, label) {
  if (!fileId) throw new Error(label + ' belum diunggah.');
  let file;
  try { file = DriveApp.getFileById(fileId); } catch (e) { throw new Error(label + ' tidak ditemukan, unggah ulang.'); }
  const parents = file.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === folder.getId()) return file.getUrl();
  }
  throw new Error(label + ' tidak valid, unggah ulang.');
}

/** "mUHAMMAD   arif" -> "Muhammad Arif" */
function rapikanNama_(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase()
    .replace(/(^|[\s.\-(])(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); });
}

/** "+62 812-3456-7890" / "0812 3456 7890" -> "081234567890". Kosong kalau tidak valid. */
function rapikanWa_(s) {
  let n = String(s || '').replace(/[^\d]/g, '');
  if (n.indexOf('62') === 0) n = '0' + n.slice(2);
  if (n.indexOf('8') === 0) n = '0' + n;
  return /^08\d{7,12}$/.test(n) ? n : '';
}

function fmt_(d) {
  if (!(d instanceof Date)) return d ? String(d) : '';
  return Utilities.formatDate(d, CONFIG.ZONA_WAKTU, 'dd/MM/yyyy HH:mm');
}

function fmtJam_(d) {
  if (!(d instanceof Date)) return '-';
  return Utilities.formatDate(d, CONFIG.ZONA_WAKTU, 'HH:mm') + ' WITA';
}
