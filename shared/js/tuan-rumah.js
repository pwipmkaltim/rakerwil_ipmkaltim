/**
 * Halaman pemilihan tuan rumah agenda (tuan-rumah/). Dipakai
 * d/tuan-rumah.html dan m/tuan-rumah.html.
 *
 * Tanpa login: pilih pimpinan > konfirmasi > ketuk agenda (nomor sesuai
 * urutan ketukan) > kirim. Satu pimpinan hanya bisa mengirim sekali,
 * dikunci di server.
 */
(function (R) {
  var $ = R.$, $$ = R.$$;
  var info = null;      // { agenda, pimpinan, sudah }
  var pimpinan = '';
  var dipilih = [];     // id agenda sesuai urutan ketukan

  document.addEventListener('DOMContentLoaded', muat);

  function view(nama) {
    ['#loading', '#error-box', '#v-pimpinan', '#v-agenda', '#v-hasil'].forEach(function (v) {
      R.show(v, v === nama);
    });
    window.scrollTo({ top: 0 });
  }

  async function muat() {
    view('#loading');
    try {
      info = await R.api('tuanRumah');
    } catch (e) {
      $('#error-msg').textContent = e.message;
      view('#error-box');
      return;
    }
    isiPimpinan();
    view('#v-pimpinan');
  }

  function isiPimpinan() {
    var sel = $('#t-pimpinan');
    if (!info.pimpinan.length) {
      sel.innerHTML = '<option value="">Belum ada pimpinan terdaftar</option>';
      $('#btn-t-lanjut').disabled = true;
      return;
    }
    sel.innerHTML = '<option value="">Pilih asal pimpinan</option>' + info.pimpinan.map(function (p) {
      var sudah = info.sudah.indexOf(p) > -1;
      return '<option value="' + R.esc(p) + '"' + (sudah ? ' disabled' : '') + '>' +
        R.esc(p) + (sudah ? ' (sudah mengirim)' : '') + '</option>';
    }).join('');
    $('#btn-t-lanjut').disabled = true;
  }

  function tulisErr(sel, m) {
    var el = $(sel);
    el.textContent = m;
    el.hidden = !m;
  }

  /* ---------- Langkah 1 ---------- */

  async function lanjut() {
    var p = $('#t-pimpinan').value;
    if (!p) return;
    var ok = await R.konfirmasi({
      judul: 'Mengisi sebagai ' + p + '?',
      pesan: 'Pilihan hanya bisa dikirim satu kali dan dicatat atas nama ' + p +
        '. Pastikan ini benar pimpinanmu, karena pilihan yang salah ikut terbawa ke pimpinan lain.',
      ok: 'Ya, ini pimpinan kami',
      batal: 'Ganti pimpinan'
    });
    if (!ok) return;
    pimpinan = p;
    dipilih = [];
    $('#t-sebagai').textContent = p;
    tulisErr('#t-kirim-err', '');
    renderAgenda();
    view('#v-agenda');
  }

  /* ---------- Langkah 2 ---------- */

  function renderAgenda() {
    var grup = [];
    info.agenda.forEach(function (a) {
      var g = grup.filter(function (x) { return x.bidang === a.bidang; })[0];
      if (!g) { g = { bidang: a.bidang, list: [] }; grup.push(g); }
      g.list.push(a);
    });
    $('#t-agenda-list').innerHTML = grup.map(function (g) {
      return '<section class="tr-grup"><h3>' + R.esc(g.bidang) + '</h3>' +
        g.list.map(function (a) {
          return '<button type="button" class="agenda-opsi" data-agenda="' + R.esc(a.id) + '" aria-pressed="false">' +
            '<span class="agenda-no" aria-hidden="true"></span>' +
            '<span class="agenda-nama">' + R.esc(a.nama) + '</span>' +
            '</button>';
        }).join('') + '</section>';
    }).join('');
    perbaruiNomor();
  }

  function ketuk(id) {
    var i = dipilih.indexOf(id);
    if (i > -1) dipilih.splice(i, 1); else dipilih.push(id);
    perbaruiNomor();
  }

  function perbaruiNomor() {
    $$('.agenda-opsi').forEach(function (b) {
      var n = dipilih.indexOf(b.getAttribute('data-agenda'));
      b.classList.toggle('dipilih', n > -1);
      b.setAttribute('aria-pressed', n > -1 ? 'true' : 'false');
      b.querySelector('.agenda-no').textContent = n > -1 ? String(n + 1) : '';
    });
    $('#t-jumlah').textContent = dipilih.length
      ? dipilih.length + ' agenda dipilih'
      : 'Belum ada agenda dipilih';
  }

  function namaAgenda(id) {
    var a = info.agenda.filter(function (x) { return x.id === id; })[0];
    return a ? a.nama : id;
  }

  async function kirim() {
    var daftar = dipilih.length
      ? '<ol class="tr-ringkas">' + dipilih.map(function (id) { return '<li>' + R.esc(namaAgenda(id)) + '</li>'; }).join('') + '</ol>'
      : '<p class="tr-ringkas-kosong">Tidak memilih agenda apa pun.</p>';
    var ok = await R.konfirmasi({
      judul: 'Kirim pilihan ' + pimpinan + '?',
      pesan: 'Setelah dikirim, pilihan tidak bisa diubah lagi dari halaman ini.',
      isi: daftar,
      ok: 'Kirim',
      batal: 'Periksa lagi'
    });
    if (!ok) return;

    var btn = $('#btn-t-kirim');
    btn.disabled = true;
    tulisErr('#t-kirim-err', '');
    R.progres('Mengirim pilihan ' + pimpinan + '...', 60, 'Mengirim pilihan');
    try {
      var h = await R.api('kirimTuanRumah', { pimpinan: pimpinan, pilihan: dipilih });
      R.progres(null);
      $('#h-pimpinan').textContent = h.pimpinan;
      $('#h-waktu').textContent = 'Dikirim ' + h.waktu + ' WITA';
      $('#h-list').innerHTML = h.pilihan.length
        ? '<h3>Agenda yang dipilih</h3><ol class="tr-ringkas">' + h.pilihan.map(function (a) {
            return '<li><b>' + R.esc(a.nama) + '</b><small>' + R.esc(a.bidang) + '</small></li>';
          }).join('') + '</ol>'
        : '<p class="tr-ringkas-kosong">' + R.esc(h.pimpinan) + ' tidak memilih agenda apa pun.</p>';
      view('#v-hasil');
    } catch (e) {
      R.progres(null);
      if (/sudah mengirim/i.test(e.message)) {
        // Pimpinan ini sudah mengirim dari perangkat lain: kembali ke langkah 1
        await muat();
        tulisErr('#t-pimpinan-err', e.message);
      } else {
        tulisErr('#t-kirim-err', e.message);
      }
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- Event ---------- */

  document.addEventListener('change', function (e) {
    if (e.target.matches('#t-pimpinan')) {
      $('#btn-t-lanjut').disabled = !e.target.value;
      tulisErr('#t-pimpinan-err', '');
    }
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-agenda]');
    if (a) { ketuk(a.getAttribute('data-agenda')); return; }
    if (e.target.closest('#btn-t-lanjut')) lanjut();
    if (e.target.closest('#btn-t-kirim')) kirim();
    if (e.target.closest('#btn-coba-lagi')) muat();
    if (e.target.closest('#btn-t-ganti')) {
      dipilih = []; // pilihan yang sudah diketuk ikut dibuang
      view('#v-pimpinan');
    }
  });
})(window.RKW);
