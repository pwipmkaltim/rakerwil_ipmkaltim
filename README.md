# Pendaftaran & Absensi Rakerwil PW IPM Kalimantan Timur

Website statis (GitHub Pages) untuk pendaftaran peserta Rapat Kerja Wilayah per pimpinan dan absensi saat hari H. Datanya disimpan di Google Sheets lewat Google Apps Script.

## Halaman

| Alamat | Untuk | Isi |
|---|---|---|
| `index.html` | Pimpinan | Form pendaftaran 4 langkah: data pimpinan (surat mandat, kontak pengisi), data peserta (nama, KTA), pembayaran SWO, selesai |
| `absen.html` | Peserta di hari H | Dibuka dari scan QR. Pilih asal pimpinan, pilih nama, selfie, lokasi dicatat otomatis |
| `admin.html` | Panitia meja registrasi | Login sebagai Operator 1 atau 2. Buka/tutup absensi, lihat status hadir dan bayar, tandai lunas, absen manual |
| `cetak-qr.html` | Panitia | QR statis menuju `absen.html`, siap dicetak A4 |
| `tuan-rumah/` | Peserta penuh tiap PD | Pemilihan tuan rumah agenda. Tidak ditautkan dari halaman lain, link dibagikan panitia |

Ketiga halaman pertama otomatis mengarahkan ke tampilan HP (`m/`) atau desktop (`d/`). Di bawah setiap halaman ada link untuk pindah tampilan secara manual.

## Struktur folder

```
index.html, absen.html, admin.html   pintu masuk, deteksi perangkat
cetak-qr.html                        halaman cetak QR absensi
d/                                   tampilan desktop (HTML + css/desktop.css)
m/                                   tampilan mobile  (HTML + css/mobile.css)
shared/css/base.css                  warna dan komponen bersama
shared/js/config.js                  URL backend
shared/js/util.js                    fungsi bantu (rapikan nama, rupiah, dll)
shared/js/api.js                     pemanggil backend
shared/js/mock.js                    backend tiruan untuk mode demo
shared/js/daftar.js                  logika form pendaftaran
shared/js/absen.js                   logika absensi
shared/js/admin.js                   logika meja registrasi
backend/Code.gs                      kode Google Apps Script
```

Halaman `d/` dan `m/` memakai ID elemen yang sama, jadi logika JS cukup ditulis sekali di `shared/js/`.

## Yang perlu diganti nanti

| Mau ganti apa | File | Bagian |
|---|---|---|
| Nominal SWO | `backend/Code.gs` (di editor Apps Script) | `CONFIG.SWO` |
| Bank, nomor rekening, atas nama | `backend/Code.gs` | `CONFIG.BANK`, `CONFIG.NO_REKENING`, `CONFIG.ATAS_NAMA` |
| Daftar asal pimpinan | `backend/Code.gs` | `CONFIG.PIMPINAN` |
| Kalimat batas bayar di tempat | `backend/Code.gs` | `CONFIG.BATAS_BAYAR_OFFLINE` |
| Password operator | Apps Script > Project Settings > Script Properties | `ADMIN_PASSWORD_1`, `ADMIN_PASSWORD_2` |
| URL backend | `shared/js/config.js` | `API_URL` |
| Warna hijau | `shared/css/base.css` | `--g1` dan `--g2` di `:root` |

Setelah mengubah `Code.gs` di editor Apps Script, lakukan **Deploy > Manage deployments > Edit > Version: New version > Deploy**. Kalau tidak, perubahan tidak terbaca website.

Catatan: salinan `backend/Code.gs` di repo ini bersifat publik. Jangan tulis password di file itu.

## Setup backend

1. Buat Google Sheets baru (misal "Database Rakerwil").
2. Buka **Extensions > Apps Script**. Hapus isi `Code.gs` bawaan, tempel isi `backend/Code.gs` dari repo ini.
3. Isi bagian `CONFIG` (nominal, rekening). Boleh dikosongkan dulu.
4. **Project Settings** (ikon roda gigi):
   - Time zone: `(GMT+08:00) Makassar`
   - Script Properties > Add: `ADMIN_PASSWORD_1` dan `ADMIN_PASSWORD_2`, isi dengan password yang berbeda untuk tiap operator. Kalau `ADMIN_PASSWORD_1` belum ada, Operator 1 memakai `ADMIN_PASSWORD` yang lama.
5. Kembali ke editor, pilih fungsi `setup` lalu **Run**. Kalau sheet versi lama sudah ada (kolomnya beda), `setup` mengganti namanya jadi "Pendaftaran (lama ...)" dan membuat sheet baru. Izinkan akses Sheets dan Drive. Sheet `Pendaftaran`, `Peserta`, dan folder Drive untuk berkas akan dibuat otomatis.
6. **Deploy > New deployment > Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Salin URL yang berakhiran `/exec`, tempel ke `API_URL` di `shared/js/config.js`, commit, push.

