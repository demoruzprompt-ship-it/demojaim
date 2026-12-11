# Status Pelaksanaan (ikut 06-IPD.md)

Tarikh: 11/12/2026

Petunjuk: ✅ siap dan diuji local · ⏳ kod siap, perlu akaun/credential sebenar untuk ujian akhir

## Fasa 0: Setup

| Task | Status | Nota |
|------|--------|------|
| 0.1 Struktur repo | ✅ | `public/ src/ db/ gateway/ wrangler.toml`. Repo GitHub belum dicipta (perlu akaun AnnurPro). |
| 0.2 D1 schema + seed | ✅ | Local: 22 jadual, 3 daerah, 8 fee_rates, 4 claim_types. Dijalankan dua kali tanpa pendua. |
| 0.3 Worker + `/api/health` | ✅ local / ⏳ deploy | `database_id` dalam `wrangler.toml` perlu diganti dengan ID sebenar. |
| 0.4 Apps Script Drive Gateway | ⏳ | `gateway/Code.gs` siap (upload/download/arkib, semakan rahsia, hanya fail dalam folder sistem). Diuji melalui mock yang meniru protokol dan redirect 302 Apps Script. Perlu deploy pada akaun Google persatuan/ujian. |
| 0.5 `/api/files` | ✅ | Magic bytes, had saiz (gambar 1 MB, lain 2 MB), nama fail disanitasi, ID Drive tidak didedahkan, nama dalam Drive `<jenis>_<id>.<ext>`. |
| 0.6 Spike Bayarcash | ⏳ | Algoritma checksum diambil dari SDK PHP rasmi (`webimpian/bayarcash-php-sdk`): ksort + `|` + HMAC-SHA256. Endpoint spike: create/callback/return/query. Callback sah diterima, palsu ditolak dan direkod dalam `gateway_events`. **Belum diuji dengan sandbox sebenar** (perlu portal key, API token, API secret key). |
| 0.7 Skeleton PWA | ✅ | Manifest, ikon 192/512/maskable, service worker (aset statik sahaja; `/api/*` tidak di-cache), halaman luar talian. |
| 0.8 Header keselamatan | ✅ | CSP, nosniff, Referrer-Policy, X-Frame-Options/frame-ancestors none, HSTS, Permissions-Policy, COOP. |

## Fasa 1: Auth

| Task | Status | Nota |
|------|--------|------|
| 1.1 `/setup` sekali guna | ✅ | Atomik (`INSERT ... WHERE NOT EXISTS`), terkunci selepas guna, had percubaan token. |
| 1.2 PBKDF2 + salt | ✅ / ⏳ | 100,000 iterasi (had maksimum Workers). ~17 ms CPU pada mesin ujian. **Perlu ukur CPU sebenar di Workers** (`wrangler tail`); pelan percuma ada had CPU per permintaan. Iterasi disimpan bersama hash, jadi boleh diturunkan tanpa pecahkan akaun sedia ada. |
| 1.3 Log masuk IC | ✅ | Mesej generik; 8 gagal/5 minit sekat 15 minit (ikut IC+IP), had kasar 30/IP. |
| 1.4 Sesi + requireAuth + Origin | ✅ | Token 32 bait, hash SHA-256 sahaja disimpan, cookie `__Host-sesi` HttpOnly Secure SameSite=Strict, TTL 12 jam (4 jam admin/bendahari). |
| 1.5 Google Sign-In | ✅ unit / ⏳ | Sahkan RS256 + iss + aud + exp + email_verified (ujian unit 8 kes). Perlu `GOOGLE_CLIENT_ID` sebenar untuk ujian hujung ke hujung. |
| 1.6 S-26 + S-02 | ✅ | Kod 8 aksara, hash sahaja, 7 hari, sekali guna, kod baharu membatalkan kod lama, export CSV (sanitasi formula). |
| 1.7 S-03 Notis privasi | ✅ | Disekat di server sehingga diterima; versi baharu memaksa terima semula. **Teks notis ialah DRAF dan perlu diluluskan persatuan.** |
| 1.8 S-29 Akaun Saya | ✅ | Tukar kata laluan (padam sesi lain), paut/nyahpaut Gmail, log keluar semua peranti. |
| 1.9 Audit | ✅ | Log masuk berjaya/gagal/disekat, aktivasi, reset, tukar kata laluan, ubah role, nyahaktif, jana kod, persetujuan. Tiada IC penuh/kata laluan. |
| 1.10 Shell navigasi + S-04 | ✅ | Sidebar berkumpulan (pengurusan), bar bawah (guru di telefon), laci (telefon pengurusan). Skrin fasa akan datang dipaparkan sebagai "sedang dibina". |

## Keputusan yang dibuat (sila semak)

1. **CSP `style-src` membenarkan `'unsafe-inline'`.** Skrip Google Sign-In menyuntik gaya inline; tanpa ini butang Google tidak dipapar. `script-src` kekal ketat.
2. **Admin pertama** dicipta dengan IC sendiri. Jika admin juga guru, akaun dipautkan automatik apabila dia mengaktifkan kod untuk rekod gurunya (tiada akaun pendua).
3. **Tukar role** menamatkan sesi pengguna itu supaya TTL dan menu ikut role baharu.
4. **Admin terakhir** tidak boleh diturunkan atau dinyahaktifkan (elak sistem terkunci).
5. **Font**: guna fon sistem (fallback DBD) dan bukan Google Fonts, supaya CSP ringkas dan laju di rangkaian sekolah.
6. Status Bayarcash `5 ABANDONED` tidak ada dalam pemetaan TRD; perlu diputuskan dalam Fasa 5 (cadangan: Dibatalkan).
