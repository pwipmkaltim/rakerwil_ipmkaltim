/**
 * Halaman meja registrasi (admin). Dipakai d/admin.html dan m/admin.html.
 * Ada 2 operator dengan password masing-masing. Operator dan password
 * disimpan di sessionStorage, hilang saat tab ditutup.
 */
(function (R) {
  var $ = R.$, $$ = R.$$;
  var pw = '';
  var op = 1;
  var statusOp = [];
  var data = null;
  var timer = null;
  var sibuk = false;
  var KEY = 'rkw_admin_pw';
  var KEY_OP = 'rkw_admin_op';

  document.addEventListener('DOMContentLoaded', function () {
    try {
      pw = sessionStorage.getItem(KEY) || '';
      op = Number(sessionStorage.getItem(KEY_OP)) || 1;
    } catch (e) {}
    if (pw) masuk(true); else tampilLogin();
  });

  function api(action, d) {
    return R.api(action, Object.assign({ password: pw, operator: op }, d || {}));
  }

  /* ---------- Login ---------- */

  function tampilLogin() {
    R.show('#dash-view', false);
    R.show('#login-view', true);
    cekOperator();
  }

  /** Tandai operator yang sedang aktif, lalu pilihkan yang masih kosong */
  async function cekOperator() {
    $$('[data-op-ket]').forEach(function (el) { el.textContent = 'Memeriksa...'; el.className = 'op-ket'; });
    var info = $('#op-info');
    if (info) info.hidden = true;
    try {
      statusOp = await R.api('operator');
    } catch (e) {
      statusOp = [];
      if (info) {
        info.textContent = /tidak dikenal/i.test(e.message)
          ? 'Status operator belum bisa ditampilkan karena backend masih versi lama. Perbarui Code.gs di Apps Script lalu deploy ulang (New version).'
          : 'Status operator tidak terbaca: ' + e.message;
        info.hidden = false;
      }
    }
    statusOp.forEach(function (o) {
      var el = $('[data-op-ket="' + o.no + '"]');
      if (!el) return;
      el.textContent = !o.siap ? 'Belum diatur' : (o.aktif ? 'Sedang aktif' : 'Tersedia');
      el.className = 'op-ket ' + (!o.siap ? 'mati' : (o.aktif ? 'aktif' : 'tersedia'));
    });
    if (!statusOp.length) {
      $$('[data-op-ket]').forEach(function (el) { el.textContent = ''; });
    }
    var kosong = statusOp.filter(function (o) { return o.siap && !o.aktif; })[0];
    var pilih = $('input[name="operator"][value="' + (kosong ? kosong.no : 1) + '"]');
    if (pilih && !$('input[name="operator"]:checked')) pilih.checked = true;
    if (pilih && kosong) pilih.checked = true;
  }

  async function masuk(otomatis) {
    if (!otomatis) {
      pw = $('#f-password').value;
      var pilihan = $('input[name="operator"]:checked');
      op = pilihan ? Number(pilihan.value) : 1;
    }
    if (!pw) return;
    if (!otomatis) {
      var st = statusOp.filter(function (o) { return o.no === op; })[0];
      if (st && st.aktif) {
        var lanjut = await R.konfirmasi({
          judul: 'Operator ' + op + ' sedang aktif',
          pesan: 'Akun ini terlihat sedang dipakai di perangkat lain. Kalau itu memang kamu (misalnya tab sebelumnya belum ditutup), lanjutkan saja.',
          ok: 'Tetap masuk', batal: 'Pilih operator lain'
        });
        if (!lanjut) return;
      }
    }
    var btn = $('#btn-login');
    btn.disabled = true;
    $('#login-err').hidden = true;
    try {
      await api('login');
      try { sessionStorage.setItem(KEY, pw); sessionStorage.setItem(KEY_OP, String(op)); } catch (e) {}
      R.show('#login-view', false);
      R.show('#dash-view', true);
      await refresh();
      clearInterval(timer);
      // Tetap jalan walau tab di belakang, supaya status aktif operator tidak hilang
      timer = setInterval(function () { if (!sibuk) refresh(true); }, 20000);
    } catch (e) {
      try { sessionStorage.removeItem(KEY); } catch (er) {}
      tampilLogin();
      $('#login-err').textContent = e.message;
      $('#login-err').hidden = false;
    } finally {
      btn.disabled = false;
    }
  }

  async function refresh(diam) {
    var btn = $('#btn-refresh');
    if (btn) btn.classList.add('berputar');
    try {
      data = await api('adminData');
      render();
    } catch (e) {
      if (!diam) R.toast(e.message, 'bad');
      if (/password/i.test(e.message)) keluar();
    } finally {
      if (btn) btn.classList.remove('berputar');
    }
  }

  function keluar() {
    if (pw) api('logout').catch(function () {});
    try { sessionStorage.removeItem(KEY); } catch (e) {}
    clearInterval(timer);
    pw = '';
    $('#f-password').value = '';
    var pilihan = $('input[name="operator"]:checked');
    if (pilihan) pilihan.checked = false;
    setTimeout(tampilLogin, 300);
  }

  /* ---------- Render ---------- */

  function render() {
    var list = data.pendaftaran;
    var peserta = [].concat.apply([], list.map(function (r) { return r.peserta; }));
    var hadir = peserta.filter(function (p) { return p.hadir; }).length;
    var lunas = list.filter(function (r) { return r.statusBayar === 'Lunas'; }).length;
    var cek = list.filter(function (r) { return r.statusBayar === 'Menunggu Verifikasi'; }).length;

    $('#stat-pimpinan').textContent = list.length;
    $('#stat-peserta').textContent = peserta.length;
    $('#stat-hadir').textContent = hadir + ' / ' + peserta.length;
    $('#stat-lunas').textContent = lunas + ' / ' + list.length;
    $('#stat-cek').textContent = cek;
    var penuh = peserta.filter(function (p) { return p.penuh; }).length;
    $('#stat-penuh').textContent = penuh + ' / ' + list.length * (data.maksPenuh || 3);
    $('#last-update').textContent = 'Diperbarui ' + data.diperbarui.slice(-5) + ' WITA';
    $('#op-saya').textContent = 'Operator ' + op;
    var lain = (data.operator || []).filter(function (o) { return o.no !== op && o.siap; });
    $('#op-lain').innerHTML = lain.map(function (o) {
      return '<span class="op-lain-item ' + (o.aktif ? 'aktif' : '') + '">Operator ' + o.no + (o.aktif ? ' aktif' : ' tidak aktif') + '</span>';
    }).join('');

    var tg = $('#toggle-absen');
    tg.checked = data.absenBuka;
    $('#absen-status').textContent = data.absenBuka ? 'Absensi DIBUKA' : 'Absensi DITUTUP';
    $('#absen-status').className = 'absen-status ' + (data.absenBuka ? 'buka' : 'tutup');

    renderUji(list);

    var q = $('#q').value.trim().toLowerCase();
    var filter = $('#filter').value;
    var html = list.map(function (r) {
      var cocokPimpinan = !q || r.pimpinan.toLowerCase().indexOf(q) > -1 || r.id.toLowerCase().indexOf(q) > -1;
      var orang = r.peserta.filter(function (p) {
        if (filter === 'belum-hadir' && p.hadir) return false;
        if (filter === 'hadir' && !p.hadir) return false;
        if (filter === 'penuh' && !p.penuh) return false;
        return cocokPimpinan || p.nama.toLowerCase().indexOf(q) > -1;
      });
      if (filter === 'belum-lunas' && r.statusBayar === 'Lunas') return '';
      if (filter === 'cek' && r.statusBayar !== 'Menunggu Verifikasi') return '';
      if ((filter === 'belum-hadir' || filter === 'hadir' || filter === 'penuh' || q) && !orang.length) return '';
      return kartu(r, orang);
    }).join('');

    $('#list').innerHTML = html || '<div class="kosong">' +
      (list.length ? 'Tidak ada data yang cocok.' : 'Belum ada pendaftar.') + '</div>';
  }

  /** Tombol dan banner mode uji coba */
  function renderUji(list) {
    var nUji = list.filter(function (r) { return r.pimpinan === data.pimpinanUji; }).length;
    var btn = $('#btn-uji');
    btn.classList.toggle('nyala', !!data.modeUji);
    btn.textContent = 'Uji coba: ' + (data.modeUji ? 'tampil' : 'tersembunyi');
    var el = $('#uji-banner');
    if (!data.modeUji && !nUji) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = '<div class="uji-teks"><b>Mode uji coba</b><span>' +
      (data.modeUji ? 'Pilihan "' + R.esc(data.pimpinanUji) + '" sedang muncul di form pendaftaran.' : 'Pilihan uji coba sudah disembunyikan dari form.') +
      (nUji ? ' Ada ' + nUji + ' pendaftaran uji coba.' : ' Belum ada data uji coba.') + '</span></div>' +
      '<div class="uji-aksi">' +
        (nUji ? '<button class="btn btn-outline btn-sm" data-act="hapus-uji" data-n="' + nUji + '">Hapus data uji coba</button>' : '') +
        (data.modeUji ? '<button class="btn btn-ghost btn-sm" data-act="uji-mati">Sembunyikan pilihan</button>' : '') +
      '</div>';
  }

  async function ubahModeUji(nyala) {
    var ok = await R.konfirmasi(nyala
      ? { judul: 'Tampilkan pilihan uji coba?', pesan: '"' + data.pimpinanUji + '" akan muncul di daftar asal pimpinan pada form pendaftaran dan bisa didaftarkan berkali-kali. Matikan lagi sebelum pendaftaran dibuka untuk umum.', ok: 'Tampilkan' }
      : { judul: 'Sembunyikan pilihan uji coba?', pesan: '"' + data.pimpinanUji + '" tidak lagi muncul di form. Data uji coba yang sudah masuk tetap ada sampai dihapus.', ok: 'Sembunyikan' });
    if (!ok) return;
    try {
      await api('setModeUji', { nyala: nyala });
      await refresh();
      R.toast(nyala ? 'Pilihan uji coba ditampilkan.' : 'Pilihan uji coba disembunyikan.', 'ok');
    } catch (e) { R.toast(e.message, 'bad'); }
  }

  /** Tombol penanda peserta penuh (hak suara di forum), hanya untuk yang sudah hadir */
  function tombolPenuh(p, jumlahPenuh) {
    if (!p.hadir) return '';
    var maks = data.maksPenuh || 3;
    if (p.penuh) {
      return ' <button type="button" class="p-penuh aktif" data-act="batal-penuh" data-id="' + R.esc(p.id) + '" data-nama="' + R.esc(p.nama) + '"' +
        ' title="Ditandai ' + R.esc(p.penuhOleh || '') + '. Klik untuk membatalkan.">Peserta penuh</button>';
    }
    var habis = jumlahPenuh >= maks;
    return ' <button type="button" class="p-penuh" data-act="penuh" data-id="' + R.esc(p.id) + '"' +
      (habis ? ' disabled title="Sudah ' + maks + ' peserta penuh. Batalkan salah satu dulu."' : ' title="Tandai sebagai peserta penuh"') +
      '>+ Peserta penuh</button>';
  }

  function kartu(r, orang) {
    var h = r.peserta.filter(function (p) { return p.hadir; }).length;
    var nPenuh = r.peserta.filter(function (p) { return p.penuh; }).length;
    var maksPenuh = data.maksPenuh || 3;
    var tombolBayar = r.statusBayar === 'Lunas'
      ? '<button class="btn btn-ghost btn-sm" data-act="batal-lunas" data-id="' + R.esc(r.id) + '" data-nama="' + R.esc(r.pimpinan) + '" data-bukti="' + (r.bukti ? 1 : 0) + '">Batalkan lunas</button>'
      : '<button class="btn btn-primary btn-sm" data-act="lunas" data-id="' + R.esc(r.id) + '" data-nama="' + R.esc(r.pimpinan) + '">Tandai lunas</button>';
    var berkas = '<a class="link" href="' + R.esc(r.suratMandat) + '" target="_blank" rel="noopener">Surat mandat</a>' +
      (r.bukti ? '<a class="link" href="' + R.esc(r.bukti) + '" target="_blank" rel="noopener">Bukti transfer</a>' : '');

    return '<article class="kartu">' +
      '<header class="kartu-head">' +
        '<div><div class="kartu-id">' + R.esc(r.id) + ' · ' + R.esc(r.waktu) + '</div>' +
        '<h3>' + R.esc(r.pimpinan) + (r.pimpinan === data.pimpinanUji ? ' <span class="tag-uji">Uji coba</span>' : '') + '</h3>' +
        (r.pengisi ? '<div class="kartu-pengisi">Pengisi: ' + R.esc(r.pengisi) +
          (r.wa ? ' · <a class="link" href="https://wa.me/62' + R.esc(String(r.wa).replace(/^0/, '')) + '" target="_blank" rel="noopener">' + R.esc(r.wa) + '</a>' : '') +
          '</div>' : '') +
        '</div>' +
        '<div class="kartu-chip"><div class="kartu-hadir">' + h + '/' + r.peserta.length + ' hadir</div>' +
          '<div class="kartu-hadir kartu-penuh' + (nPenuh >= maksPenuh ? ' lengkap' : '') + '">Penuh ' + nPenuh + '/' + maksPenuh + '</div></div>' +
      '</header>' +
      '<div class="kartu-bayar">' +
        '<div class="bayar-info">' + R.badgeBayar(r.statusBayar) +
          '<span class="bayar-total">' + R.rupiah(r.total) + '</span>' +
          '<span class="muted">SWO · ' + R.esc(r.metode) + '</span>' +
        '</div>' +
        '<div class="bayar-aksi">' + berkas + tombolBayar + '</div>' +
      '</div>' +
      '<ul class="peserta">' + orang.map(function (p) {
        return '<li class="' + (p.hadir ? 'hadir' : '') + '">' +
          '<span class="dot"></span>' +
          '<span class="p-nama">' + R.esc(p.nama) +
            (p.kta ? ' <a class="p-kta" href="' + R.esc(p.kta) + '" target="_blank" rel="noopener">KTA</a>'
              : (p.statusKta === 'Belum Punya' ? ' <span class="p-kta belum">Belum punya KTA</span>' : '')) +
            tombolPenuh(p, nPenuh) +
          '</span>' +
          '<span class="p-ket">' + (p.hadir ? R.esc(p.waktuHadir.slice(-5)) + ' · ' + R.esc(p.cara) + buktiAbsen(p) : 'Belum hadir') + '</span>' +
          (p.hadir
            ? '<button class="btn btn-ghost btn-sm" data-act="batal-hadir" data-id="' + R.esc(p.id) + '" data-nama="' + R.esc(p.nama) + '">Batal</button>'
            : '<button class="btn btn-outline btn-sm" data-act="hadir" data-id="' + R.esc(p.id) + '">Absenkan</button>') +
          '</li>';
      }).join('') + '</ul>' +
    '</article>';
  }

  /** Link foto selfie dan lokasi untuk peserta yang absen lewat QR */
  function buktiAbsen(p) {
    var h = '';
    if (p.foto) h += ' · <button type="button" class="p-bukti" data-act="foto" data-id="' + R.esc(p.id) + '">Foto</button>';
    var ll = koordinat(p.lokasi);
    if (ll) h += ' · <a class="p-bukti" href="https://www.google.com/maps?q=' + ll + '" target="_blank" rel="noopener" title="' + R.esc(p.alamat || p.lokasi) + '">Lokasi</a>';
    return h;
  }

  function koordinat(teks) {
    var m = String(teks || '').match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    return m ? m[1] + ',' + m[2] : '';
  }

  function cariPeserta(id) {
    var hasil = null;
    data.pendaftaran.forEach(function (r) {
      r.peserta.forEach(function (p) { if (p.id === id) hasil = Object.assign({ pimpinan: r.pimpinan }, p); });
    });
    return hasil;
  }

  /** Foto Drive ditampilkan lewat thumbnail supaya bisa jadi <img> */
  function srcFoto(url) {
    if (/^data:/.test(url)) return url;
    var m = String(url).match(/[-\w]{25,}/);
    return m ? 'https://drive.google.com/thumbnail?id=' + m[0] + '&sz=w800' : url;
  }

  async function tampilFoto(id) {
    var p = cariPeserta(id);
    if (!p) return;
    var ll = koordinat(p.lokasi);
    var buka = await R.konfirmasi({
      ikon: 'kamera',
      judul: p.nama,
      pesan: p.pimpinan + ' · hadir ' + p.waktuHadir.slice(-5) + ' WITA',
      isi: '<div class="foto-modal"><img src="' + R.esc(srcFoto(p.foto)) + '" alt="Foto absen ' + R.esc(p.nama) + '">' +
        '<p>' + R.esc(p.alamat || 'Alamat tidak tersedia') + (p.lokasi ? '<br>' + R.esc(p.lokasi) : '') + '</p></div>',
      ok: ll ? 'Buka lokasi di peta' : 'Tutup',
      batal: ll ? 'Tutup' : false
    });
    if (buka && ll) window.open('https://www.google.com/maps?q=' + ll, '_blank', 'noopener');
  }

  /* ---------- Aksi ---------- */

  document.addEventListener('click', async function (e) {
    if (e.target.closest('#btn-login')) { e.preventDefault(); masuk(); return; }
    if (e.target.closest('#btn-logout')) { keluar(); return; }
    if (e.target.closest('#btn-refresh')) { refresh(); return; }
    if (e.target.closest('#btn-qr')) { e.preventDefault(); tampilQR(); return; }
    if (e.target.closest('#btn-uji')) { e.preventDefault(); if (data) ubahModeUji(!data.modeUji); return; }

    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act');
    var id = b.getAttribute('data-id');
    var aksi;

    var nama = b.getAttribute('data-nama') || id;
    if (act === 'lunas') {
      if (!(await R.konfirmasi({ judul: 'Tandai lunas?', pesan: nama + ' (' + id + ') akan ditandai sudah membayar SWO.', ok: 'Ya, lunas' }))) return;
      aksi = api('setBayar', { id: id, status: 'Lunas' });
    } else if (act === 'batal-lunas') {
      if (!(await R.konfirmasi({ judul: 'Batalkan status lunas?', pesan: 'Status bayar ' + nama + ' akan dikembalikan.', ok: 'Batalkan lunas', batal: 'Kembali', bahaya: true }))) return;
      aksi = api('setBayar', { id: id, status: b.getAttribute('data-bukti') === '1' ? 'Menunggu Verifikasi' : 'Belum Bayar' });
    } else if (act === 'penuh') {
      aksi = api('setPenuh', { idPeserta: id, penuh: true });
    } else if (act === 'batal-penuh') {
      if (!(await R.konfirmasi({ judul: 'Batalkan peserta penuh?', pesan: nama + ' akan kembali tercatat sebagai penggembira.', ok: 'Batalkan', batal: 'Kembali', bahaya: true }))) return;
      aksi = api('setPenuh', { idPeserta: id, penuh: false });
    } else if (act === 'foto') {
      tampilFoto(id);
      return;
    } else if (act === 'uji-mati') {
      ubahModeUji(false);
      return;
    } else if (act === 'hapus-uji') {
      if (!(await R.konfirmasi({ judul: 'Hapus data uji coba?', pesan: b.getAttribute('data-n') + ' pendaftaran "' + data.pimpinanUji + '" beserta pesertanya akan dihapus dari Sheet, dan foldernya di Drive dipindah ke sampah. Data pimpinan lain tidak tersentuh.', ok: 'Hapus', batal: 'Kembali', bahaya: true }))) return;
      aksi = api('hapusUji');
    } else if (act === 'hadir') {
      aksi = api('absenManual', { idPeserta: id, hadir: true });
    } else if (act === 'batal-hadir') {
      if (!(await R.konfirmasi({ judul: 'Batalkan kehadiran?', pesan: nama + ' akan kembali berstatus belum hadir.', ok: 'Batalkan hadir', batal: 'Kembali', bahaya: true }))) return;
      aksi = api('absenManual', { idPeserta: id, hadir: false });
    }
    if (!aksi) return;

    sibuk = true;
    b.disabled = true;
    b.textContent = '...';
    try {
      await aksi;
      await refresh();
    } catch (err) {
      // Biasanya karena operator lain sudah lebih dulu mengubah data ini
      R.toast(err.message, 'bad');
      b.disabled = false;
      refresh(true);
    } finally {
      sibuk = false;
    }
  });

  /** Pop-up QR absensi, dengan pilihan buka halaman cetak */
  async function tampilQR() {
    var url = new URL('../absen.html', location.href).href;
    var cetak = await R.konfirmasi({
      ikon: 'qr',
      judul: 'QR Absensi',
      pesan: 'Peserta scan QR ini untuk absen. QR hanya berfungsi saat absensi dibuka.',
      isi: '<div class="qr-kotak" id="qr-modal"></div><p class="qr-url">' + R.esc(url) + '</p>',
      ok: 'Buka halaman cetak',
      batal: 'Tutup',
      saatTampil: function (el) {
        var box = el.querySelector('#qr-modal');
        if (window.QRCode) {
          new QRCode(box, { text: url, width: 220, height: 220, colorDark: '#10302a', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
        } else {
          box.innerHTML = '<p class="muted">Gagal memuat QR. Cek koneksi internet.</p>';
        }
      }
    });
    if (cetak) window.open('../cetak-qr.html', '_blank');
  }

  // Tab ditutup: lepas status aktif supaya operator lain melihat akun ini kosong
  window.addEventListener('pagehide', function () {
    if (!pw || !$('#login-view').hidden) return;
    var url = window.RKW_CONFIG && window.RKW_CONFIG.API_URL;
    var body = JSON.stringify({ action: 'logout', password: pw, operator: op });
    if (url) {
      // keepalive: tetap terkirim walau tab sudah ditutup.
      // credentials omit: tanpa cookie akun Google, supaya tidak dibelokkan
      // ke pemilihan akun saat browser login lebih dari satu akun.
      try {
        fetch(url, {
          method: 'POST', body: body, keepalive: true, mode: 'no-cors', credentials: 'omit',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }
        });
      } catch (e) {}
    } else {
      var t = R.ambil('rkw_demo_operator') || {};
      delete t[op];
      R.simpan('rkw_demo_operator', t);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('#f-password')) { e.preventDefault(); masuk(); }
  });

  document.addEventListener('input', function (e) {
    if (e.target.matches('#q') && data) render();
  });

  document.addEventListener('change', async function (e) {
    if (e.target.matches('#filter') && data) render();
    if (e.target.matches('#toggle-absen')) {
      var buka = e.target.checked;
      var setuju = await R.konfirmasi(buka
        ? { judul: 'Buka absensi?', pesan: 'Peserta bisa langsung absen lewat scan QR.', ok: 'Buka absensi' }
        : { judul: 'Tutup absensi?', pesan: 'Scan QR tidak bisa dipakai lagi. Absen manual dari halaman ini tetap bisa.', ok: 'Tutup absensi', bahaya: true });
      if (!setuju) {
        e.target.checked = !buka;
        return;
      }
      e.target.disabled = true;
      try {
        await api('setAbsen', { buka: buka });
        await refresh();
        R.toast(buka ? 'Absensi dibuka.' : 'Absensi ditutup.', 'ok');
      } catch (err) {
        e.target.checked = !buka;
        R.toast(err.message, 'bad');
      } finally {
        e.target.disabled = false;
      }
    }
  });
})(window.RKW);
