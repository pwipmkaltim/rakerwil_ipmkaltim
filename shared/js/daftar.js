/**
 * Logika form pendaftaran. Dipakai d/index.html dan m/index.html.
 * Kedua halaman memakai ID/kelas elemen yang sama, hanya tampilannya yang beda.
 *
 * Alur: 1 Data Pimpinan -> 2 Data Peserta -> 3 Pembayaran -> 4 Selesai
 * Saat dikirim, berkas diupload satu per satu (action "unggah"),
 * lalu data disimpan (action "daftar").
 */
(function (R) {
  var $ = R.$, $$ = R.$$;
  var cfg = null;
  var step = 1;
  var selesai = false;
  var JUDUL_STEP = { 1: 'Data Pimpinan', 2: 'Data Peserta', 3: 'Pembayaran', 4: 'Selesai' };
  var MOBILE = document.body.getAttribute('data-ui') === 'm';

  // fileId hasil upload, supaya kalau kirim gagal di tengah, berkas yang sudah masuk tidak diupload ulang
  var cacheUnggah = {};

  var SVG_PANAH = '<svg class="pc-panah" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>';
  var SVG_KARTU = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2.5"/><path d="M13 10h5M13 14h3"/></svg>';
  var SVG_HAPUS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>';

  document.addEventListener('DOMContentLoaded', muat);

  async function muat() {
    R.show('#loading', true);
    R.show('#error-box', false);
    R.show('#form-wrap', false);
    try {
      cfg = await R.api('config');
    } catch (e) {
      $('#error-msg').textContent = e.message;
      R.show('#loading', false);
      R.show('#error-box', true);
      return;
    }
    isiKonfig();
    R.show('#loading', false);
    R.show('#form-wrap', true);
    keStep(1);
  }

  function isiKonfig() {
    $$('[data-isi]').forEach(function (el) {
      var v = cfg[el.getAttribute('data-isi')];
      if (v) el.textContent = v;
    });

    isiPimpinan();

    $('#rek-bank').textContent = cfg.bank || 'Belum diisi panitia';
    $('#rek-no').textContent = cfg.noRekening || '-';
    $('#rek-nama').textContent = cfg.atasNama || '-';
    $('#offline-batas').textContent = cfg.batasBayarOffline;
    $$('[data-maks-file]').forEach(function (el) { el.textContent = cfg.maksFileMB; });
    R.show('#nominal-warning', !cfg.swo);

    $('#peserta-list').innerHTML = '';
    tambahPeserta();
  }

  /** Isi dropdown pimpinan. Pilihan uji coba selalu bisa dipilih ulang. */
  function isiPimpinan() {
    var sel = $('#f-pimpinan');
    var lama = sel.value;
    sel.innerHTML = '<option value="">Pilih asal pimpinan</option>' + cfg.pimpinan.map(function (p) {
      var sudah = p !== cfg.pimpinanUji && cfg.terdaftar.indexOf(p) > -1;
      return '<option value="' + R.esc(p) + '"' + (sudah ? ' disabled' : '') + '>' +
        R.esc(p) + (sudah ? ' (sudah terdaftar)' : '') + '</option>';
    }).join('');
    var opt = lama && sel.querySelector('option[value="' + lama.replace(/"/g, '\\"') + '"]');
    if (opt && !opt.disabled) sel.value = lama;
  }

  // Tab dibuka lagi setelah ditinggal: perbarui daftar pimpinan yang sudah terdaftar
  document.addEventListener('visibilitychange', async function () {
    if (document.hidden || !cfg || step !== 1) return;
    try {
      var baru = await R.api('config');
      cfg.pimpinan = baru.pimpinan;
      cfg.pimpinanUji = baru.pimpinanUji;
      cfg.terdaftar = baru.terdaftar;
      isiPimpinan();
    } catch (e) {}
  });

  /* ---------- Kartu peserta ---------- */

  function tambahPeserta(fokus, diAtas) {
    var list = $('#peserta-list');
    if (list.children.length >= cfg.maksPeserta) {
      R.toast('Maksimal ' + cfg.maksPeserta + ' peserta.', 'bad');
      return null;
    }
    // Di HP, kartu lain ditutup supaya halaman tidak kepanjangan
    if (MOBILE) $$('.pc', list).forEach(function (c) { c.classList.remove('buka'); });

    var c = document.createElement('div');
    c.className = 'pc buka';
    c.innerHTML =
      '<button type="button" class="pc-head">' +
        '<span class="pc-no"></span>' +
        '<span class="pc-judul"></span>' +
        '<span class="pc-status"></span>' + SVG_PANAH +
      '</button>' +
      '<div class="pc-body">' +
        '<label class="pc-field pc-field-nama"><span class="label">Nama lengkap<span class="tag-pengisi" hidden>Pengisi form</span></span>' +
          '<input type="text" class="input pc-nama" autocomplete="off" autocapitalize="words" placeholder="Sesuai surat mandat"></label>' +
        '<div class="pc-field pc-field-kta"><span class="label">KTA</span>' +
          '<label class="file-drop file-drop-sm">' +
            '<input type="file" class="pc-kta" accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif">' +
            '<span class="ikon">' + SVG_KARTU + '</span>' +
            '<span class="teks"><b class="pc-kta-label">Unggah KTA</b><small>Foto atau PDF, maks. ' + cfg.maksFileMB + ' MB</small></span>' +
          '</label>' +
          '<label class="cek pc-cek"><input type="checkbox" class="pc-nokta"><span>Belum punya KTA</span></label>' +
        '</div>' +
        '<div class="field-err pc-err" hidden></div>' +
        '<button type="button" class="pc-hapus" aria-label="Hapus peserta">' + SVG_HAPUS + '<span>Hapus</span></button>' +
      '</div>';
    if (diAtas && list.firstChild) list.insertBefore(c, list.firstChild);
    else list.appendChild(c);
    nomori();
    perbaruiKartu(c);
    if (fokus) c.querySelector('.pc-nama').focus();
    return c;
  }

  /**
   * Kalau "Saya juga ikut sebagai peserta" dicentang, nama pengisi jadi kartu
   * peserta pertama (nama dikunci, diubah dari langkah 1). Kalau tidak, kartu itu dilepas.
   */
  function sinkronPengisi() {
    var ikut = $('#f-ikut').checked;
    var nama = R.rapikanNama($('#f-pengisi').value);
    var c = $('#peserta-list .pc.pc-pengisi');

    if (ikut) {
      if (!c) {
        // Pakai kartu pertama kalau masih kosong, selain itu buat kartu baru di paling atas
        var pertama = $('#peserta-list .pc');
        var kosong = pertama && !pertama.querySelector('.pc-nama').value.trim() && !pertama._kta &&
          !pertama.querySelector('.pc-nokta').checked;
        c = kosong ? pertama : tambahPeserta(false, true);
        if (!c) return;
        c.classList.add('pc-pengisi');
      }
      var input = c.querySelector('.pc-nama');
      input.value = nama;
      input.readOnly = true;
      c.querySelector('.tag-pengisi').hidden = false;
      // Kartu lain dengan nama yang sama (misal sempat diketik manual) dihapus supaya tidak dobel
      $$('#peserta-list .pc').forEach(function (x) {
        if (x !== c && R.rapikanNama(x.querySelector('.pc-nama').value).toLowerCase() === nama.toLowerCase() &&
            !x._kta && !x.querySelector('.pc-nokta').checked) x.remove();
      });
    } else if (c) {
      var adaIsi = c._kta || c.querySelector('.pc-nokta').checked;
      if (adaIsi) {
        // Sudah sempat diisi KTA: jangan dibuang, jadikan kartu biasa
        c.classList.remove('pc-pengisi');
        c.querySelector('.pc-nama').readOnly = false;
        c.querySelector('.tag-pengisi').hidden = true;
      } else {
        c.remove();
        if (!$('#peserta-list .pc')) tambahPeserta();
      }
    }
    nomori();
  }

  function nomori() {
    var cards = $$('#peserta-list .pc');
    cards.forEach(function (c, i) {
      c.querySelector('.pc-no').textContent = i + 1;
      c.querySelector('.pc-hapus').hidden = cards.length === 1 || c.classList.contains('pc-pengisi');
      perbaruiKartu(c);
    });
    $('#peserta-count').textContent = cards.length + ' peserta';
  }

  function dataKartu(c) {
    return {
      nama: R.rapikanNama(c.querySelector('.pc-nama').value),
      noKta: c.querySelector('.pc-nokta').checked,
      kta: c._kta || null
    };
  }

  function kartuLengkap(c) {
    var d = dataKartu(c);
    return !!d.nama && (d.noKta || !!d.kta);
  }

  function perbaruiKartu(c) {
    var d = dataKartu(c);
    var i = $$('#peserta-list .pc').indexOf(c) + 1;
    c.querySelector('.pc-judul').textContent = d.nama || 'Peserta ' + i;
    var ok = kartuLengkap(c);
    c.querySelector('.pc-status').innerHTML = ok
      ? '<span class="badge ok">Lengkap</span>'
      : '<span class="badge warn">Belum lengkap</span>';
    c.classList.toggle('lengkap', ok);
    var drop = c.querySelector('.file-drop');
    drop.classList.toggle('mati', d.noKta);
    c.querySelector('.pc-kta').disabled = d.noKta;
  }

  function errKartu(c, msg) {
    var el = c.querySelector('.pc-err');
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  async function pilihKta(input) {
    var c = input.closest('.pc');
    var f = input.files[0];
    var lbl = c.querySelector('.pc-kta-label');
    var drop = input.closest('.file-drop');
    c._kta = null;
    drop.classList.remove('terisi');
    lbl.textContent = 'Unggah KTA';
    if (f) {
      var pesan = R.cekFile(f, cfg.maksFileMB, R.TIPE_KTA);
      errKartu(c, pesan);
      if (pesan) {
        input.value = '';
      } else {
        lbl.textContent = 'Memproses...';
        c._kta = await R.kompresGambar(f);
        lbl.textContent = f.name + ' (' + R.ukuran(c._kta.size) + ')';
        drop.classList.add('terisi');
      }
    }
    perbaruiKartu(c);
  }

  /* ---------- Event ---------- */

  document.addEventListener('click', function (e) {
    if (e.target.closest('#btn-tambah-peserta')) tambahPeserta(true);
    var head = e.target.closest('.pc-head');
    if (head && MOBILE) head.parentNode.classList.toggle('buka');
    var h = e.target.closest('.pc-hapus');
    if (h) hapusPeserta(h.closest('.pc'));
    if (e.target.closest('#btn-lanjut')) lanjut();
    if (e.target.closest('#btn-kembali')) keStep(step - 1);
    if (e.target.closest('#btn-kirim')) kirim();
    if (e.target.closest('#btn-coba-lagi')) muat();
    if (e.target.closest('#btn-salin')) salinRekening();
    if (e.target.closest('#btn-daftar-lagi')) location.reload();
  });

  async function hapusPeserta(c) {
    var d = dataKartu(c);
    if (d.nama || d.kta) {
      var ok = await R.konfirmasi({
        judul: 'Hapus peserta?',
        pesan: (d.nama || 'Peserta ini') + ' akan dihapus dari daftar.',
        ok: 'Hapus', batal: 'Kembali', bahaya: true
      });
      if (!ok) return;
    }
    c.remove();
    nomori();
  }

  // Rapikan huruf besar-kecil nama dan nomor WA begitu kolom ditinggalkan
  document.addEventListener('focusout', function (e) {
    if (e.target.matches('.pc-nama, #f-pengisi')) {
      e.target.value = R.rapikanNama(e.target.value);
      var c = e.target.closest('.pc');
      if (c) perbaruiKartu(c);
    }
    if (e.target.matches('#f-wa')) {
      var wa = R.rapikanWa(e.target.value);
      if (wa) e.target.value = wa;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target.matches('.pc-nama')) {
      var c = e.target.closest('.pc');
      perbaruiKartu(c);
      errKartu(c, '');
    }
    if (e.target.matches('#f-pengisi')) err('#pengisi-err', '');
    if (e.target.matches('#f-wa')) err('#wa-err', '');
  });

  document.addEventListener('change', function (e) {
    if (e.target.matches('#f-mandat')) labelFile(e.target, '#mandat-label', '#mandat-err', R.TIPE_MANDAT);
    if (e.target.matches('#f-bukti')) labelFile(e.target, '#bukti-label', '#bukti-err', R.TIPE_BUKTI);
    if (e.target.matches('.pc-kta')) pilihKta(e.target);
    if (e.target.matches('.pc-nokta')) {
      var c = e.target.closest('.pc');
      if (e.target.checked) {
        var inp = c.querySelector('.pc-kta');
        inp.value = '';
        c._kta = null;
        c.querySelector('.pc-kta-label').textContent = 'Unggah KTA';
        c.querySelector('.file-drop').classList.remove('terisi');
      }
      errKartu(c, '');
      perbaruiKartu(c);
    }
    if (e.target.name === 'metode') pilihMetode();
    if (e.target.matches('#f-pimpinan')) { err('#pimpinan-err', ''); cacheUnggah = {}; }
  });

  // Peringatan kalau halaman ditutup saat form sudah diisi tapi belum terkirim
  window.addEventListener('beforeunload', function (e) {
    if (selesai || !cfg) return;
    var terisi = $('#f-pimpinan').value || $('#f-mandat').files.length ||
      $$('.pc-nama').some(function (i) { return i.value.trim(); });
    if (terisi) { e.preventDefault(); e.returnValue = ''; }
  });

  function labelFile(input, labelSel, errSel, aturan) {
    var f = input.files[0];
    var lbl = $(labelSel);
    var drop = input.closest('.file-drop');
    if (!f) {
      lbl.textContent = lbl.getAttribute('data-kosong');
      drop.classList.remove('terisi');
      return;
    }
    var pesan = R.cekFile(f, cfg.maksFileMB, aturan);
    err(errSel, pesan);
    if (pesan) {
      input.value = '';
      lbl.textContent = lbl.getAttribute('data-kosong');
      drop.classList.remove('terisi');
      return;
    }
    lbl.textContent = f.name + ' (' + R.ukuran(f.size) + ')';
    drop.classList.add('terisi');
  }

  /* ---------- Langkah ---------- */

  function keStep(n) {
    step = n;
    $$('[data-step]').forEach(function (s) { s.hidden = Number(s.getAttribute('data-step')) !== n; });
    $$('[data-ind]').forEach(function (el) {
      var i = Number(el.getAttribute('data-ind'));
      el.classList.toggle('active', i === n);
      el.classList.toggle('done', i < n);
    });
    var bar = $('#progress-bar');
    if (bar) bar.style.width = (n / 4 * 100) + '%';
    var lbl = $('#step-label');
    if (lbl) lbl.textContent = 'Langkah ' + n + ' dari 4 · ' + JUDUL_STEP[n];

    R.show('#btn-kembali', n === 2 || n === 3);
    R.show('#btn-lanjut', n === 1 || n === 2);
    R.show('#btn-kirim', n === 3);
    R.show('#actions', n !== 4);
    var teksLanjut = $('#btn-lanjut [data-teks]') || $('#btn-lanjut');
    if (teksLanjut && teksLanjut.hasAttribute('data-teks')) {
      teksLanjut.textContent = n === 1 ? 'Lanjut ke data peserta' : 'Lanjut ke pembayaran';
    }
    if (n === 3) hitung();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function err(sel, msg) {
    var el = $(sel);
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function gulirKeError() {
    var first = $$('.field-err').filter(function (e) { return !e.hidden; })[0];
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function lanjut() {
    if (step === 1) {
      var ok = true;
      if (!$('#f-pimpinan').value) { err('#pimpinan-err', 'Pilih asal pimpinan.'); ok = false; }

      var m = $('#f-mandat').files[0];
      var pesan = m ? R.cekFile(m, cfg.maksFileMB, R.TIPE_MANDAT) : 'Surat mandat wajib diunggah.';
      err('#mandat-err', pesan);
      if (pesan) ok = false;

      var pengisi = $('#f-pengisi');
      pengisi.value = R.rapikanNama(pengisi.value);
      if (!pengisi.value) { err('#pengisi-err', 'Isi nama pengisi form.'); ok = false; }

      var wa = R.rapikanWa($('#f-wa').value);
      if (!wa) { err('#wa-err', 'Nomor WA tidak valid. Contoh: 081234567890.'); ok = false; }
      else $('#f-wa').value = wa;

      if (!ok) return gulirKeError();
      sinkronPengisi();
      return keStep(2);
    }

    if (step === 2) {
      var cards = $$('#peserta-list .pc');
      var dilihat = {};
      var salah = null;
      cards.forEach(function (c) {
        c.querySelector('.pc-nama').value = R.rapikanNama(c.querySelector('.pc-nama').value);
        var d = dataKartu(c);
        var msg = '';
        if (!d.nama) msg = 'Nama belum diisi.';
        else if (dilihat[d.nama.toLowerCase()]) msg = 'Nama ini sudah ada di daftar.';
        else if (!d.noKta && !d.kta) msg = 'Unggah KTA, atau centang "Belum punya KTA".';
        if (d.nama) dilihat[d.nama.toLowerCase()] = true;
        errKartu(c, msg);
        perbaruiKartu(c);
        if (msg && !salah) salah = c;
      });
      if (salah) {
        if (MOBILE) salah.classList.add('buka');
        salah.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      return keStep(3);
    }
  }

  function daftarPeserta() {
    return $$('#peserta-list .pc').map(dataKartu);
  }

  function hitung() {
    $('#rincian').innerHTML =
      '<div class="rincian-row"><div><b>SWO</b><small>Sumbangan Wajib Organisasi</small></div>' +
        '<div class="rincian-hitung">1 pimpinan</div>' +
        '<div class="rincian-jumlah">' + R.rupiah(cfg.swo) + '</div></div>';
    $$('[data-total]').forEach(function (el) { el.textContent = R.rupiah(cfg.swo); });
    $('#ringkas-pimpinan').textContent = $('#f-pimpinan').value;
    $('#ringkas-nama').innerHTML = daftarPeserta().map(function (x) { return '<li>' + R.esc(x.nama) + '</li>'; }).join('');
    pilihMetode();
  }

  function pilihMetode() {
    var m = ($$('input[name="metode"]').filter(function (r) { return r.checked; })[0] || {}).value;
    R.show('#panel-transfer', m === 'transfer');
    R.show('#panel-offline', m === 'offline');
    $$('.metode-opsi').forEach(function (o) {
      o.classList.toggle('dipilih', o.querySelector('input').checked);
    });
    if (m) err('#metode-err', '');
  }

  function salinRekening() {
    var no = cfg.noRekening;
    if (!no) return;
    var done = function () { R.toast('Nomor rekening disalin.', 'ok'); };
    if (navigator.clipboard) navigator.clipboard.writeText(no).then(done, fallback);
    else fallback();
    function fallback() {
      var t = document.createElement('textarea');
      t.value = no; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      t.remove();
    }
  }

  /* ---------- Kirim ---------- */

  function kunciFile(pimpinan, jenis, nama, f) {
    return [pimpinan, jenis, nama || '', f.name, f.size, f.lastModified || 0].join('|');
  }

  async function unggah(pimpinan, item) {
    var k = kunciFile(pimpinan, item.jenis, item.nama, item.file);
    if (cacheUnggah[k]) return cacheUnggah[k];
    var hasil = await R.api('unggah', {
      pimpinan: pimpinan, jenis: item.jenis, nama: item.nama || '',
      file: await R.fileKePayload(item.file)
    });
    cacheUnggah[k] = hasil.fileId;
    return hasil.fileId;
  }

  async function kirim() {
    var metode = ($$('input[name="metode"]').filter(function (r) { return r.checked; })[0] || {}).value;
    var ok = true;
    if (!metode) { err('#metode-err', 'Pilih cara pembayaran.'); ok = false; }
    var bukti = $('#f-bukti').files[0];
    if (metode === 'transfer') {
      var p = bukti ? R.cekFile(bukti, cfg.maksFileMB, R.TIPE_BUKTI) : 'Bukti transfer wajib diunggah.';
      err('#bukti-err', p);
      if (p) ok = false;
    }
    if (!$('#f-setuju').checked) { err('#setuju-err', 'Centang dulu untuk melanjutkan.'); ok = false; }
    else err('#setuju-err', '');
    if (!ok) return gulirKeError();

    var btn = $('#btn-kirim');
    btn.disabled = true;
    $('#btn-kembali').disabled = true;
    err('#kirim-err', '');

    var pimpinan = $('#f-pimpinan').value;
    var peserta = daftarPeserta();
    var antrian = [{ jenis: 'mandat', file: $('#f-mandat').files[0], label: 'surat mandat' }];
    if (metode === 'transfer') antrian.push({ jenis: 'bukti', file: await R.kompresGambar(bukti), label: 'bukti transfer' });
    peserta.forEach(function (x) {
      if (!x.noKta) antrian.push({ jenis: 'kta', nama: x.nama, file: x.kta, label: 'KTA ' + x.nama });
    });

    var total = antrian.length + 1;
    try {
      var id = {};
      for (var i = 0; i < antrian.length; i++) {
        var it = antrian[i];
        R.progres('Mengunggah ' + it.label + ' (' + (i + 1) + ' dari ' + antrian.length + ')', i / total * 100);
        var fileId = await unggah(pimpinan, it);
        if (it.jenis === 'kta') id['kta:' + it.nama] = fileId;
        else id[it.jenis] = fileId;
      }
      R.progres('Menyimpan data pendaftaran...', antrian.length / total * 100);
      var hasil = await R.api('daftar', {
        pimpinan: pimpinan,
        pengisi: $('#f-pengisi').value,
        wa: $('#f-wa').value,
        metode: metode,
        mandatId: id.mandat,
        buktiId: id.bukti || '',
        peserta: peserta.map(function (x) {
          return { nama: x.nama, punyaKta: !x.noKta, ktaId: x.noKta ? '' : id['kta:' + x.nama] };
        })
      });
      R.progres('Selesai', 100);
      selesai = true;
      R.progres(null);
      tampilHasil(hasil);
    } catch (e) {
      R.progres(null);
      R.toast(e.message, 'bad');
      err('#kirim-err', e.message + ' Berkas yang sudah terunggah tidak perlu diulang, tekan Kirim lagi.');
    } finally {
      btn.disabled = false;
      $('#btn-kembali').disabled = false;
    }
  }

  function tampilHasil(h) {
    $('#hasil-id').textContent = h.id;
    $('#hasil-pimpinan').textContent = h.pimpinan;
    $('#hasil-pengisi').textContent = h.pengisi + ' (' + h.wa + ')';
    $('#hasil-waktu').textContent = h.waktu + ' WITA';
    $('#hasil-nama').innerHTML = h.peserta.map(function (x) {
      return '<li><span class="hp-nama">' + R.esc(x.nama) + '</span>' +
        (x.punyaKta
          ? '<span class="hp-kta ada"><span class="hp-pjg">KTA terlampir</span><span class="hp-pdk">Ada KTA</span></span>'
          : '<span class="hp-kta belum"><span class="hp-pjg">Belum punya KTA</span><span class="hp-pdk">Belum KTA</span></span>') +
        '</li>';
    }).join('');
    $('#hasil-jumlah').textContent = '(' + h.peserta.length + ' orang)';
    $('#hasil-total').textContent = R.rupiah(h.total);
    $('#hasil-status').innerHTML = R.badgeBayar(h.statusBayar);
    $('#hasil-catatan').textContent = h.metode === 'transfer'
      ? 'Bukti transfer sudah kami terima dan akan dicek bendahara. Status berubah menjadi Lunas setelah diverifikasi.'
      : 'Siapkan pembayaran SWO ' + R.rupiah(h.total) + ' dan bayarkan di meja registrasi. ' + cfg.batasBayarOffline;
    keStep(4);
  }
})(window.RKW);
