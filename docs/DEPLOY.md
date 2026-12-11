# Panduan Deploy & Go-Live e-Takmir Melaka

Untuk: pemilik projek (bukan IT). Ikut susunan. Setiap langkah buat sekali sahaja kecuali dinyatakan.
Anggaran masa: 2 hingga 3 jam (tidak termasuk menunggu kelulusan Bayarcash).

> Peraturan rahsia: nilai secret (token, kunci, kata laluan) hanya ditaip di dashboard Cloudflare, Apps Script atau pengurus kata laluan. Jangan tampal dalam chat, WhatsApp, email atau repo GitHub.

Nama menu di dashboard Cloudflare/Google/Bayarcash kerap berubah. Jika label tidak sama, cari menu yang paling hampir; konsepnya sama.

---

## Bahagian A: Sediakan akaun (sekali)

| # | Akaun | Siapa pemilik | Nota |
|---|-------|---------------|------|
| A1 | Google (Gmail) persatuan, cth `etakmir.pgtm@gmail.com` | Persatuan | Untuk Drive (fail), Apps Script, Google Sign-In. Aktifkan 2FA. |
| A2 | Cloudflare | Persatuan (AnnurPro sebagai ahli/admin sementara) | Pelan percuma mencukupi. Daftar guna email A1. |
| A3 | GitHub | AnnurPro atau persatuan | Repo **private** `etakmir-melaka`. |
| A4 | Bayarcash merchant | Persatuan (nama & akaun bank persatuan) | Mohon awal; kelulusan KYC ambil masa. Minta akses sandbox dahulu. |
| A5 | Domain (pilihan) | Persatuan | Cth `etakmir.pgtm.my`. Tanpa domain, guna alamat `*.workers.dev`. |

Simpan semua kata laluan dalam pengurus kata laluan (Bitwarden/1Password), bukan dalam fail Word.

---

## Bahagian B: Pangkalan data D1

1. Cloudflare dashboard > **Storage & Databases** > **D1** > **Create database**. Nama: `etakmir`. Lokasi: pilih Asia (APAC) jika ditanya.
2. Buka database > tab **Console**. Salin seluruh isi `db/schema.sql`, tampal, **Execute**.
3. Salin seluruh isi `db/seed.sql`, tampal, **Execute**.
4. Semak tab **Tables**: patut ada 22 jadual.
5. Salin **Database ID** (bukan rahsia). Buka `wrangler.toml` dalam repo, ganti `database_id = "00000000-..."` dengan ID itu, commit.

---

## Bahagian C: Repo GitHub dan Worker

1. Cipta repo private `etakmir-melaka` di GitHub. Muat naik semua fail projek **kecuali** `node_modules/`, `.wrangler/` dan `.dev.vars` (sudah dalam `.gitignore`).
2. Cloudflare > **Workers & Pages** > **Create** > **Import a repository** (Connect to Git) > pilih repo.
   - Project name: `etakmir-melaka`
   - Build command: kosong. Deploy command: `npx wrangler deploy`
3. Selepas deploy pertama, buka Worker > **Settings** > **Bindings**: pastikan D1 `DB` -> `etakmir` wujud (diambil dari `wrangler.toml`).
4. Semak: buka `https://etakmir-melaka.<akaun>.workers.dev/api/health` -> patut nampak `{"ok":true,...}`.
5. Semak **Settings** > **Trigger Events / Cron**: patut ada `17 19 * * *` (03:17 pagi waktu Malaysia: bersih sesi lama, semak bayaran online tergantung).

---

## Bahagian D: Drive Gateway (Apps Script)

1. Log masuk Google akaun persatuan (A1). Buka https://script.google.com > **New project**. Nama: `e-Takmir Drive Gateway`.
2. Padam kod asal, tampal seluruh isi `gateway/Code.gs`, Save.
3. Jana rahsia rawak panjang (min 32 aksara). Cara mudah: dalam pengurus kata laluan, jana kata laluan 48 aksara tanpa simbol. Simpan sebagai "GATEWAY_SECRET".
4. **Project Settings** (ikon gear) > **Script Properties** > Add: `GATEWAY_SECRET` = (rahsia tadi).
5. Kembali ke editor, pilih fungsi `setupFolders` > **Run** > benarkan akses Drive. Folder `e-Takmir Melaka/{gambar,slip,tuntutan,aduan,_arkib}` akan dicipta. **Jangan kongsi folder ini kepada sesiapa.**
6. **Deploy** > **New deployment** > jenis **Web app** > Execute as: **Me** > Who has access: **Anyone** > Deploy. Salin URL yang berakhir `/exec`.
   - "Anyone" diperlukan supaya Worker boleh memanggilnya; skrip menolak semua permintaan tanpa `GATEWAY_SECRET` yang betul.
7. Jika kod Apps Script diubah kemudian: **Deploy** > **Manage deployments** > edit > Version: New version. (URL kekal sama.)

---

