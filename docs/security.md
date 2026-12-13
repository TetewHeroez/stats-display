# Batas data publik

Kartu GitHub memakai satu akun yang cocok dengan konfigurasi, `tetewheroez`. Validasi metode, rute, dan parameter berjalan sebelum akses GitHub. Repo Card menerima nama dari `apps/worker/project.json` dan memeriksa ulang nama, pemilik, serta visibilitas dari REST GitHub pada cache miss. Top Languages memakai repo publik milik akun proyek dan mengecualikan fork.

Stats, Top Languages, dan Repo Card mengambil data dari `api.github.com` dengan path yang ditetapkan Worker. Streak membaca fragmen kalender profil GitHub tanpa login melalui host `github.com`. Worker menghitung total dan panjang streak dari angka publik sebelum merender SVG. Redirect upstream dan galat GitHub menghasilkan pesan generik. SVG memakai opsi warna dan tema yang divalidasi, CSP, dan `nosniff`.

GitHub Gist Pin memeriksa visibilitas dan kepemilikan Gist pada akun proyek. WakaTime membaca statistik bahasa publik untuk satu profil proyek tanpa kredensial. Worker mengambil profil dari konfigurasi proyek atau variabel `WAKATIME_USERNAME`, memvalidasi parameter `username` terhadap sumber tersebut, dan menyertakan profil dalam kunci cache. Kartu contoh dirender dari data bawaan Worker.

Combined memanggil tiga kartu melalui loopback Worker. Streak juga memakai binding internal untuk membaca satu tahun kalender per invokasi, dengan maksimal empat tahun diproses paralel. Hitungan harian berpindah lewat binding tersebut selama render dan cache hanya menyimpan SVG hasil akhir. CSP Combined mengizinkan gambar `data:` untuk memuat hasil render kartu dalam SVG tunggal. Sumber gambar ditetapkan oleh kode Worker.

Cache Worker menyimpan SVG sukses berdasarkan akun, rute, versi kebijakan publik, dan opsi yang sudah divalidasi. Galat dilayani dengan `no-store`. Hapus nama dari allowlist dan deploy ulang untuk menghentikan akses ke Repo Card melalui Worker. GitHub Camo dan cache klien dapat masih memiliki salinan dari saat repo tersedia publik.

Worker dapat memakai fine-grained token `GITHUB_PUBLIC_READ_TOKEN` untuk kuota REST pengguna. Tetapkan akses **Public Repositories** dan simpan token sebagai secret Cloudflare. Permintaan tetap dibatasi ke data publik. Saat akses GitHub gagal, log hanya mencatat kategori koneksi, status respons, dan sisa kuota numerik. Wizard meminta SVG publik dari Worker saat menampilkan pilihan kartu dan hasil akhir serta saat mengatur periode Streak. Pemilih tema memakai data contoh. [Matriks izin](permissions-matrix.md)
