# e-Takmir Melaka

Sistem Persatuan Guru Takmir Negeri Melaka. PWA vanilla JS dihidang oleh Cloudflare Worker yang sama dengan API, data dalam D1, fail dalam Google Drive persatuan melalui Apps Script, bayaran online melalui Bayarcash API v3.

Dokumen rujukan: `docs/01-PRD.md` hingga `docs/06-IPD.md`.

## Struktur

```
public/     PWA (index.html, setup.html, css/, js/, sw.js, manifest, ikon)
src/        Worker: index.js (router), lib/ (sesi, crypto, Google, Bayarcash, Drive), routes/
db/         schema.sql, seed.sql (jalankan di konsol D1)
gateway/    Code.gs: Apps Script Drive Gateway
tests/      ujian (Node), pentest, mock Drive Gateway + mock Bayarcash, fixture data ujian
```

## Jalankan secara local

```bash
npm install
npm run db:local                                    # schema + seed ke D1 local
npx wrangler d1 execute etakmir --local --file tests/fixtures/members-ujian.sql   # 5 guru ujian (Fasa 1)
npm run mock:gateway                                # terminal lain: mock Drive Gateway port 8790
npm run mock:bayarcash                              # terminal lain: mock Bayarcash API v3 port 8791
npm run dev                                         # http://127.0.0.1:8787
```

Rahsia local dalam `.dev.vars` (tidak di-commit). Contoh:

```
SETUP_TOKEN=...            GATEWAY_URL=http://127.0.0.1:8790/macros/s/MOCK/exec
GATEWAY_SECRET=...         GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
BAYARCASH_ENV=sandbox      BAYARCASH_API_TOKEN=  BAYARCASH_API_SECRET_KEY=  BAYARCASH_PORTAL_KEY=
```

Admin pertama: buka `/setup`, masukkan `SETUP_TOKEN`, nama dan IC. Kata laluan sementara dipaparkan sekali.

## Ujian

```bash
npm test               # reset DB tempatan, mula pelayan + mock, jalankan Fasa 0-9 + pentest (344 ujian)
npm run test:pentest   # pentest sahaja (perlu data dari ujian fasa)
```

`.dev.vars` untuk ujian perlu nilai mock Bayarcash: lihat `docs/DEPLOY.md` bahagian "Ujian tempatan".

## Deploy

Langkah penuh untuk bukan IT: `docs/DEPLOY.md`. Manual pengguna: `docs/MANUAL.md`.

## Status

Lihat `docs/STATUS.md`.