## Bahagian E: Google Sign-In (pilihan tetapi disyorkan)

1. https://console.cloud.google.com dengan akaun A1 > cipta projek `e-Takmir`.
2. **APIs & Services** > **OAuth consent screen**: User type **External**, nama app "e-Takmir Melaka", email sokongan persatuan. Scope: hanya `openid`, `email`, `profile` (tiada scope sensitif, jadi tiada semakan Google). **Publish app** (In production).
3. **Credentials** > **Create credentials** > **OAuth client ID** > Web application.
   - Authorized JavaScript origins: `https://etakmir-melaka.<akaun>.workers.dev` dan domain sebenar (Bahagian I) jika ada.
   - Redirect URI: tidak perlu.
4. Salin **Client ID** (`xxxx.apps.googleusercontent.com`). Ini bukan rahsia, tetapi tetap letak sebagai secret supaya mudah ditukar.

---

## Bahagian F: Bayarcash

1. Log masuk konsol **sandbox** Bayarcash dahulu. Dapatkan tiga nilai: **API Token** (Personal Access Token), **API Secret Key**, dan **Portal Key** (portal pembayaran untuk yuran).
2. Catat **tarikh tamat** token jika dipaparkan. Masukkan tarikh ini dalam sistem nanti (Tetapan > Tarikh tamat token Bayarcash); dashboard admin dan bendahari akan beri amaran 30 hari sebelum tamat.
3. Callback URL dan return URL dihantar automatik oleh sistem bersama setiap bayaran:
   - Callback: `https://<domain>/api/gateway/callback`
   - Return: `https://<domain>/api/gateway/return`
   Jika portal Bayarcash minta domain/URL didaftarkan (whitelist), daftar dua alamat ini.
4. **Perlu disahkan di sandbox (belum dapat diuji tanpa akaun):** format status transaksi yang dipulangkan API (nombor 0-5 atau label). Sistem menerima kedua-dua; semak sekali dalam S-31 Callback Bayarcash selepas bayaran ujian pertama.

---

## Bahagian G: Masukkan secrets di Cloudflare

Worker > **Settings** > **Variables and Secrets** > **Add** (jenis **Secret**, kecuali `BAYARCASH_ENV` boleh jenis Text):

| Nama | Nilai | Dari |
|------|-------|------|
| `GATEWAY_URL` | URL `/exec` | D6 |
| `GATEWAY_SECRET` | rahsia 48 aksara (SAMA dengan Script Properties) | D3 |
| `GOOGLE_CLIENT_ID` | `xxxx.apps.googleusercontent.com` | E4 |
| `BAYARCASH_ENV` | `sandbox` (tukar ke `production` semasa go-live) | |
| `BAYARCASH_API_TOKEN` | token | F1 |
| `BAYARCASH_API_SECRET_KEY` | secret key | F1 |
| `BAYARCASH_PORTAL_KEY` | portal key | F1 |
| `SETUP_TOKEN` | rentetan rawak 32+ aksara, sekali guna | jana sendiri |

**Jangan** tetapkan `BAYARCASH_MOCK_URL` di Cloudflare (untuk ujian tempatan sahaja).
Selepas tambah secrets, Worker deploy semula secara automatik.

---

## Bahagian H: Admin pertama dan tetapan

1. Buka `https://<domain>/setup`. Masukkan `SETUP_TOKEN`, nama penuh dan No. IC admin. Kata laluan sementara dipaparkan **sekali**; salin.
2. **Padam secret `SETUP_TOKEN`** di Cloudflare. (Halaman `/setup` juga terkunci automatik selepas admin wujud.)
3. Log masuk sebagai admin, tukar kata laluan, terima notis privasi.
4. **Tetapan** (S-27): isi nama persatuan, no. pendaftaran ROS, alamat, **maklumat akaun bank** (untuk guru yang bayar melalui slip), nota resit, tarikh tamat token Bayarcash. Hidup/matikan add-on semak resit awam dan WhatsApp.
5. **Jenis tuntutan**: kemas kini kadar, had, syarat dan dokumen setiap jenis apabila persatuan maklum. Jenis baharu boleh ditambah tanpa ubah kod.
6. Notis privasi dalam sistem masih **DRAF** (`public/js/views/privasi.js`). Dapatkan kelulusan persatuan; jika teks diubah, naikkan **Versi notis privasi** di Tetapan supaya semua pengguna bersetuju semula.

---

## Bahagian I: Domain (pilihan)

1. Domain mesti diurus DNS oleh Cloudflare (tukar nameserver di pendaftar domain).
2. Worker > **Settings** > **Domains & Routes** > **Add** > Custom domain > `etakmir.<domain>`.
3. Tambah domain ini dalam Google OAuth (E3) dan Bayarcash (F3).

---

## Bahagian J: Import data sebenar (susunan penting)

