# stats-display

Kartu GitHub publik untuk akun `tetewheroez`. Fork ini memakai renderer SVG, tema, dan wizard GitHub Stats Extended di Cloudflare Workers.

## Pakai di GitHub README

Di wizard, pilih **Combined GitHub Cards** untuk satu SVG dengan Stats beserta rank, Top Languages di sampingnya, dan Streak di baris bawah. **GitHub Extra Pin** menampilkan repo `stats-display`. **GitHub Gist Pin** dan **WakaTime Card** memakai sumber publik akun proyek, dengan **Example data** sebagai pilihan di **Modify Parameters**. Setelah memilih tema, gunakan **Copy Markdown**. [Buka wizard stats-display](https://stats-display.teosofihidayahagung.workers.dev/frontend/)

```md
![GitHub stats, languages, and streak](https://stats-display.teosofihidayahagung.workers.dev/api/combined?theme=tokyonight)
![GitHub contribution streak](https://stats-display.teosofihidayahagung.workers.dev/api/streak?theme=tokyonight)
```

Streak memakai kalender yang terlihat saat profil GitHub dibuka tanpa login. Jika pengaturan **Private contributions** aktif, angka anonim yang sudah tampil di profil ikut terhitung. Hasil menampilkan total kontribusi, streak sekarang, dan streak terpanjang. Pilih satu tahun di wizard atau tambahkan `year=2026` ke URL untuk membatasi hitungan Streak. Periode bawaan dimulai dari tanggal pembuatan akun dan dibatasi ke 20 tahun terakhir. [Visibilitas kontribusi GitHub](https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/manage-visibility-settings-for-private-contributions-and-achievements)

## Preview lokal

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm build:worker
pnpm dev:worker
```

Buka wizard di `http://localhost:8787/frontend/`. Wizard bisa menyalin Markdown setelah tema dipilih.

```text
http://localhost:8787/api?theme=tokyonight
http://localhost:8787/api/top-langs?layout=compact&theme=tokyonight
http://localhost:8787/api/streak?theme=tokyonight
http://localhost:8787/api/combined?theme=tokyonight
http://localhost:8787/api/pin?repo=stats-display&theme=tokyonight
```

Deploy dapat memakai fine-grained token baca publik untuk API GitHub ketika kuota tanpa autentikasi dari IP Cloudflare habis. Stats menampilkan `N/A` untuk metrik yang belum tersedia. GitHub dapat menyimpan gambar README dalam cache lewat Camo. Hasil uji dan konfigurasi token ada di [validasi](docs/validation.md) dan [panduan deploy](docs/deploy.md).

## Referensi upstream

<div align="center">
  <img src="docs/appIcon.svg" width="100px" alt="GitHub Stats Extended Logo" />
  <h1>GitHub Stats Extended</h1>
  <p>Dynamically generate GitHub stats for your READMEs.</p>
<a href="https://github-stats-extended.vercel.app/api?username=anuraghazra">
  <picture>
    <source
      srcset="https://github-stats-extended.vercel.app/api?username=anuraghazra&theme=dark_github"
      media="(prefers-color-scheme: dark)"
    />
    <img src="https://github-stats-extended.vercel.app/api?username=anuraghazra&theme=light_github" />
  </picture>
</a>
</div>

GitHub-Stats-Extended is the [extended, actively maintained successor](https://github-stats-extended.vercel.app/frontend/docs/fork/) of [github-readme-stats](https://github.com/anuraghazra/github-readme-stats). It generates [various stats cards](#card-types) about your GitHub contributions, your top languages and more. You can [customize](#documentation) the cards via multiple parameters.

## Table of Contents

- [Quick Start](#quick-start)
- [Migration from github-readme-stats](#migration-from-github-readme-stats)
- [Card Types](#card-types)
- [Documentation](#documentation)
- [Acknowledgements](#acknowledgements)
- [Contributing](#contributing)

## Quick Start

Copy and paste this into your markdown, then change the `?username=` value to your GitHub username:

```md
[![Anurag's GitHub stats](https://github-stats-extended.vercel.app/api?username=anuraghazra)](https://github.com/stats-organization/github-stats-extended)
```

As a more comfortable alternative, use the [card wizard](https://github-stats-extended.vercel.app/frontend) to configure your card visually. Then copy the generated markdown into your [GitHub profile README](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme#adding-a-profile-readme).

## Migration from github-readme-stats

To migrate from [github-readme-stats](https://github.com/anuraghazra/github-readme-stats) you only need to change the domain from `github-readme-stats.vercel.app` to `github-stats-extended.vercel.app`:

```diff
- https://github-readme-stats.vercel.app/api?username=octocat&theme=radical
+ https://github-stats-extended.vercel.app/api?username=octocat&theme=radical
```

GitHub-Stats-Extended aims to be fully compatible with github-readme-stats. For details see [Compatibility Notes](https://github-stats-extended.vercel.app/frontend/docs/fork/#compatibility-notes).

## Card Types

- Show your GitHub statistics:

  <picture>
    <source
      srcset="https://github-stats-extended.vercel.app/api?username=anuraghazra&theme=dark_github"
      media="(prefers-color-scheme: dark)"
    />
    <img src="https://github-stats-extended.vercel.app/api?username=anuraghazra&theme=light_github" alt="Anurag's GitHub stats" />
  </picture>

- ...your top languages...:

  <picture>
    <source
      srcset="https://github-stats-extended.vercel.app/api/top-langs/?username=anuraghazra&langs_count=4&theme=dark_github"
      media="(prefers-color-scheme: dark)"
    />
    <img src="https://github-stats-extended.vercel.app/api/top-langs/?username=anuraghazra&langs_count=4&theme=light_github" alt="Top Langs" />
  </picture>

- ...and development time:

  <a href="https://wakatime.com/@alan">
    <picture>
      <source
        srcset="https://github-stats-extended.vercel.app/api/wakatime?username=alan&langs_count=6&theme=dark_github"
        media="(prefers-color-scheme: dark)"
      />
      <img src="https://github-stats-extended.vercel.app/api/wakatime?username=alan&langs_count=6&theme=light_github" alt="Alan's WakaTime stats" />
    </picture>
  </a>

- Pin more than 6 repos in your GitHub profile:

  <a href="https://github.com/anuraghazra/github-readme-stats">
    <picture>
      <source
        srcset="https://github-stats-extended.vercel.app/api/pin/?username=anuraghazra&repo=github-readme-stats&theme=dark_github_repocard"
        media="(prefers-color-scheme: dark)"
      />
      <img src="https://github-stats-extended.vercel.app/api/pin/?username=anuraghazra&repo=github-readme-stats&theme=light_github_repocard" alt="Readme Card" />
    </picture>
  </a>

- Pin Gists in your GitHub profile:

  <a href="https://gist.github.com/Yizack/bbfce31e0217a3689c8d961a356cb10d">
    <picture>
      <source
        srcset="https://github-stats-extended.vercel.app/api/gist?id=bbfce31e0217a3689c8d961a356cb10d&theme=dark_github_repocard"
        media="(prefers-color-scheme: dark)"
      />
      <img src="https://github-stats-extended.vercel.app/api/gist?id=bbfce31e0217a3689c8d961a356cb10d&theme=light_github_repocard" alt="Gist Card" />
    </picture>
  </a>

- Customize all the cards:

  [![Anurag's GitHub stats](https://github-stats-extended.vercel.app/api/?username=anuraghazra&show_icons=true&theme=calm&rank_icon=github&include_all_commits=true&custom_title=Anurag's+Stats&disable_animations=true&number_format=long&show=prs_merged_percentage,prs_reviewed)](https://github-stats-extended.vercel.app/api/?username=anuraghazra&show_icons=true&theme=calm&rank_icon=github&include_all_commits=true&custom_title=Anurag's+Stats&disable_animations=true&number_format=long&show=prs_merged_percentage,prs_reviewed)

## Documentation

The [card wizard](https://github-stats-extended.vercel.app/frontend) offers some essential customization options. For more advanced customization and other project info check out the [documentation](https://github-stats-extended.vercel.app/frontend/docs/cards/stats/).

## Acknowledgements

The Contribution Streak card adapts the MIT-licensed palettes and flame design by Jonah Lawrence and contributors. [GitHub Readme Streak Stats](https://github.com/DenverCoder1/github-readme-streak-stats)

This project is based on [github-readme-stats](https://github.com/anuraghazra/github-readme-stats). The card wizard is based on [GitHub Trends](https://github.com/avgupta456/github-trends). Big thanks to [@anuraghazra](https://github.com/anuraghazra), [@avgupta456](https://github.com/avgupta456), [@rickstaa](https://github.com/rickstaa), [@qwerty541](https://github.com/qwerty541) and everyone else who worked on these projects! ❤️

## Contributing

Contributions are welcome!
