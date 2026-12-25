/**
 * Backend tiruan untuk MODE DEMO (API_URL kosong).
 * Logikanya meniru backend/Code.gs, datanya disimpan di localStorage.
 * Tidak dipakai sama sekali setelah API_URL diisi.
 */
window.RKW = window.RKW || {};

(function (R) {
  var DEMO = {
    namaAcara: 'Rapat Kerja Wilayah',
    penyelenggara: 'Pimpinan Wilayah Ikatan Pelajar Muhammadiyah Kalimantan Timur',
    swo: 200000,
    bank: 'Bank Contoh',
    noRekening: '1234567890',
    atasNama: 'Bendahara PW IPM Kaltim',
    batasBayarOffline: 'Paling lambat saat registrasi ulang di hari pelaksanaan.',
    pimpinan: [
      'PD IPM Samarinda',
      'PD IPM Balikpapan',
      'PD IPM Bontang',
      'PD IPM Penajam Paser Utara',
      'PD IPM Paser',
      'PD IPM Berau',
      'PD IPM Kutai Kartanegara',
      'PD IPM Kutai Timur'
    ],
    pimpinanUji: 'Uji Coba (Testing)',
    agenda: [
      { id: 'A1', nama: 'Sekolah Literasi', bidang: 'Bidang Pengkajian Ilmu Pengetahuan (PIP)' },
      { id: 'A2', nama: "Pelatihan Da'i Pelajar Muhammadiyah III", bidang: 'Bidang Kajian Dakwah Islam (KDI)' },
      { id: 'A3', nama: 'Sekolah Advokasi', bidang: 'Bidang Advokasi dan Kebijakan Publik (AKP)' },
      { id: 'A4', nama: 'Konferensi Pimpinan Wilayah', bidang: 'Bidang Organisasi (BIDOR)' },
      { id: 'A5', nama: 'Musyawarah Wilayah', bidang: 'Bidang Organisasi (BIDOR)' },
      { id: 'A6', nama: 'Pelatihan Fasilitator Pendamping 2 Batch 1', bidang: 'Bidang Perkaderan (BIDER)' },
      { id: 'A7', nama: 'Pelatihan Fasilitator Pendamping 2 Batch 2', bidang: 'Bidang Perkaderan (BIDER)' },
      { id: 'A8', nama: 'Pelatihan Kader Taruna Melati Utama (PKTMU)', bidang: 'Bidang Perkaderan (BIDER)' }
    ],
    maksPeserta: 30,
    maksFileMB: 5,
    password: 'admin'
  };
  var KEY = 'rkw_demo_db';

  function db() {
    return R.ambil(KEY) || { daftar: [], peserta: [], absenBuka: false };
  }
  function save(d) { R.simpan(KEY, d); }
  function now() {
    var d = new Date();
    var p = function (n) { return ('0' + n).slice(-2); };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function wait() { return new Promise(function (r) { setTimeout(r, 450); }); }
  function daftarPimpinan(d) {
    return d.modeUji ? DEMO.pimpinan.concat([DEMO.pimpinanUji]) : DEMO.pimpinan.slice();
  }
  function cekPimpinan(d, p) {
    if (daftarPimpinan(d).indexOf(p) < 0) throw new Error('Asal pimpinan tidak valid.');
    if (p !== DEMO.pimpinanUji && d.daftar.some(function (x) { return x.pimpinan === p; })) {
      throw new Error(p + ' sudah terdaftar. Hubungi panitia kalau ada perubahan data.');
    }
  }

  var A = {
    config: function () {
      var d = db();
      var c = Object.assign({}, DEMO);
      delete c.password;
      c.pimpinan = daftarPimpinan(d);
      c.terdaftar = d.daftar.map(function (x) { return x.pimpinan; })
        .filter(function (x, i, a) { return a.indexOf(x) === i; });
      c.absenBuka = d.absenBuka;
      return c;
    },
    unggah: function (p) {
      cekPimpinan(db(), p.pimpinan);
      if (['mandat', 'bukti', 'kta'].indexOf(p.jenis) < 0) throw new Error('Jenis berkas tidak dikenal.');
      var id = 'demo-' + p.jenis + '-' + Math.random().toString(36).slice(2, 8);
      return { fileId: id, url: '#' + id };
    },
    daftar: function (p) {
      var d = db();
      cekPimpinan(d, p.pimpinan);
      var pengisi = R.rapikanNama(p.pengisi);
      var wa = R.rapikanWa(p.wa);
      if (!pengisi) throw new Error('Nama pengisi wajib diisi.');
      if (!wa) throw new Error('Nomor WA pengisi tidak valid.');
      var list = (p.peserta || []).map(function (x) {
        return { nama: R.rapikanNama(x.nama), punyaKta: !!x.punyaKta, ktaId: x.ktaId };
      }).filter(function (x) { return x.nama; });
      if (!list.length) throw new Error('Isi minimal satu peserta.');
      if (!p.mandatId) throw new Error('Surat mandat belum diunggah.');

      var maks = d.daftar.reduce(function (m, x) { var n = parseInt(x.id.replace(/\D/g, ''), 10); return n > m ? n : m; }, 0);
      var id = 'RKW-' + ('00' + (maks + 1)).slice(-3);
      var r = {
        id: id, waktu: now(), pimpinan: p.pimpinan, pengisi: pengisi, wa: wa, jumlah: list.length,
        swo: DEMO.swo, total: DEMO.swo,
        metode: p.metode === 'transfer' ? 'Transfer' : 'Bayar di Tempat',
        statusBayar: p.metode === 'transfer' ? 'Menunggu Verifikasi' : 'Belum Bayar',
        suratMandat: '#' + p.mandatId, bukti: p.buktiId ? '#' + p.buktiId : '', waktuLunas: ''
      };
      d.daftar.push(r);
      list.forEach(function (x, i) {
        d.peserta.push({
          id: id + '-' + (i + 1), idDaftar: id, nama: x.nama, pimpinan: p.pimpinan,
          statusKta: x.punyaKta ? 'Ada' : 'Belum Punya', kta: x.punyaKta ? '#' + x.ktaId : '',
          hadir: false, waktuHadir: '', cara: '', device: ''
        });
      });
      save(d);
      return {
        id: id, pimpinan: p.pimpinan, pengisi: pengisi, wa: wa,
        peserta: list.map(function (x) { return { nama: x.nama, punyaKta: x.punyaKta }; }),
        swo: DEMO.swo, total: DEMO.swo, metode: p.metode, statusBayar: r.statusBayar, waktu: r.waktu
      };
    },
    absenNama: function (p) {
      var d = db();
      if (!d.absenBuka) throw new Error('Absensi sedang ditutup.');
      return d.peserta.filter(function (x) { return x.pimpinan === p.pimpinan; })
        .map(function (x) { return { id: x.id, nama: x.nama, hadir: x.hadir }; });
    },
    absen: function (p) {
      var d = db();
      if (!d.absenBuka) throw new Error('Absensi sedang ditutup.');
      var lain = d.peserta.filter(function (x) { return p.deviceId && x.device === p.deviceId && x.hadir && x.id !== p.idPeserta; })[0];
      if (lain) throw new Error('HP ini sudah dipakai absen atas nama ' + lain.nama + '. Satu HP untuk satu peserta, silakan ke meja registrasi.');
      var x = d.peserta.filter(function (y) { return y.id === p.idPeserta; })[0];
      if (!x) throw new Error('Data peserta tidak ditemukan.');
      if (x.hadir) throw new Error(x.nama + ' sudah tercatat hadir pukul ' + x.waktuHadir.slice(-5) + ' WITA.');
      var l = p.lokasi || {};
      if (!isFinite(l.lat) || !isFinite(l.lng)) throw new Error('Lokasi belum terbaca. Izinkan akses lokasi lalu ambil foto lagi.');
      if (!p.foto) throw new Error('Foto absen belum diambil.');
      x.hadir = true; x.waktuHadir = now(); x.cara = 'Scan QR'; x.device = p.deviceId;
      // Mode demo: foto disimpan sebagai data URL di browser ini
      x.foto = 'data:' + p.foto.type + ';base64,' + p.foto.data;
      x.lokasi = Number(l.lat).toFixed(6) + ', ' + Number(l.lng).toFixed(6) + ' (±' + Math.round(l.akurasi || 0) + ' m)';
      x.alamat = '(Mode demo: alamat tidak dicari)';
      save(d);
      var r = d.daftar.filter(function (y) { return y.id === x.idDaftar; })[0] || {};
      return { nama: x.nama, pimpinan: x.pimpinan, waktu: x.waktuHadir, alamat: x.alamat, lokasi: x.lokasi, statusBayar: r.statusBayar, totalBayar: r.total };
    },
    login: function () { return true; },
    adminData: function () {
      var d = db();
      return {
        absenBuka: d.absenBuka,
        modeUji: !!d.modeUji,
        maksPenuh: 3,
        tuanRumah: { agenda: DEMO.agenda, hasil: d.tuanRumah || [] },
        pimpinanUji: DEMO.pimpinanUji,
        diperbarui: now(),
        pendaftaran: d.daftar.map(function (r) {
          return Object.assign({}, r, {
            peserta: d.peserta.filter(function (x) { return x.idDaftar === r.id; }).map(function (x) {
              return {
                id: x.id, nama: x.nama, statusKta: x.statusKta, kta: x.kta,
                hadir: x.hadir, waktuHadir: x.waktuHadir, cara: x.cara,
                foto: x.foto || '', lokasi: x.lokasi || '', alamat: x.alamat || '',
                penuh: !!x.penuh, penuhOleh: x.penuhOleh || ''
              };
            })
          });
        })
      };
    },
    tuanRumah: function () {
      var d = db();
      var daftar = d.daftar.map(function (x) { return x.pimpinan; });
      return {
        agenda: DEMO.agenda,
        pimpinan: daftarPimpinan(d).filter(function (x) { return daftar.indexOf(x) > -1 || (d.modeUji && x === DEMO.pimpinanUji); }),
        sudah: (d.tuanRumah || []).map(function (h) { return h.pimpinan; })
      };
    },
    kirimTuanRumah: function (p) {
      var d = db();
      var info = A.tuanRumah();
      if (info.pimpinan.indexOf(p.pimpinan) < 0) throw new Error('Asal pimpinan tidak valid atau belum terdaftar.');
      if (info.sudah.indexOf(p.pimpinan) > -1) throw new Error(p.pimpinan + ' sudah mengirim pilihan. Hubungi panitia kalau ada kesalahan.');
      var pilihan = (p.pilihan || []).filter(function (id, i, a) { return a.indexOf(id) === i; });
      d.tuanRumah = (d.tuanRumah || []).concat([{ pimpinan: p.pimpinan, waktu: now(), pilihan: pilihan }]);
      save(d);
      return { pimpinan: p.pimpinan, waktu: now(), pilihan: pilihan.map(function (id) { return DEMO.agenda.filter(function (a) { return a.id === id; })[0]; }) };
    },
    resetTuanRumah: function (p) {
      var d = db();
      d.tuanRumah = (d.tuanRumah || []).filter(function (h) { return h.pimpinan !== p.pimpinan; });
      save(d); return true;
    },
    setPenuh: function (p) {
      var d = db();
      var x = d.peserta.filter(function (y) { return y.id === p.idPeserta; })[0];
      if (!x) throw new Error('Peserta tidak ditemukan.');
      if (!p.penuh) { x.penuh = false; x.penuhOleh = ''; save(d); return true; }
      if (x.penuh) throw new Error(x.nama + ' sudah ditandai peserta penuh oleh ' + x.penuhOleh + '.');
      if (!x.hadir) throw new Error(x.nama + ' belum hadir. Peserta penuh hanya bisa ditandai setelah absen.');
      var lain = d.peserta.filter(function (y) { return y.idDaftar === x.idDaftar && y.penuh; });
      if (lain.length >= 3) throw new Error(x.pimpinan + ' sudah punya ' + lain.length + ' peserta penuh (' + lain.map(function (y) { return y.nama; }).join(', ') + '). Batalkan salah satu dulu.');
      x.penuh = true; x.penuhOleh = 'Operator ' + p.operator; save(d); return true;
    },
    setModeUji: function (p) { var d = db(); d.modeUji = !!p.nyala; save(d); return { modeUji: d.modeUji }; },
    hapusUji: function () {
      var d = db();
      var n = d.daftar.filter(function (x) { return x.pimpinan === DEMO.pimpinanUji; }).length;
      d.daftar = d.daftar.filter(function (x) { return x.pimpinan !== DEMO.pimpinanUji; });
      d.peserta = d.peserta.filter(function (x) { return x.pimpinan !== DEMO.pimpinanUji; });
      d.tuanRumah = (d.tuanRumah || []).filter(function (x) { return x.pimpinan !== DEMO.pimpinanUji; });
      save(d); return { dihapus: n };
    },
    setAbsen: function (p) { var d = db(); d.absenBuka = !!p.buka; save(d); return { absenBuka: d.absenBuka }; },
    setBayar: function (p) {
      var d = db();
      var r = d.daftar.filter(function (x) { return x.id === p.id; })[0];
      if (!r) throw new Error('Pendaftaran tidak ditemukan.');
      if (p.status === 'Lunas' && r.statusBayar === 'Lunas') throw new Error(r.pimpinan + ' sudah ditandai lunas.');
      r.statusBayar = p.status; r.waktuLunas = p.status === 'Lunas' ? now() : '';
      save(d); return true;
    },
    absenManual: function (p) {
      var d = db();
      var x = d.peserta.filter(function (y) { return y.id === p.idPeserta; })[0];
      if (!x) throw new Error('Peserta tidak ditemukan.');
      if (p.hadir && x.hadir) throw new Error(x.nama + ' sudah tercatat hadir pukul ' + x.waktuHadir.slice(-5) + ' (' + x.cara + ').');
      x.hadir = !!p.hadir; x.waktuHadir = p.hadir ? now() : ''; x.cara = p.hadir ? 'Manual (Operator ' + p.operator + ')' : ''; x.device = '';
      x.foto = ''; x.lokasi = ''; x.alamat = '';
      if (!p.hadir) { x.penuh = false; x.penuhOleh = ''; }
      save(d); return true;
    }
  };
  // Status operator di mode demo hanya tercatat di browser ini
  var OPK = 'rkw_demo_operator';
  function opStatus() {
    var t = R.ambil(OPK) || {};
    return [1, 2].map(function (n) { return { no: n, siap: true, aktif: !!t[n] && Date.now() - t[n] < 60000 }; });
  }
  function opTandai(n, aktif) {
    var t = R.ambil(OPK) || {};
    if (aktif) t[n] = Date.now(); else delete t[n];
    R.simpan(OPK, t);
  }
  A.operator = opStatus;
  A.logout = function (p) { opTandai(p.operator, false); return true; };
  A.login = function (p) { return { operator: p.operator }; };
  var ADMIN = ['login', 'logout', 'adminData', 'setAbsen', 'setBayar', 'absenManual', 'setModeUji', 'hapusUji', 'setPenuh', 'resetTuanRumah'];

  R.mock = async function (body) {
    await wait();
    var fn = A[body.action];
    if (!fn) throw new Error('Aksi tidak dikenal.');
    if (ADMIN.indexOf(body.action) > -1) {
      if (body.password !== DEMO.password) throw new Error('Password salah.');
      body.operator = Number(body.operator) || 1;
      if (body.action !== 'logout') opTandai(body.operator, true);
    }
    var hasil = fn(body);
    if (body.action === 'adminData') hasil.operator = opStatus();
    return hasil;
  };
})(window.RKW);
