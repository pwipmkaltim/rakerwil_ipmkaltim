/**
 * Logika halaman absen (dibuka dari scan QR statis).
 * Dipakai d/absen.html dan m/absen.html.
 *
 * Alur: pilih pimpinan > pilih nama > selfie (kamera langsung, bukan galeri)
 * > lokasi dicatat saat foto diambil > kirim.
 */
(function (R) {
  var $ = R.$, $$ = R.$$;
  var cfg = null;
  var dipilih = null;
  var namaDipilih = '';
  var KEY = 'rkw_absen';

  // Kamera & lokasi
  var stream = null;
  var watchId = null;
  var posTerakhir = null;   // posisi terbaru dari GPS
  var lokasiFoto = null;    // posisi yang dikunci saat foto diambil
  var fotoBlob = null;
  var lokasiGagal = '';
  var mengirim = false;

  document.addEventListener('DOMContentLoaded', muat);

  function view(nama) {
    ['#loading', '#error-box', '#v-tutup', '#v-sudah', '#v-form', '#v-foto', '#v-hasil'].forEach(function (v) {
      R.show(v, v === nama);
    });
    if (nama !== '#v-foto') matikanKameraLokasi();
  }

  async function muat() {
    view('#loading');
    try {
      cfg = await R.api('config');
    } catch (e) {
      $('#error-msg').textContent = e.message;
      view('#error-box');
      return;
    }
    $$('[data-isi]').forEach(function (el) {
      var v = cfg[el.getAttribute('data-isi')];
      if (v) el.textContent = v;
    });

    var sudah = R.ambil(KEY);
    if (sudah) {
      $('#sudah-nama').textContent = sudah.nama;
      $('#sudah-pimpinan').textContent = sudah.pimpinan;
      $('#sudah-waktu').textContent = sudah.waktu + ' WITA';
      view('#v-sudah');
      return;
    }
    if (!cfg.absenBuka) { view('#v-tutup'); return; }

    $('#a-pimpinan').innerHTML = '<option value="">Pilih asal pimpinan</option>' +
      cfg.terdaftar.map(function (p) { return '<option>' + R.esc(p) + '</option>'; }).join('');
    R.show('#a-nama-wrap', false);
    view('#v-form');
  }

  document.addEventListener('change', function (e) {
    if (e.target.matches('#a-pimpinan')) muatNama(e.target.value);
    if (e.target.name === 'peserta') {
      dipilih = e.target.value;
      namaDipilih = e.target.getAttribute('data-nama') || '';
      $$('.peserta-opsi').forEach(function (o) { o.classList.toggle('dipilih', o.querySelector('input').checked); });
      $('#btn-hadir').disabled = false;
    }
  });

  document.addEventListener('click', function (e) {
    if (e.target.closest('#btn-hadir')) keFoto();
    if (e.target.closest('#btn-ganti-nama')) view('#v-form');
    if (e.target.closest('#btn-jepret')) jepret();
    if (e.target.closest('#btn-ulang')) fotoUlang();
    if (e.target.closest('#btn-kirim-absen')) kirim();
    if (e.target.closest('#btn-kamera-ulang')) bukaKamera();
    if (e.target.closest('#btn-lokasi-ulang')) mulaiLokasi();
    if (e.target.closest('#btn-coba-lagi') || e.target.closest('#btn-cek-lagi')) muat();
  });

  async function muatNama(pimpinan) {
    dipilih = null;
    $('#btn-hadir').disabled = true;
    tulisErr('');
    if (!pimpinan) { R.show('#a-nama-wrap', false); return; }
    R.show('#a-nama-wrap', true);
    $('#a-nama-list').innerHTML = '<p class="muted">Memuat nama...</p>';
    try {
      var list = await R.api('absenNama', { pimpinan: pimpinan });
      if (!list.length) {
        $('#a-nama-list').innerHTML = '<p class="muted">Belum ada nama terdaftar.</p>';
        return;
      }
      $('#a-nama-list').innerHTML = list.map(function (p) {
        return '<label class="peserta-opsi' + (p.hadir ? ' hadir' : '') + '">' +
          '<input type="radio" name="peserta" value="' + R.esc(p.id) + '" data-nama="' + R.esc(p.nama) + '"' + (p.hadir ? ' disabled' : '') + '>' +
          '<span class="peserta-nama">' + R.esc(p.nama) + '</span>' +
          (p.hadir ? '<span class="badge ok">Sudah hadir</span>' : '<span class="radio-dot"></span>') +
          '</label>';
      }).join('');
    } catch (e) {
      $('#a-nama-list').innerHTML = '';
      tulisErr(e.message);
      if (/ditutup/i.test(e.message)) view('#v-tutup');
    }
  }

  function tulisErr(m) {
    var el = $('#absen-err');
    el.textContent = m;
    el.hidden = !m;
  }

  /* ---------- Selfie & lokasi ---------- */

  function keFoto() {
    if (!dipilih) return;
    $('#foto-nama').textContent = namaDipilih;
    view('#v-foto');
    fotoUlang(); // sekalian membuka kamera
    mulaiLokasi();
  }

  function tulisFotoErr(m) {
    var el = $('#foto-err');
    el.textContent = m;
    el.hidden = !m;
  }

  function browserDalamAplikasi() {
    return /Instagram|FBAN|FBAV|Line\/|TikTok|Twitter/i.test(navigator.userAgent);
  }

  function pesanKamera(html) {
    var el = $('#kamera-pesan');
    el.innerHTML = html;
    el.hidden = !html;
  }

  async function bukaKamera() {
    pesanKamera('');
    $('#btn-jepret').disabled = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext) {
      pesanKamera(teksKameraGagal('tidak-didukung'));
      return;
    }
    try {
      matikanKamera();
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false
      });
      var v = $('#kamera-video');
      v.srcObject = stream;
      await v.play().catch(function () {});
      $('#btn-jepret').disabled = false;
    } catch (e) {
      pesanKamera(teksKameraGagal(e && e.name === 'NotAllowedError' ? 'ditolak' : 'gagal'));
    }
  }

  function teksKameraGagal(jenis) {
    var isi;
    if (jenis === 'ditolak') {
      isi = '<b>Izin kamera ditolak.</b><span>Ketuk ikon gembok atau ⓘ di samping alamat web, izinkan <b>Kamera</b>, lalu coba lagi.</span>';
    } else if (jenis === 'tidak-didukung' || browserDalamAplikasi()) {
      isi = '<b>Kamera tidak bisa dibuka di browser ini.</b><span>Salin link halaman ini lalu buka lewat <b>Chrome</b> atau <b>Safari</b>.</span>';
    } else {
      isi = '<b>Kamera tidak bisa dibuka.</b><span>Pastikan kamera tidak sedang dipakai aplikasi lain, lalu coba lagi.</span>';
    }
    return isi + '<span class="kamera-pesan-kecil">Kalau tetap tidak bisa, silakan absen di meja registrasi.</span>' +
      '<button type="button" class="btn btn-outline btn-sm" id="btn-kamera-ulang">Coba lagi</button>';
  }

  function mulaiLokasi() {
    lokasiGagal = '';
    if (!navigator.geolocation) {
      lokasiGagal = 'Browser ini tidak bisa membaca lokasi. Buka lewat Chrome atau Safari, atau absen di meja registrasi.';
      tampilLokasi();
      return;
    }
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    tampilLokasi();
    watchId = navigator.geolocation.watchPosition(function (pos) {
      posTerakhir = { lat: pos.coords.latitude, lng: pos.coords.longitude, akurasi: pos.coords.accuracy };
      lokasiGagal = '';
      // Foto sudah diambil tapi lokasi baru masuk: kunci posisi pertama yang didapat
      if (fotoBlob && !lokasiFoto) lokasiFoto = posTerakhir;
      tampilLokasi();
    }, function (err) {
      if (posTerakhir) return; // sudah pernah dapat, abaikan gangguan sesaat
      lokasiGagal = err.code === 1
        ? 'Izin lokasi ditolak. Ketuk ikon gembok atau ⓘ di samping alamat web, izinkan Lokasi, lalu tekan Coba lagi. Pastikan GPS/Lokasi di HP juga menyala.'
        : 'Lokasi belum terbaca. Pastikan GPS/Lokasi di HP menyala, lalu tekan Coba lagi.';
      tampilLokasi();
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 });
  }

  function tampilLokasi() {
    var el = $('#lokasi-info');
    var pos = lokasiFoto || posTerakhir;
    if (lokasiGagal && !pos) {
      el.className = 'lokasi-info gagal';
      el.innerHTML = '<span class="lok-dot"></span><span>' + R.esc(lokasiGagal) + '</span>' +
        '<button type="button" class="btn btn-outline btn-sm" id="btn-lokasi-ulang">Coba lagi</button>';
    } else if (!pos) {
      el.className = 'lokasi-info cari';
      el.innerHTML = '<span class="lok-dot"></span><span>Mencari lokasi... Izinkan akses lokasi kalau diminta.</span>';
    } else {
      el.className = 'lokasi-info ok';
      el.innerHTML = '<span class="lok-dot"></span><span>' + (lokasiFoto ? 'Lokasi saat foto diambil' : 'Lokasi terbaca') +
        ': ' + pos.lat.toFixed(5) + ', ' + pos.lng.toFixed(5) + ' (±' + Math.round(pos.akurasi) + ' m) · ' +
        '<a href="https://www.google.com/maps?q=' + pos.lat + ',' + pos.lng + '" target="_blank" rel="noopener">lihat peta</a></span>';
    }
    perbaruiTombolKirim();
  }

  function perbaruiTombolKirim() {
    var btn = $('#btn-kirim-absen');
    if (mengirim) return; // jangan diubah oleh pembaruan GPS selama mengirim
    btn.disabled = !(fotoBlob && lokasiFoto);
    btn.textContent = !fotoBlob || lokasiFoto ? 'Kirim absen'
      : (lokasiGagal ? 'Lokasi belum terbaca' : 'Menunggu lokasi...');
  }

  function jepret() {
    var v = $('#kamera-video');
    if (!v.videoWidth) return;
    // Foto disimpan apa adanya (tidak dicerminkan), maksimal 720 px
    var skala = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
    var c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * skala);
    c.height = Math.round(v.videoHeight * skala);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    c.toBlob(function (b) {
      if (!b) { tulisFotoErr('Foto gagal diambil, coba lagi.'); return; }
      fotoBlob = b;
      lokasiFoto = posTerakhir; // dikunci di sini
      var img = $('#kamera-hasil');
      if (img.src) URL.revokeObjectURL(img.src);
      img.src = URL.createObjectURL(b);
      img.hidden = false;
      v.hidden = true;
      matikanKamera();
      R.show('#btn-jepret', false);
      R.show('#btn-ulang', true);
      R.show('#btn-kirim-absen', true);
      tulisFotoErr('');
      tampilLokasi();
    }, 'image/jpeg', 0.82);
  }

  function fotoUlang() {
    fotoBlob = null;
    lokasiFoto = null;
    var img = $('#kamera-hasil');
    img.hidden = true;
    $('#kamera-video').hidden = false;
    R.show('#btn-jepret', true);
    R.show('#btn-ulang', false);
    R.show('#btn-kirim-absen', false);
    tulisFotoErr('');
    if (!stream && $('#v-foto') && !$('#v-foto').hidden) bukaKamera();
    tampilLokasi();
  }

  function matikanKamera() {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null;
  }

  function matikanKameraLokasi() {
    matikanKamera();
    if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    posTerakhir = null;
  }

  async function kirim() {
    if (!fotoBlob || !lokasiFoto || mengirim) return;
    mengirim = true;
    var btn = $('#btn-kirim-absen');
    btn.disabled = true;
    btn.textContent = 'Mengirim...';
    $('#btn-ulang').disabled = true;
    tulisFotoErr('');
    var judul = 'Mencatat kehadiran';
    R.progres('Menyiapkan foto...', 15, judul);
    // Bar maju pelan selama menunggu server (unggah foto + cari alamat)
    var persen = 30;
    var jalan = setInterval(function () {
      persen = Math.min(90, persen + (90 - persen) * 0.12);
      R.progres('Mengirim foto dan lokasi...', persen, judul);
    }, 400);
    try {
      var foto = await R.fileKePayload(new File([fotoBlob], 'absen.jpg', { type: 'image/jpeg' }));
      R.progres('Mengirim foto dan lokasi...', persen, judul);
      var h = await R.api('absen', {
        idPeserta: dipilih, deviceId: R.deviceId(), foto: foto,
        lokasi: { lat: lokasiFoto.lat, lng: lokasiFoto.lng, akurasi: lokasiFoto.akurasi }
      });
      R.simpan(KEY, { nama: h.nama, pimpinan: h.pimpinan, waktu: h.waktu });
      $('#hasil-nama').textContent = h.nama;
      $('#hasil-pimpinan').textContent = h.pimpinan;
      $('#hasil-waktu').textContent = h.waktu + ' WITA';
      var al = $('#hasil-alamat');
      al.textContent = h.alamat ? 'Lokasi: ' + h.alamat : (h.lokasi ? 'Lokasi: ' + h.lokasi : '');
      al.hidden = !al.textContent;
      $('#hasil-bayar').innerHTML = infoBayar(h.statusBayar, h.totalBayar);
      clearInterval(jalan);
      R.progres('Selesai', 100, judul);
      await new Promise(function (r) { setTimeout(r, 300); });
      R.progres(null);
      view('#v-hasil');
    } catch (e) {
      clearInterval(jalan);
      R.progres(null);
      tulisFotoErr(e.message);
      if (/ditutup/i.test(e.message)) view('#v-tutup');
      else if (/sudah tercatat hadir|sudah dipakai absen|tidak ditemukan/i.test(e.message)) {
        view('#v-form');
        tulisErr(e.message);
        muatNama($('#a-pimpinan').value);
      }
    } finally {
      mengirim = false;
      $('#btn-ulang').disabled = false;
      perbaruiTombolKirim();
    }
  }

  function infoBayar(status, total) {
    if (status === 'Lunas') {
      return '<div class="info ok"><b>SWO sudah lunas.</b> Tidak ada pembayaran lagi.</div>';
    }
    if (status === 'Menunggu Verifikasi') {
      return '<div class="info warn"><b>Bukti transfer masih dicek bendahara.</b> Kalau perlu, konfirmasi di meja registrasi.</div>';
    }
    return '<div class="info bad"><b>SWO pimpinanmu belum dibayar.</b> Totalnya ' +
      R.rupiah(total) + ', silakan selesaikan di meja registrasi.</div>';
  }
})(window.RKW);