Selama `API_URL` kosong, website berjalan dalam **mode demo**: data hanya disimpan di browser yang sedang dipakai, password kedua operator `admin`. Mode ini cuma untuk melihat tampilan.

## Data di Google Sheets

- **Pendaftaran**: satu baris per pimpinan, termasuk nama dan No. WA pengisi form. Kolom `Status Bayar` berisi `Belum Bayar`, `Menunggu Verifikasi`, atau `Lunas`. Boleh diubah langsung dari Sheets, asal tulisannya persis sama.
- **Peserta**: satu baris per nama, berisi status KTA (`Ada` / `Belum Punya`), link KTA, status hadir, waktu hadir, cara absen (Scan QR atau Manual), dan untuk absen lewat QR: link foto selfie, koordinat lokasi, serta perkiraan alamatnya.

Berkas masuk ke folder Drive "Berkas Rakerwil PW IPM Kaltim", dipisah per pimpinan:

```
PD IPM Samarinda/
├── Mandat_PD IPM Samarinda.pdf
├── Bukti Bayar_PD IPM Samarinda.jpg
└── KTA/
    ├── KTA_Andi Pratama.jpg
    └── KTA_Dewi Lestari.pdf
```

Link berkas bisa dibuka siapa saja yang memegang link (bisa dimatikan lewat `CONFIG.BERKAS_BISA_DIBUKA_DENGAN_LINK`).

## Aturan yang berlaku

- Satu pimpinan hanya bisa mendaftar sekali. Pimpinan yang sudah terdaftar muncul abu-abu di dropdown. Kalau ada perubahan, hapus barisnya di kedua sheet lalu daftar ulang, atau edit langsung di Sheets. Baris yang kolom ID-nya kosong dianggap tidak ada.
- Nama peserta dan nama pengisi otomatis dirapikan: `mUHAMMAD   arif` jadi `Muhammad Arif`. Nomor WA dirapikan jadi format `08...`.
- Biaya cuma SWO, sekali per pimpinan, berapa pun jumlah pesertanya.
- KTA wajib diunggah, kecuali peserta mencentang "Belum punya KTA".
- Foto KTA diperkecil otomatis di browser sebelum diunggah. Berkas diunggah satu per satu; kalau gagal di tengah, yang sudah masuk tidak diunggah ulang.
- Halaman pendaftaran selalu terbuka. Halaman absensi hanya bisa dipakai setelah dibuka dari `admin.html`.

## Uji coba alur pendaftaran

Di halaman admin ada tombol **Uji coba**. Kalau ditampilkan, pilihan "Uji Coba (Testing)" muncul paling bawah di daftar asal pimpinan, baik di form pendaftaran maupun di absensi (setelah didaftarkan).

- Pilihan ini boleh didaftarkan berkali-kali, tidak pernah berstatus "sudah terdaftar".
- Pendaftarannya muncul di admin dengan tanda "Uji coba", jadi alur tandai lunas dan absen bisa dicoba juga.
- Tombol **Hapus data uji coba** menghapus semua baris uji coba di kedua sheet dan memindahkan foldernya di Drive ke sampah. Data pimpinan lain tidak tersentuh.
- Sembunyikan lagi pilihan ini dan hapus datanya sebelum pendaftaran dibuka untuk umum, karena angka ringkasan di admin ikut menghitung data uji coba.

Nama pilihannya bisa diganti di `CONFIG.PIMPINAN_UJI`.

## Dua operator meja registrasi

Halaman admin bisa dipakai dua orang sekaligus, masing-masing dengan password sendiri.

- Di layar login ada pilihan Operator 1 dan Operator 2. Yang sedang dipakai diberi tanda "Sedang aktif", dan pilihan otomatis pindah ke operator yang masih tersedia.
- Halaman admin melapor ke server tiap 20 detik. Menekan Keluar atau menutup tab langsung melepas status aktif. Kalau sinyal tutup tab tidak sampai (misalnya HP mati, browser di-force close, atau internet putus), status lepas sendiri paling lama 45 detik kemudian.
- Di dashboard terlihat kamu login sebagai operator berapa dan apakah operator lain sedang aktif.
- Kalau dua operator mengurus orang yang sama, yang kedua mendapat pesan, misalnya "Andi sudah tercatat hadir pukul 08.40 (Scan QR)", lalu data dimuat ulang. Tidak ada data yang tertimpa.
- Kolom `Cara Absen` mencatat siapa yang mengabsenkan: `Scan QR`, `Manual (Operator 1)`, atau `Manual (Operator 2)`.

## Halaman admin

Admin dibagi tiga tab:

