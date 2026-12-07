# Batas data publik

Worker menerima kartu untuk satu akun yang cocok dengan konfigurasi, `tetewheroez`. Validasi metode, rute, dan parameter berjalan sebelum akses GitHub. Repo Card menerima nama dari `apps/worker/project.json` dan memeriksa ulang nama, pemilik, serta visibilitas dari REST GitHub pada cache miss. Top Languages memakai repo publik milik akun proyek dan mengecualikan fork.

Ketiga rute mengambil data dari `api.github.com` dengan path dan header REST yang ditetapkan Worker. Redirect upstream dan galat GitHub menghasilkan pesan generik. SVG menggunakan renderer upstream, opsi warna dan tema yang divalidasi, CSP, dan `nosniff`.

Cache Worker menyimpan SVG sukses berdasarkan akun, rute, versi kebijakan publik, dan opsi yang sudah divalidasi. Galat dilayani dengan `no-store`. Hapus nama dari allowlist dan deploy ulang untuk menghentikan akses ke Repo Card melalui Worker. GitHub Camo dan cache klien dapat masih memiliki salinan dari saat repo tersedia publik.

Worker dapat memakai fine-grained token `GITHUB_PUBLIC_READ_TOKEN` untuk kuota REST pengguna. Tetapkan akses **Public Repositories** dan simpan token sebagai secret Cloudflare. Permintaan tetap dibatasi ke data publik. Saat akses GitHub gagal, log hanya mencatat kategori koneksi, status respons, dan sisa kuota numerik. Wizard meminta SVG publik dari Worker saat menampilkan pilihan kartu dan hasil akhir. Preview kustomisasi dan tema memakai data contoh. [Matriks izin](permissions-matrix.md)