1. **Guru** (S-08 Import Guru): Excel dengan lajur No. IC, Nama, Daerah, Telefon, Email, Sekolah, Tarikh Mula Yuran, Status. Buat **pratonton** dahulu, betulkan ralat, kemudian import.
2. **Kadar yuran** (S-17): tetapkan kadar bulanan/tahunan 2020 hingga 2027 dengan bendahari.
3. **Jana jadual** setiap tahun (S-17 > Jana). Selamat diulang; tidak menimpa status bayaran.
4. **Bayaran lama** (S-18): Excel No. IC, Tahun, Bulan (kosong = tahunan), Jumlah (RM), Tarikh Bayar, Kaedah, Rujukan. Semak jumlah import sepadan dengan rekod bendahari (laporan Kutipan, kaedah Import).
5. **Pengecualian** (S-09): tandakan bulan dikecualikan dengan catatan jika ada.
6. **Akaun guru** (S-26 Urus Pengguna): jana kod aktivasi, eksport CSV, hantar kod kepada setiap guru melalui WhatsApp peribadi. Kod sah 7 hari, sekali guna.
7. Lantik role: YDP, Setiausaha, Bendahari (selepas mereka aktifkan akaun guru masing-masing). **Disyorkan dua Bendahari** (Bendahari dan Penolong) kerana bendahari tidak boleh meluluskan bayaran atau mengesahkan tuntutan sendiri.

---

## Bahagian K: Ujian akhir sebelum umum kepada guru (UAT)

Tanda setiap satu:

- [ ] Log masuk IC + kata laluan (admin, YDP, SU, bendahari, 1 guru)
- [ ] Log masuk Google (pautkan Gmail di Akaun Saya dahulu)
- [ ] Muat naik gambar profil (semak fail muncul dalam folder Drive `gambar`)
- [ ] Guru bayar 1 bulan melalui slip; bendahari lulus; resit PDF dijana
- [ ] Bayar RM1 di **sandbox** Bayarcash; status bertukar Diluluskan; resit dijana
- [ ] Tukar `BAYARCASH_ENV` ke `production` (dan kunci production), bayar **RM1 sebenar**, semak masuk akaun bank persatuan
- [ ] Hantar tuntutan; lalui semua peringkat (SU, Bendahari, YDP, Bendahari bayar)
- [ ] Hantar aduan; YDP/SU nampak; bendahari tidak nampak
- [ ] Eksport setiap laporan ke Excel dan PDF; jumlah sama dengan skrin
- [ ] Buka di telefon Android dan iPhone; pasang sebagai aplikasi (Android: butang Pasang; iPhone: Safari > Kongsi > Add to Home Screen)
- [ ] Ukur CPU log masuk: `npx wrangler tail` semasa log masuk; jika ralat "exceeded CPU", beritahu pembangun (iterasi PBKDF2 boleh dikurangkan tanpa pecahkan akaun)

---

## Bahagian L: Penyelenggaraan berkala

| Bila | Tindakan |
|------|----------|
| Setiap hari | Tiada. Cron 03:17 membersihkan sesi dan menyemak bayaran online tergantung. |
| Setiap minggu | Bendahari: semak S-31 Callback Bayarcash untuk status "Tidak Sepadan" atau "Checksum Tidak Sah". |
| Sebelum token Bayarcash tamat | Jana token baharu di portal Bayarcash, kemas kini secret `BAYARCASH_API_TOKEN`, kemas kini tarikh tamat di Tetapan. |
| Setiap bulan | Eksport D1 sebagai backup: D1 > database > (menu) Export, atau `npx wrangler d1 export etakmir --remote --output backup-YYYYMMDD.sql`. Simpan di Drive persatuan (folder berasingan, tidak dikongsi). |
| Setiap tahun | Semak kadar yuran tahun baharu (S-17) dan jana jadual. Tambah tahun dalam `fee_rates` jika melebihi 2027 (perlu pembangun). |
| Tukar AJK | Admin tukar role di S-26. Role lama hilang serta-merta (sesi ditamatkan). |
| Jika kebocoran disyaki | Tukar `GATEWAY_SECRET` (di Apps Script DAN Cloudflare serentak), jana semula token Bayarcash, minta semua pengguna log keluar semua peranti. Rujuk prosedur makluman PDPA persatuan. |

---

## Ujian tempatan (untuk pembangun)

```bash
npm install
# .dev.vars (tidak di-commit) untuk ujian: BAYARCASH_ENV=mock, BAYARCASH_MOCK_URL=http://127.0.0.1:8791/v3/,
# BAYARCASH_API_TOKEN=mock-token, BAYARCASH_API_SECRET_KEY=<apa-apa>, BAYARCASH_PORTAL_KEY=<apa-apa>,
# GATEWAY_URL=http://127.0.0.1:8790/macros/s/MOCK/exec, GATEWAY_SECRET=<sama dengan mock>, SETUP_TOKEN=<apa-apa>
npm test        # reset DB tempatan, mula pelayan + mock, jalankan Fasa 0-9 dan pentest
```
