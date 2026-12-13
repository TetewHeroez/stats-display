# Preview dan deploy stats-display

Worker melayani kartu GitHub dan wizard Astro dari proyek yang sama. Build tetap memakai Node 24, pnpm yang dipin di `package.json`, dan Wrangler yang dipin di workspace Worker.

## Preview dari checkout fork

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm build:worker
pnpm dev:worker
```

Wizard tersedia di `http://localhost:8787/frontend/`. `pnpm build:worker` membangun core upstream dan menaruh wizard di `apps/worker/build/frontend`. Ulangi build ini setelah mengubah wizard atau core. Konfigurasi Wrangler menunjuk ke direktori aset `apps/worker/build`.

```bash
curl -fsS http://localhost:8787/health
curl -fsS 'http://localhost:8787/api?theme=tokyonight' -o /tmp/stats-display-stats.svg
curl -fsS 'http://localhost:8787/api/top-langs?layout=compact' -o /tmp/stats-display-langs.svg
curl -fsS 'http://localhost:8787/api/streak?theme=tokyonight' -o /tmp/stats-display-streak.svg
curl -fsS 'http://localhost:8787/api/combined?theme=tokyonight' -o /tmp/stats-display-combined.svg
curl -fsS 'http://localhost:8787/api/pin?repo=stats-display' -o /tmp/stats-display-pin.svg
```

`apps/worker/project.json` menentukan repo publik yang muncul di wizard dan diterima Repo Card. `GITHUB_USERNAME` di `apps/worker/wrangler.jsonc` harus cocok dengan akun proyek. `STATS_CACHE_SECONDS` mengatur umur cache SVG sukses. Nilai awalnya satu jam. REST GitHub membatasi permintaan tanpa token berdasarkan IP. Saat kuota IP Cloudflare habis, konfigurasi token publik di bawah memakai kuota autentikasi GitHub. [Batas GitHub REST](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)

## Gist publik dan WakaTime

GitHub Gist Pin memakai Gist publik dari akun GitHub proyek. Pilih **Public GitHub Gist** di wizard dan masukkan ID atau URL Gist. ID kosong mengambil Gist pertama dalam daftar publik.

Untuk WakaTime, pilih **Public WakaTime profile** di wizard dan masukkan username atau URL profil publik. Aktifkan visibilitas aktivitas coding dan statistik bahasa pada profil WakaTime. URL kartu menerima `username`. Variabel Worker `WAKATIME_USERNAME` bersifat opsional dan dipakai ketika URL tidak memiliki `username`. [WakaTime Stats API](https://wakatime.com/developers#stats)

Gunakan **Example data** untuk membuat kartu contoh yang bisa dilihat, disalin, dan diunduh tanpa profil publik. URL yang disalin menyertakan `demo=true`.

## Pengujian Workers Free

Periksa bundle dan direktori aset tanpa upload.

```bash
WRANGLER_SEND_METRICS=false pnpm --filter=./apps/worker exec wrangler deploy --dry-run
```

Untuk pengujian cloud, operator yang memiliki akses ke akun Workers Free dapat memeriksa akunnya dengan `wrangler whoami`, lalu menjalankan `pnpm --filter=./apps/worker exec wrangler deploy` dari root setelah build. Gunakan URL yang dikeluarkan Wrangler untuk mengulang smoke test kartu dan wizard. Ukur CPU dan latensi dari dashboard atau logs Workers, dengan sampel cache miss serta cache hit untuk setiap kartu. [Dokumentasi Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/) · [Batas Workers Free](https://developers.cloudflare.com/workers/platform/limits/)

Status deploy dan hasil pengukuran dicatat di [docs/validation.md](validation.md). Bila GitHub mengembalikan batas akses atau gagal merespons, Worker menampilkan SVG status 503 dengan `Retry-After`. Setelah deploy, URL Markdown yang disalin oleh wizard memakai domain yang sedang melayani wizard. GitHub Camo dapat menyimpan gambar lebih lama dari cache Worker. [GitHub Camo](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls)

## Token GitHub untuk kuota REST publik

Buat fine-grained token di GitHub dengan akses **Public Repositories** dan tanpa izin tambahan. Masukkan token saat terminal meminta nilai secret. Worker memakai secret ini untuk permintaan REST ke GitHub. [Izin yang dibutuhkan](permissions-matrix.md#autentikasi-rest-publik-di-workers)

```bash
pnpm --filter=./apps/worker exec wrangler secret put GITHUB_PUBLIC_READ_TOKEN
```

Perintah ini menyimpan token di Cloudflare dan menerapkan versi baru Worker. Ganti atau cabut token dari akun GitHub jika perlu rotasi. [Secret Workers](https://developers.cloudflare.com/workers/configuration/secrets/)
