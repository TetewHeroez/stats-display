# Validasi lokal stats-display

6 Desember 2026 UTC. Audit dan preview dilakukan dari checkout sementara GitHub Stats Extended `release` commit `63d509a35e951344ca4d893859f7e8be67a4e8e2`. Spesifikasi, laporan audit, dan pemeriksa SVG kemudian dibawa ke branch kerja lokal dari commit yang sama pada fork. [Baseline upstream](https://github.com/stats-organization/github-stats-extended/tree/63d509a35e951344ca4d893859f7e8be67a4e8e2)

## Hasil

| Pemeriksaan                           | Hasil                                                                                                                                                                                                                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instalasi dalam checkout audit        | `pnpm install --frozen-lockfile --ignore-scripts` lulus dengan Node `24.22.2` dan pnpm `12.14.0` sesuai `packageManager` upstream. SHA-256 lockfile `b6db4ba7e8c46d3047e91f169c56c217a5ec9e01e3eb69f6b842c04341c410f6`. |
| Build core dan Astro, lint, typecheck | Semua lulus. Turbo dijalankan dengan `--env-mode=loose` dan `XDG_CONFIG_HOME` yang bisa ditulis agar Astro dapat menyimpan config lokal.                                                                                |
| Unit dan integrasi lokal upstream     | 838 tes lulus di 43 berkas. Supertest memerlukan akses loopback untuk 12 tes HTTP. E2E browser dan suite yang bergantung pada Vercel Preview berada di luar hasil ini.                                                  |
| SVG acuan                             | Sembilan SVG valid sebagai XML. Tiga kartu (`/api`, `/api/top-langs`, `/api/pin`) × tiga tema (`default`, `dark`, `tokyonight`) cocok byte demi byte di Node dan Wrangler.                                              |
| Total kontribusi simulasi             | Mengubah total `120` menjadi `155` hanya mengubah angka pada baris `Total Contributions` dan deskripsi aksesibilitas. `Total Commits` dan bagian SVG lainnya cocok byte demi byte pada ketiga tema.                     |
| Repo Card dengan data GitHub asli     | Metadata publik `TetewHeroez/stats-display` dari satu REST GET tanpa token menghasilkan HTTP 200 dan berhasil dirender di Node. Snapshot memakai data fiktif yang stabil.                                               |
| GraphQL tanpa token                   | Permintaan baca sederhana untuk akun proyek menghasilkan HTTP 403. Pemeriksaan akses baca minimum dan kontribusi privat asli belum dijalankan.                                                                          |

## Preview Workers

Wrangler `4.171.0`, `--local`, tanggal kompatibilitas `2026-12-06`. Bundle pengembangan untuk ketiga renderer dan fixture berukuran 253.328 byte. Handler fixture mengirim SVG dengan `Content-Type: image/svg+xml; charset=utf-8`, `Cache-Control: no-store`, dan 0 subrequest eksternal. Bundle ini mencakup renderer dan data simulasi. Adapter data dan wizard produksi masih perlu diuji.

| Rute             | p50 lokal | p95 lokal |
| ---------------- | --------: | --------: |
| `/api`           |  22,90 ms |  45,78 ms |
| `/api/top-langs` |  23,13 ms |  51,48 ms |
| `/api/pin`       |  22,73 ms |  42,60 ms |

Angka diukur dari awal permintaan HTTP loopback sampai semua byte respons dibaca, dengan 30 sampel per rute setelah 5 pemanasan. CPU layanan Cloudflare, latensi produksi, penggunaan memori, dan jumlah subrequest adapter live menunggu pengukuran di Workers Free. Dokumen Cloudflare yang diperiksa mencantumkan 10 ms CPU per request, 50 subrequest eksternal per invokasi, dan batas bundle 64 MiB sebelum kompresi. [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

## Menjalankan kembali pemeriksaan

Taruh [`tests/upstream-svg`](../tests/upstream-svg) di root checkout upstream atau fork supaya skrip bisa memuat renderer yang dibangun dari `packages/core/`. Dari root checkout tersebut, jalankan Node 24 dan pnpm dari `packageManager` upstream.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build:packages
node tests/upstream-svg/check.mjs
```

Untuk membandingkan respons Workers, jalankan preview fixture di loopback.

```bash
WRANGLER_SEND_METRICS=false npx --yes wrangler@4.171.0 dev tests/upstream-svg/worker.mjs \
  --local --ip 127.0.0.1 --port 8794 --compatibility-date 2026-12-06
```

Dari terminal kedua di checkout yang sama, jalankan `node tests/upstream-svg/check.mjs --preview http://127.0.0.1:8794`. Pembuatan ulang snapshot hanya diperlukan saat sengaja mengganti baseline.

## Status tahap berikutnya

Setelah pemilik menyelesaikan perubahan di GitHub, REST mengonfirmasi `TetewHeroez/stats-display-planning` mempertahankan ID repo lama `1486026083`. `TetewHeroez/stats-display` adalah fork publik dengan parent `stats-organization/github-stats-extended`. Branch `release` di fork menunjuk ke SHA baseline, dan branch default GitHub adalah `master`. Branch kerja `stats-display-work` berasal dari `origin/release` dan mengikuti `origin/stats-display-work`. [Fork proyek](https://github.com/TetewHeroez/stats-display) · [Repo perencanaan](https://github.com/TetewHeroez/stats-display-planning)

## Port kartu publik ke Worker

6 Desember 2026 UTC. REST GitHub mengonfirmasi repo `TetewHeroez/stats-display` adalah fork publik dan branch default-nya `master`. Pemeriksaan referensi upstream mengonfirmasi `release` masih di `63d509a35e951344ca4d893859f7e8be67a4e8e2` dan `master` di `efe757c2fd2f4fdc60f026ad9d00655df3d549bf`. Port memakai baseline `release` tersebut. [Fork proyek](https://github.com/TetewHeroez/stats-display)

| Pemeriksaan                   | Hasil lokal                                                                                                                                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Build Astro personal          | Halaman `/frontend/` disajikan dari aset statis Worker. Chromium berhasil memilih Repo Card dan tema, melihat SVG live, dan menyalin Markdown dengan URL akun serta repo yang benar. Simulasi sesi OAuth lama tidak membuat permintaan autentikasi.                            |
| SVG upstream                  | Sembilan SVG acuan cocok byte demi byte. Perubahan angka kontribusi fixture tetap terpisah dari commit pada ketiga tema.                                                                                                                                                       |
| Unit dan integrasi            | `vitest run` lulus dengan 859 tes di 44 file, termasuk 21 tes Worker. Typecheck, ESLint, Knip, dan pengecekan lockfile juga lulus.                                                                                                                                             |
| Smoke test dengan GitHub asli | Stats, Top Languages, dan Repo Card semuanya merespons 200 dengan SVG yang dapat diparse sebagai XML. `/health` merespons 200. Akun lain menghasilkan 400, endpoint OAuth upstream menghasilkan 404.                                                                           |
| Wrangler `deploy --dry-run`   | Lulus dengan Wrangler `4.169.0` dan tanggal kompatibilitas `2026-11-27`. Versi ini memenuhi batas umur rilis pnpm upstream. Bundle berukuran 257,01 KiB atau 69,22 KiB setelah gzip, dengan 90 file aset.                                                                      |
| Redirect dari GitHub          | Runtime lokal menolak opsi `redirect: "error"` pada tanggal kompatibilitas terpilih. Worker menggunakan `manual`, memeriksa status, dan tidak meneruskan redirect. [Request API Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/request/#redirect-handling) |

Latensi HTTP lokal dari permintaan loopback sampai SVG selesai dibaca. Kartu menggunakan tema `tokyonight`. Pengukuran hangat mencakup 20 permintaan berurutan per rute setelah masing-masing rute menghasilkan SVG sukses.

| Rute             | Satu sampel cache miss | p50 hangat | p95 hangat | Panggilan GitHub saat cache miss                                   |
| ---------------- | ---------------------: | ---------: | ---------: | ------------------------------------------------------------------ |
| `/api`           |               882,9 ms |   20,35 ms |   60,09 ms | 4. Opsi merged pull requests menambah satu.                        |
| `/api/top-langs` |             1.836,3 ms |   12,69 ms |   22,83 ms | 1 daftar repo ditambah maksimal 30 panggilan bahasa dalam batch 4. |
| `/api/pin`       |               734,2 ms |   10,30 ms |   23,57 ms | 1 permintaan metadata.                                             |

Cache hit memakai SVG yang sudah dirender. Cache API Cloudflare berlaku per pusat data. Batas Workers Free yang diperiksa mencantumkan 10 ms CPU per request dan 50 subrequest per invokasi. Latensi lokal di atas adalah waktu HTTP keseluruhan. Pengukuran CPU, memori, dan kuota pada deployment aktual Workers Free masih memerlukan akses akun Cloudflare. [Cloudflare Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) · [Batas Workers](https://developers.cloudflare.com/workers/platform/limits/)

**Gate Fase 1** masih terbuka sampai smoke test dan pengukuran CPU di Workers Free selesai. REST Search memberi commit publik dari branch default yang terindeks. Rank dan agregat kontribusi menunggu sumber data serta [uji izin minimum](permissions-matrix.md). Kartu kontribusi, badge, npm, dan uptime menunggu fase berikutnya.

## Pengujian deployment Cloudflare

6 Desember 2026 UTC. `/health` dan `/frontend/` merespons HTTP 200 di deployment publik. Chromium berhasil memilih Repo Card dan tema, lalu menyalin Markdown dengan origin Workers yang benar. Ketiga kartu masih menampilkan SVG galat HTTP 503 pada pengujian pertama. Permintaan dengan username lain mendapat HTTP 400.

Diagnostik internal mengonfirmasi REST GitHub merespons HTTP 403 dengan sisa kuota 0 untuk subrequest tanpa token. Permintaan Repo Card yang gagal memakai CPU 3 ms dan wall time 40 ms, dengan outcome `ok` pada log invokasi. Kuota REST tanpa autentikasi berlaku per IP. Angka CPU ini berlaku untuk permintaan yang berhenti sebelum berhasil membuat kartu. [Batas GitHub REST](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)

Perbaikan sudah diterapkan ke Worker yang sama. Worker mendukung secret fine-grained `GITHUB_PUBLIC_READ_TOKEN` dengan akses **Public Repositories**. Kueri Search memakai `is:public`, dan kartu repo atau bahasa memeriksa visibilitas publik. SVG galat kuota mengikuti `Retry-After` atau waktu reset yang diberikan GitHub. Build serta 862 tes lulus, termasuk 24 tes Worker dan pemeriksaan format keluaran. Sembilan SVG acuan upstream juga cocok. [Panduan deploy](deploy.md#token-github-untuk-kuota-rest-publik)

## Verifikasi dengan token baca publik

7 Desember 2026 UTC. Binding `GITHUB_PUBLIC_READ_TOKEN` terpasang pada versi produksi setelah entri lama dengan nama keliru dihapus. Ketiga URL uji baru menampilkan kartu SVG valid dengan HTTP 200. Chromium membuka Top Languages di wizard, memperoleh SVG live, dan menyalin Markdown dengan akun, tema, dan origin yang benar.

| Rute             | HTTP pertama | Ulangan URL yang sama | Sampel CPU produksi |
| ---------------- | -----------: | --------------------: | ------------------: |
| `/api`           |     760,5 ms |               75,6 ms |      Belum tercatat |
| `/api/top-langs` |   2.712,5 ms |               93,4 ms |               11 ms |
| `/api/pin`       |     634,4 ms |              440,5 ms |                5 ms |

Waktu HTTP mencakup waktu sampai respons diterima klien. Sampel CPU berasal dari permintaan terpisah di Worker pada versi produksi yang sama. Kedua invokasi yang tercatat berstatus `ok`. Satu sampel Top Languages berada di atas acuan 10 ms Workers Free, sehingga pengukuran CPU yang representatif untuk ketiga kartu masih terbuka. `show=contributions` menampilkan `N/A`. [Batas Workers Free](https://developers.cloudflare.com/workers/platform/limits/)

## Kartu publik di halaman awal

7 Desember 2026 UTC. Chromium memverifikasi bahwa ketiga kartu pada halaman pemilihan dirender dari SVG publik Worker. Stats dan Top Languages memakai akun proyek, dan Repo Card menampilkan `stats-display`.

Baris `Contributed to (last year)` berhasil menampilkan hitungan repositori publik dari GraphQL dengan binding token yang sama. Kartu Stats memakai satu subrequest GraphQL tambahan saat baris itu terlihat dan token tersedia. Sampel produksi untuk URL baru menunjukkan HTTP 200, outcome `ok`, dan CPU 4 ms. `show=contributions` masih menampilkan `N/A`. Lulus 42 tes Worker dan wizard serta sembilan SVG acuan. [Matriks izin](permissions-matrix.md)

## Contribution Streak dan Combined

7 Desember 2026 UTC. Versi Worker `daf974b3-1206-400d-b69c-609d73172ace` melayani Streak, Combined, Stats, Top Languages, dan Repo Card dengan HTTP 200. Alias `/api/contributions?year=2025` lulus pemeriksaan XML dan HTTP 200. Permintaan Combined untuk akun lain mendapat HTTP 400 dan rute kalender internal mendapat HTTP 404.

Pada data uji saat deploy, kalender profil saat keluar dari GitHub menghasilkan total 1.465 kontribusi, streak sekarang 2 hari, dan streak terpanjang 14 hari. Chromium memverifikasi bahwa Combined tampil sebagai satu gambar SVG dengan kedua panel atas berukuran 340 × 195 piksel, jarak 8 piksel, dan panel bawah selebar 688 piksel. Pengujian wizard mencakup pemilihan periode, tema, Copy Markdown, Copy URL untuk Streak terpisah, unduh PNG, dan preview pada layar selebar 390 piksel. Typecheck, lint, 92 tes terkait, dan sembilan SVG acuan lulus.

Worker memakai loopback untuk render tiap panel Combined. Streak membaca satu kalender per invokasi internal dan menghitung rangkuman lintas tahun sebelum merender SVG. Pada deployment ini, permintaan pertama Combined di tema uji memerlukan 2.392 ms dari klien dan ulangan URL yang sama 122 ms. Log untuk ulangan Combined, sampel Streak riwayat penuh, Top Languages, dan Repo Card masing-masing mencatat CPU 2, 6, 9, dan 6 ms dengan outcome `ok`. Sampel ini mengukur invokasi HTTP yang terlihat di tail. CPU per invokasi internal dan distribusi p95 produksi masih perlu diukur. [Batas Workers Free](https://developers.cloudflare.com/workers/platform/limits/)

## Animasi cincin Streak

7 Desember 2026 UTC. Chromium menguji versi Worker `392d9419-b742-4cde-990b-f33600f94364`. Saat Streak dan Combined dimuat melalui `<img>`, piksel cincin terlihat bertambah searah jarum jam dalam tiga cuplikan waktu. Kedua SVG juga lulus uji `disable_animations=true` lewat gambar dan **Reduce Motion** saat dibuka langsung. Wizard menampilkan animasi sesuai pilihan pengguna, menyalin Markdown, dan menghasilkan PNG dengan cincin penuh. Typecheck, lint, 52 tes Worker dan wizard, serta sembilan SVG acuan lulus.

## Palet dan ornamen Streak

7 Desember 2026 UTC. Pemeriksaan terhadap definisi tema DenverCoder1 pada commit `f7d79a7afc4ed21c0911460494045536d61ee58a` mencocokkan 10 peran warna untuk 76 nama tema stats-display. Chromium memeriksa bentuk ikon api, celah cincin, label tebal pada streak saat ini, tanggal 12 px, serta mode terang dan gelap. [Definisi palet referensi](https://github.com/DenverCoder1/github-readme-streak-stats/blob/f7d79a7afc4ed21c0911460494045536d61ee58a/src/themes.php)

Versi Worker `f9ae6e29-3f12-4af3-9303-3bb5cbe8150b` menghasilkan SVG valid HTTP 200 untuk lima jenis kartu, termasuk Combined Catppuccin Mocha. Sampel HTTP Streak memerlukan 525–897 ms dan Combined 2.834 ms dari klien. Tail belum merekam sampel CPU untuk versi ini. Uji Chromium pada Streak dan Combined GitHub Dark memverifikasi api biru, cincin hijau yang mengisi searah jarum jam, serta cincin penuh pada PNG. Pemilih tema dan Copy Markdown juga lulus. Typecheck, lint, 89 tes terkait, dan sembilan SVG acuan lulus.

## Cache preview wizard

7 Desember 2026 UTC. Dengan SVG biru lama di cache HTTP Chromium selama satu jam, wizard lama masih memakai warna lama. Build baru memuat ulang Streak dan Combined dari Worker ketika halaman dibuka pada profil browser yang sama. Permintaan preview menggunakan `cache: "no-store"` di browser. Pemeriksaan Step 1 di versi Worker `a6ffa8a5-cc4f-4e40-bb23-30f8ed6d378d` menampilkan cincin hijau, api biru, dan angka putih pada kedua preview mode gelap. Build, typecheck, lint, 57 tes terkait, dan sembilan SVG acuan lulus.

## Rank dan statistik tambahan

13 Desember 2026 WIB. Worker lokal menghasilkan SVG GitHub Stats bertema gelap dengan rank C+ dari data publik dan menghilangkan cincin ketika `hide_rank=true`. Chromium memverifikasi rank di Select Card, persentil di Customize dan Display Card, serta `rank_icon=percentile` pada Markdown yang disalin. Di preview dengan data contoh, Chromium juga memeriksa ikon GitHub, pilihan None, dan tiga baris statistik PR tambahan.

Build wizard personal, typecheck, lint, 83 tes terkait, dan sembilan SVG acuan lulus. Snapshot backend Top Languages diperbarui agar sesuai dengan jarak antarkolom 200 px pada layout compact selebar 420 px. Suite penuh lulus 885 dari 885 tes dengan Node 24. Wrangler dry run lulus dengan bundle 77,67 KiB setelah gzip.

Versi Worker `6c48baf3-e9b2-43a9-951b-72f53cf9de45` dari commit `1287545c` melayani 100% trafik produksi. Chromium memverifikasi rank C+ di Select Card dengan semua commit, keempat gaya rank, tiga statistik PR tambahan, dan Copy Markdown dengan URL produksi. `/health` merespons HTTP 200. Stats, Top Languages, Repo Card, Streak, dan Combined merespons HTTP 200 dengan SVG yang valid. [Wizard produksi](https://stats-display.teosofihidayahagung.workers.dev/frontend/)

Permintaan Stats pertama untuk satu URL uji membutuhkan 1.038 ms dari klien dan 14 ms CPU Worker. Ulangan URL yang sama membutuhkan 79 ms dari klien dan 1 ms CPU. Dua sampel lain dengan variasi rank masing-masing memakai CPU 8 ms. Keempat invokasi berstatus `ok`. Satu sampel melewati acuan 10 ms Workers Free. Distribusi p95 produksi masih perlu diukur. [Batas CPU Workers](https://developers.cloudflare.com/workers/platform/limits/#cpu-time)

## Rank Combined, GitHub Gist Pin, dan WakaTime

13 Desember 2026 WIB. Seluruh 913 tes lulus di Node 24. Build personal, typecheck, lint berkas yang direvisi, dan Wrangler dry run lulus. Chromium mengukur jarak 32 piksel antara nilai Stats dan cincin persentil pada Combined dengan tema GitHub terang dan gelap di Worker lokal. Kedua panel atas selebar 446 piksel, dan panel Streak selebar 900 piksel.

Kedua kartu tambahan menampilkan preview contoh berlabel di wizard. Worker lokal menampilkan statistik nyata dengan satu profil WakaTime publik uji dan mengembalikan SVG informatif untuk daftar Gist publik akun proyek yang kosong. Tes rute memverifikasi sumber WakaTime yang tetap, visibilitas statistik bahasa, serta pemeriksaan kepemilikan dan visibilitas Gist.

Versi Worker `49dfebb8-5b57-47bf-9c98-d1f4fa71fbb3` dari commit `7919dc9d` melayani 100% trafik produksi. Chromium memverifikasi rank dan persentil Combined, dua preview contoh, serta URL produksi yang disalin untuk ketiga kartu. Combined dengan rank huruf dan dengan rank tersembunyi masing-masing merespons HTTP 200 dalam 1.271 ms dan 726 ms pada pengujian klien. Top Languages, Streak, Repo Card, dan `/health` juga merespons HTTP 200. `/api/gist` dan `/api/wakatime` mengembalikan SVG HTTP 404 yang menjelaskan bahwa akun belum punya Gist publik dan profil publik WakaTime belum dikonfigurasi.

## Sumber data dan ekspor Gist serta WakaTime

13 Desember 2026 WIB. Versi Worker `7b1268e4-28cd-453d-8682-e6d4f263cfe6` dari commit `a374b36a` melayani 100% trafik produksi. Build personal, kedua typecheck, lint berkas yang direvisi, 933 tes, dan Wrangler dry run dengan bundle 82,15 KiB setelah gzip lulus.

Kedua rute contoh merespons HTTP 200 dengan SVG berlabel. Kartu produksi dari profil WakaTime publik uji merespons HTTP 200 dan menampilkan statistik bahasa. Gist yang kosong dan profil WakaTime yang tidak ditemukan merespons HTTP 404. Permintaan Gist yang menggabungkan contoh dan ID mendapat HTTP 400. Combined masih menampilkan rank dan `/health` merespons HTTP 200.

Chromium memverifikasi Display Card, Copy URL, Copy Markdown, dan Download PNG untuk kedua contoh. URL contoh membawa `demo=true`. Ketika sumber publik tidak tersedia, ketiga tombol ekspor dinonaktifkan dan **Change data source** membawa pengguna kembali ke input yang masih tersimpan. Chromium juga memverifikasi URL profil publik WakaTime dapat menghasilkan dan menyalin kartu dengan statistik bahasa nyata.

## Sumber akun tetap untuk Gist dan WakaTime

13 Desember 2026 WIB. Versi Worker `c3c6d117-1c8f-43ea-b9cf-51f533bd8025` dari commit `f893f3fd` melayani 100% trafik produksi. Build personal, typecheck, lint berkas yang direvisi, 935 tes, dan Wrangler dry run lulus.

Chromium memverifikasi Select Card meminta sumber akun proyek untuk kedua kartu. Di Modify Parameters pilihan awalnya sumber publik proyek, dan WakaTime tidak memiliki input untuk mengganti akun. Pada Display Card, data yang belum tersedia menonaktifkan ekspor dan menampilkan **Change data source**. Example data tetap menghasilkan SVG HTTP 200 dan URL `demo=true` setelah dipilih. GitHub mengembalikan daftar Gist publik kosong, dan WakaTime mengembalikan HTTP 404 untuk `tetewheroez`. Worker menolak username akun lain dengan HTTP 400. Stats standar dan `/health` tetap merespons HTTP 200.

14 Desember 2026 WIB. Versi Worker `562dda62-bf7e-4e6a-a8d8-aeb44c29411d` dari commit `c57654b5` menyembunyikan WakaTime dari pilihan kartu personal. Chromium memverifikasi enam pilihan kartu tersedia, GitHub Gist Pin dan GitHub Stats dapat dipilih, dan wizard tidak meminta API WakaTime. Rute contoh WakaTime merespons SVG HTTP 200 saat diuji langsung. Build personal, typecheck, lint, 935 tes, dan Wrangler dry run lulus.
