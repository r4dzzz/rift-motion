# Rift Motion

[![MIT](docs/badges/mit.svg)](LICENSE) [![JavaScript](docs/badges/javascript.svg)](skills/rift-motion/assets/starter) [![Node.js 22+](docs/badges/node.svg)](https://nodejs.org/) [![npm](docs/badges/npm.svg)](https://docs.npmjs.com/) [![FFmpeg](docs/badges/ffmpeg.svg)](https://ffmpeg.org/)

[English](README.md) · [Bahasa Indonesia](README.id.md) · [Situs](https://skills.radea.ai.id) · [Contoh hasil](https://skills.radea.ai.id/examples) · [Panduan](https://skills.radea.ai.id/docs?lang=id#questions)

Buat motion graphic dari video referensi atau deskripsi singkat dengan Codex atau agen coding lain. Ganti judul atau logo sekali, pertahankan tempo adegannya, lalu render ulang ke MP4. Lapisan visual, lintasan gerak, dan waktu tiap adegan tetap bisa diedit di file lokal.

**[Coba demo enam detik](docs/verification.md#render-a-six-second-demo)** · [Gunakan dengan Codex](docs/codex.md) · [Proyek dan pengelola](MAINTAINERS.md) · [Riwayat perubahan](CHANGELOG.md)

Keenam skill dan alat render lokal tersedia dengan [lisensi MIT](LICENSE). [Tes pelacakan objek](docs/verification.md#check-a-disappearing-cursor) membuat klip sendiri. Kamu bisa menjalankannya tanpa API key, paket audio berbayar, atau aplikasi penyunting video.

## Contoh video

| **Ask Radea AI** · 0:27 | **Eureka Launch** · 0:30 |
| :---: | :---: |
| [![Tonton Ask Radea AI](docs/previews/assistant.gif)](https://skills.radea.ai.id/films/assistant.mp4) | [![Tonton Eureka Launch](docs/previews/launch.gif)](https://skills.radea.ai.id/films/launch.mp4) |
| [▶ Tonton MP4](https://skills.radea.ai.id/films/assistant.mp4) · [Bandingkan dengan referensi](https://skills.radea.ai.id/examples#assistant) | [▶ Tonton MP4](https://skills.radea.ai.id/films/launch.mp4) · [Bandingkan dengan referensi](https://skills.radea.ai.id/examples#launch) |

## Mulai di sini

```sh
npx skills add r4dzzz/rift-motion
```

1. Pilih **rift-motion** untuk membuat video dari awal sampai selesai. Gunakan tombol panah untuk berpindah, Spasi untuk memilih, dan Enter untuk melanjutkan. Pilih **Select All** jika ingin memasang kelima skill tambahan juga.
2. Pilih agen dan lokasi instalasi. Buka sesi agen baru.
3. Panggil `$rift-motion`. Tempel tautan video atau unggah klip, lalu kirim bahan penggantinya. Satu logo, satu kalimat, tangkapan layar, atau folder produk sudah bisa cukup.

> $rift-motion Ini referensi dan bahan saya.

**Baru di v1.4** · Agen memeriksa video dan mencocokkan bahan dengan adegannya. Font, gerakan dan durasi mengikuti referensi. Kalau sudah jelas, agen langsung membuat MP4 dan proyek yang bisa diedit.

| Yang kamu kirim | Yang dilakukan agen |
| --- | --- |
| Video dan logo | Mengganti logo di setiap bagian yang sesuai. |
| Tautan video, screenshot aplikasi, dan “Coba gratis” | Memasangkan layar dengan adegan demo dan mengganti teks ajakan. |
| Video dan folder produk, dengan pesan “ganti logo penutup saja” | Mengubah logo penutup dan mempertahankan bagian lain. |
| Video saja tanpa arahan | Melihat video lalu menanyakan bagian yang mau diganti. Kamu bisa langsung menjawab dengan file atau teks. |

Bahan bisa menyusul di pesan berikutnya. Kamu tidak perlu menamai ulang file, menulis prompt panjang, atau menentukan timestamp. [Lihat cara agen memilih pengganti](skills/rift-motion/references/replacements.md).

**Belum punya referensi?** Agen akan meminta tautan, unggahan video, lokasi file di komputer, atau pilihan konsep orisinal. Kamu juga bisa langsung meminta konsep orisinal. [Coba alur pertanyaannya](https://skills.radea.ai.id/docs?lang=id#questions).

<details>
<summary>Pasang khusus untuk Codex atau dari folder lokal</summary>

Untuk memasang skill utama secara global di Codex, jalankan

```sh
npx skills add r4dzzz/rift-motion --skill rift-motion -a codex -g
```

Jika sudah mengunduh repo, jalankan `npx skills add .` dari folder utama repo.

</details>

## Memperbarui skill

Untuk instalasi global, jalankan `npx skills update rift-motion -g`. Kalau skill terpasang di satu proyek, jalankan `npx skills update rift-motion -p` di folder proyek itu. Lalu buka sesi agen baru.

## Mencocokkan font dan gerakan

> $rift-motion Ikuti video terlampir. Cocokkan font judul, jeda ketikan, dan putaran kartu. Sinkronkan kursor dengan tiap klik. Pakai aset brand saya dan sertakan video perbandingan.

- [Bandingkan font](skills/rift-motion/references/typography.md) dengan frame yang jelas dari video atau tautan publik yang didukung. Periksa kandidat secara berdampingan dan gunakan layer teks yang bisa diedit. Ukuran, ketebalan, jarak huruf, dan garis dasar diukur dari tampilan teks. Hasilnya berupa perkiraan. Sertakan file font asli jika tersedia.
- [Lacak gerakan](skills/rift-motion/references/matching.md) maju dan mundur dari satu frame yang jelas. Ikuti posisi, zoom dan rotasi objek, atau lacak kursor berdasarkan warna. Periksa frame yang ditandai saat objek tertutup atau sulit dilacak.
- Gabungkan teks dan ikon dalam satu grup bergerak, atur titik putar dan tambahkan blur sesuai gerakan tiap adegan. Untuk efek mengetik dengan posisi teks tetap, ukur waktu munculnya tiap huruf.

## Perangkat yang dibutuhkan

Gunakan Node.js 22+ dan npm. Untuk mengolah video lokal, siapkan FFmpeg dengan libx264 serta ffprobe. Tambahkan yt-dlp untuk tautan video publik yang didukung. Rea Video bersifat opsional. Skrip analisis lokal bisa berjalan tanpa API key.

## Pilih skill

| Skill | Kegunaan |
| --- | --- |
| [rift-motion](skills/rift-motion/SKILL.md) | Membuat video dari arahan awal sampai ekspor |
| [rift-storyboard](skills/rift-storyboard/SKILL.md) | Menyusun urutan adegan, durasi dan daftar aset |
| [rift-typography](skills/rift-typography/SKILL.md) | Menganimasikan judul dan teks layar |
| [rift-transitions](skills/rift-transitions/SKILL.md) | Memperhalus transisi dan gerakan kamera |
| [rift-sfx](skills/rift-sfx/SKILL.md) | Menambahkan efek suara sambil mempertahankan gambar asli |
| [rift-review](skills/rift-review/SKILL.md) | Memeriksa hasil akhir video |

## Efek suara lokal

Pakai koleksi suara sendiri secara gratis melalui `RIFT_SFX_DIR`. [Rift SFX v1](https://skills.radea.ai.id/checkout) berisi 4.008 sampel seharga Rp20.000 sekali bayar. Unduh arsip melalui kuitansi yang dikirim ke email. Jaga kerahasiaan tautannya. Jalankan perintah berikut dari folder utama repo dengan Node.js 22+ dan tar.

```sh
node skills/rift-sfx/scripts/library.mjs --install "$HOME/Downloads/rift-sfx-v1.tar.gz"
node skills/rift-sfx/scripts/library.mjs "whoosh"
```

Instalasi memeriksa SHA-256. Gunakan `RIFT_SFX_DIR` untuk memilih folder lain. Lisensi MIT tidak mencakup audio pihak ketiga.

## Lihat hasilnya

[Lihat keenam proyek](https://skills.radea.ai.id/examples). Geser satu garis waktu untuk membandingkan referensi di kiri dengan hasil di kanan. Kamu juga bisa [melihat pilihan animasi](https://skills.radea.ai.id/library).

Agen mengukur waktu dan melacak detail yang terlihat, lalu membuat ulang adegan dalam lapisan yang bisa diedit. Objek yang tertutup, perubahan perspektif dan bentuk rumit mungkin perlu penyesuaian manual.

## Panduan lanjutan

- [Jalankan demo lokal dan periksa hasil pelacakan](docs/verification.md)
- [Buat dan revisi video dengan Codex](docs/codex.md)
- [Pertanyaan referensi](skills/rift-motion/references/questions.md) dan [konsep orisinal](skills/rift-motion/references/direction.md)
- [Analisis video](skills/rift-motion/references/analysis.md) dan [perbandingan gerak](skills/rift-motion/references/matching.md)
- [Render video dan pengolahan audio](skills/rift-motion/references/production.md)
- [Cara berkontribusi](CONTRIBUTING.md) · [Laporkan masalah keamanan secara privat](SECURITY.md)

## Lisensi

Kode asli, instruksi skill dan dokumentasi karya Radea menggunakan [lisensi MIT](LICENSE). Baca [pemberitahuan pihak ketiga](NOTICE.md) untuk ketentuan terpisah terkait media galeri, font dan dependensi.
