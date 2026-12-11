# e-Takmir Melaka

Sistem Persatuan Guru Takmir Negeri Melaka. PWA vanilla JS dihidang oleh Cloudflare Worker yang sama dengan API, data dalam D1, fail dalam Google Drive persatuan melalui Apps Script, bayaran online melalui Bayarcash API v3.

Dokumen rujukan: `docs/01-PRD.md` hingga `docs/06-IPD.md`.

## Struktur

```
public/     PWA (index.html, setup.html, css/, js/, sw.js, manifest, ikon)
src/        Worker: index.js (router), lib/ (sesi, crypto, Google, Bayarcash, Drive), routes/
db/         schema.sql, seed.sql (jalankan di konsol D1)
gateway/    Code.gs: Apps Script Drive Gateway
tests/      ujian (Node) + mock Drive Gateway + fixture data ujian
```

## Jalankan secara local

```bash
npm install
npm run db:local                                    # schema + seed ke D1 local
npx wrangler d1 execute etakmir --local --file tests/fixtures/members-ujian.sql   # 5 guru ujian (Fasa 1)
npm run mock:gateway                                # terminal lain: mock Drive Gateway port 8790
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

DB mesti baru (padam `.wrangler/state`, jalankan semula langkah DB di atas) sebelum `test:fasa1`.

```bash
npm run test:fasa0
npm run test:fasa1
node tests/google.test.mjs        # unit: pengesahan Google ID token
```

## Deploy

Ikut `docs/06-IPD.md` seksyen 7. Ringkasnya: cipta D1 `etakmir`, jalankan `db/schema.sql` dan `db/seed.sql` di konsol, letak `database_id` dalam `wrangler.toml`, sambung repo ke Workers Builds, tetapkan secrets, deploy Apps Script `gateway/Code.gs`, buka `/setup`, kemudian padam secret `SETUP_TOKEN`.

Spike Bayarcash (Fasa 0.6) hanya aktif dengan variable `SPIKE_BAYARCASH=1` dan `BAYARCASH_ENV=sandbox`. Jangan set di production.

## Status

Lihat `docs/STATUS.md`.