- **Kehadiran**: satu bagian per pimpinan yang bisa dibuka-tutup. Saat tertutup tampil ringkasan "Hadir 3/10" dan "Penuh 2/3". Saat dibuka, peserta tampil sebagai tabel (No, Nama, KTA, Kehadiran, Peserta penuh, Aksi). Pencarian dan filter otomatis membuka bagian yang cocok.
- **Pembayaran**: satu baris per pimpinan. Yang menunggu verifikasi tampil paling atas dengan latar kuning.
- **Tuan Rumah**: link halaman pemilihan (tombol salin), rekap per agenda, dan pilihan per pimpinan dengan tombol Reset.

Tab terakhir yang dibuka diingat di browser.

## Pemilihan tuan rumah agenda

Alamat: `.../tuan-rumah/`. Halaman ini tidak ditautkan dari mana pun; bagikan link-nya ke PD saat pemilihan dimulai (tombol **Salin link** ada di tab Tuan Rumah).

1. Pilih asal pimpinan (hanya pimpinan yang sudah terdaftar; "Uji Coba (Testing)" ikut muncul selama mode uji coba menyala), lalu konfirmasi lewat pop-up peringatan.
2. Ketuk agenda yang diminati. Nomor muncul sesuai urutan ketukan; nomor ini hanya penanda urutan, bukan prioritas. Boleh memilih semua, boleh juga tidak memilih.
3. Kirim. Satu pimpinan hanya bisa mengirim sekali (dikunci di server). Kalau salah kirim, admin menekan **Reset** di tab Tuan Rumah.

Daftar agenda ada di `CONFIG.AGENDA` (`id`, `nama`, `bidang`). Jangan ubah `id` setelah pemilihan dimulai. Hasil tersimpan di sheet **Pemilihan Tuan Rumah**. Penetapan tuan rumah tetap diputuskan PW, halaman ini hanya rujukan.

## Peserta penuh dan penggembira

Setiap pimpinan punya paling banyak 3 peserta penuh (punya hak suara di forum). Peserta lain dihitung penggembira.

- Peserta tidak memilih sendiri. Setelah absen, peserta penuh melapor ke meja registrasi, lalu operator menekan **+ Peserta penuh** di samping namanya.
- Hanya peserta yang sudah hadir yang bisa ditandai. Kalau sudah 3, tombol peserta lain terkunci sampai salah satu dibatalkan. Batas ini juga dicek di server, jadi dua operator tidak bisa melewatinya.
- Kartu pimpinan menampilkan "Penuh 2/3", ringkasan atas menampilkan total peserta penuh, dan filter "Peserta penuh" menyaring daftar.
- Kolom `Status Peserta` di sheet Peserta berisi `Peserta Penuh` atau `Penggembira`, dan `Ditandai Oleh` mencatat operatornya. Membatalkan kehadiran ikut membatalkan status peserta penuh.
- Batasnya diatur di `CONFIG.MAKS_PESERTA_PENUH`.

## Absen dengan selfie dan lokasi

1. Peserta scan QR, pilih asal pimpinan dan nama.
2. Kamera depan terbuka langsung di halaman. Foto tidak bisa diambil dari galeri.
3. Lokasi HP dibaca sejak halaman kamera terbuka dan dikunci saat tombol foto ditekan. Tanpa izin lokasi, absen tidak bisa dikirim. Tidak ada batas radius, panitia yang menilai sendiri.
4. Foto masuk ke folder Drive `Absen/` dengan nama `Absen_<nama> (<pimpinan>).jpg`. Alamat dicari dari koordinat memakai layanan Maps bawaan Apps Script.
5. Di admin, peserta yang absen lewat QR punya link **Foto** (pop-up) dan **Lokasi** (Google Maps).

Kalau kamera atau lokasi tidak bisa dipakai, misalnya karena link dibuka dari browser bawaan Instagram atau izinnya ditolak, halaman memberi petunjuk. Kalau tetap tidak bisa, peserta diabsenkan manual di meja registrasi (tanpa foto dan lokasi). Membatalkan kehadiran dari admin ikut membuang foto absennya.

Kolom baru (`Foto Absen`, `Lokasi Absen`, `Alamat Absen`) ditambahkan otomatis di ujung kanan sheet Peserta saat pertama dipakai, data lama tidak dipindah.

## Soal QR statis

QR statis cuma berisi link, jadi tidak bisa membedakan orang yang benar-benar di lokasi dengan orang yang menerima foto QR dari grup. Deteksi IP juga tidak membantu karena peserta memakai wifi atau jaringan seluler yang sama. Pengaman yang dipasang:

1. Absensi hanya aktif saat dibuka panitia. Buka ketika registrasi dimulai, tutup setelah selesai.
2. Satu HP hanya bisa mengabsenkan satu nama.
3. Nama yang sudah hadir tidak bisa diabsen ulang.
4. Panitia bisa membatalkan kehadiran yang janggal dan mengabsenkan manual dari meja registrasi.

## Menjalankan di komputer sendiri

```bash
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000`.
