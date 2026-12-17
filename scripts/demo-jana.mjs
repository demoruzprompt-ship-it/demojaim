// Jana snapshot data DEMO (src/demo/data.js) dengan menjalankan aliran sebenar melalui API Worker dalam mod demo.
// Semua nama, IC, telefon dan emel adalah REKAAN. Jalankan semula bila skema atau aliran berubah:
//   node scripts/demo-jana.mjs
// Keperluan: wrangler (npx), port 8795 kosong. Tidak menyentuh DB ujian (.wrangler/state) atau DB sebenar.
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASET = path.join(ROOT, 'scripts/demo-aset');
const PERSIST = path.join(ROOT, '.wrangler/demo-jana');
const PORT = 8795;
const BASE = `http://127.0.0.1:${PORT}`;
process.chdir(ROOT);

// ---------- pembantu ----------
function sqlx(q, json = true) {
  const args = ['wrangler', 'd1', 'execute', 'etakmir', '--local', '--persist-to', PERSIST, json ? '--json' : '--yes', '--command', q];
  const out = execFileSync('npx', args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
  return json ? JSON.parse(out.toString())[0].results : null;
}
function sqlFile(f) {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'etakmir', '--local', '--persist-to', PERSIST, '--file', f], { stdio: ['ignore', 'pipe', 'pipe'] });
}
const q = (s) => (s === null || s === undefined ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`);
const b64 = (f) => readFileSync(path.join(ASET, f)).toString('base64');
const fail = (nama_asal, f) => ({ nama_asal, data_base64: b64(f) });

class Klien {
  constructor() { this.cookie = null; this.ip = '10.77.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250 + 1); }
  async req(method, p, body) {
    const headers = { 'CF-Connecting-IP': this.ip, Origin: BASE };
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(BASE + p, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, redirect: 'manual' });
    const sc = r.headers.get('set-cookie');
    if (sc && sc.startsWith('__Host-sesi')) this.cookie = sc.split(';')[0];
    const t = await r.text(); let data; try { data = JSON.parse(t); } catch { data = t; }
    if (r.status >= 400) throw new Error(`${method} ${p} -> ${r.status} ${t.slice(0, 300)}`);
    return data;
  }
  get(p) { return this.req('GET', p); }
  post(p, b = {}) { return this.req('POST', p, b); }
  put(p, b = {}) { return this.req('PUT', p, b); }
}
async function masuk(peranan) { const k = new Klien(); await k.post('/api/demo/masuk', { peranan }); return k; }

// RNG berbiji supaya snapshot boleh dijana semula dengan hasil yang sama.
let seed = 20261217;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pilih = (a) => a[Math.floor(rnd() * a.length)];

// ---------- data rekaan ----------
const DEMO = [
  // key, user_id, member_id, nama, ic, daerah, role, jawatan
  ['admin', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'NORHAYATI BINTI ABD RAHMAN', '850314049901', 1, 'admin', 'Pentadbir Sistem'],
  ['ydp', 'd0000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000002', 'HJ. YUSOF BIN ISMAIL', '650822049902', 1, 'ydp', 'Yang Dipertua'],
  ['su', 'd0000000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000003', 'SALMAH BINTI OTHMAN', '780509049903', 2, 'su', 'Setiausaha'],
  ['bendahari', 'd0000000-0000-4000-8000-000000000004', 'd1000000-0000-4000-8000-000000000004', 'BADRUL HISYAM BIN KASSIM', '800117049904', 3, 'bendahari', 'Bendahari'],
  ['guru', 'd0000000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-000000000005', 'AHMAD FAUZI BIN HASSAN', '881203049905', 1, 'guru', 'Guru Takmir'],
  ['guru2', 'd0000000-0000-4000-8000-000000000006', 'd1000000-0000-4000-8000-000000000006', 'SITI AISYAH BINTI MAHMUD', '900628049906', 2, 'guru', 'Guru Takmir'],
];
const LELAKI = ['MOHD RIDZUAN', 'ABDUL HALIM', 'MUHAMMAD HAFIZ', 'ZULKIFLI', 'KAMARUL ARIFFIN', 'MOHD NAZRI', 'AZMAN', 'SHAHRUL NIZAM', 'IDRIS', 'HAMZAH', 'RAHIM', 'FAIZAL', 'ISMAIL', 'JAMALUDDIN', 'KHAIRUL ANUAR', 'MOHD SYAFIQ', 'NOR AZLAN', 'SUHAIMI', 'ROSLAN', 'AMIRUL'];
const PEREMPUAN = ['NURUL HUDA', 'SITI KHADIJAH', 'FATIMAH', 'ROHANA', 'NOR AINI', 'ZAINAB', 'HALIMAH', 'NURUL IZZAH', 'AMINAH', 'SALWA', 'NORAZLINA', 'ROSMAH', 'HASLINDA', 'MARIAM', 'AZIZAH', 'SUHAILA'];
const BAPA = ['ABDULLAH', 'AHMAD', 'OMAR', 'YAAKOB', 'MAT ISA', 'HUSIN', 'SULAIMAN', 'DAUD', 'ARIFFIN', 'MANSOR', 'RAMLI', 'SAMAD', 'JUSOH', 'TAHIR', 'ZAKARIA', 'IBRAHIM'];
const SEKOLAH = ['KAFA Masjid Al-Azim', 'Madrasah Al-Ehsaniah', 'KAFA Masjid Tanah', 'Madrasah Nurul Huda', 'KAFA Surau Al-Hidayah', 'Madrasah Darul Ulum', 'KAFA Masjid Jasin', 'Madrasah Al-Falah', 'KAFA Masjid Alor Gajah', 'Madrasah Tarbiyah Islamiyah'];

function janaAhli() {
  const out = [];
  const guna = new Set(DEMO.map((d) => d[4]));
  for (let i = 0; i < 54; i++) {
    const lelaki = rnd() < 0.55;
    const nama = `${pilih(lelaki ? LELAKI : PEREMPUAN)} ${lelaki ? 'BIN' : 'BINTI'} ${pilih(BAPA)}`;
    const yy = 60 + Math.floor(rnd() * 38); const mm = 1 + Math.floor(rnd() * 12); const dd = 1 + Math.floor(rnd() * 28);
    let ic; do { ic = `${yy}${String(mm).padStart(2, '0')}${String(dd).padStart(2, '0')}0499${String(10 + i).padStart(2, '0')}`; } while (guna.has(ic));
    guna.add(ic);
    const id = 'd2000000-0000-4000-8000-' + String(i + 1).padStart(12, '0');
    const status = i === 50 ? 'Pencen' : i === 51 ? 'Berhenti' : i === 52 ? 'Meninggal Dunia' : 'Aktif';
    const mula = i >= 46 && i < 50 ? '2026-03-01' : '2024-01-01'; // beberapa ahli baharu 2026
    out.push({ id, nama, ic, daerah: 1 + Math.floor(rnd() * 3), sekolah: pilih(SEKOLAH), telefon: '01' + (2 + Math.floor(rnd() * 8)) + String(1000000 + Math.floor(rnd() * 8999999)),
      email: rnd() < 0.7 ? `ahli${String(i + 1).padStart(2, '0')}@contoh.test` : null, status, mula, tarikh_status: status === 'Aktif' ? null : '2026-06-30' });
  }
  return out;
}

// ---------- mula ----------
try { await fetch(BASE + '/api/health'); throw new Error(`Port ${PORT} sedang digunakan. Hentikan proses lama dahulu.`); } catch (e) { if (String(e.message).startsWith('Port')) throw e; }
const t0 = Date.now();
rmSync(PERSIST, { recursive: true, force: true });
mkdirSync(PERSIST, { recursive: true });
for (const f of ['db/schema.sql', 'db/demo.sql', 'db/seed.sql']) sqlFile(f);

const ahli = janaAhli();
const st = [`INSERT INTO demo_meta (kunci, nilai) VALUES ('demo_db', '1')`]; // penanda: pengawal demo hanya menyentuh DB bertanda
for (const d of DEMO) {
  st.push(`INSERT INTO members (id, ic_no, nama, daerah_id, no_telefon, email, sekolah, jawatan, tarikh_mula_yuran, created_at, updated_at) VALUES (${q(d[2])}, ${q(d[4])}, ${q(d[3])}, ${d[5]}, ${q('0136' + d[4].slice(-6))}, ${q(d[0] + '@contoh.test')}, ${q(pilih(SEKOLAH))}, ${q(d[7])}, '2024-01-01', '2026-01-05T01:00:00Z', '2026-01-05T01:00:00Z')`);
  st.push(`INSERT INTO users (id, member_id, role, nama_paparan, ic_no, email, aktif, must_change_password, created_at) VALUES (${q(d[1])}, ${q(d[2])}, ${q(d[6])}, ${q(d[3])}, ${q(d[4])}, ${q(d[0] + '@contoh.test')}, 1, 0, '2026-01-05T01:00:00Z')`);
  st.push(`INSERT INTO consents (user_id, versi_notis, jenis) VALUES (${q(d[1])}, '1.0', 'umum')`);
}
for (const a of ahli) {
  st.push(`INSERT INTO members (id, ic_no, nama, daerah_id, no_telefon, email, sekolah, jawatan, tarikh_mula_yuran, status, tarikh_status, created_at, updated_at) VALUES (${q(a.id)}, ${q(a.ic)}, ${q(a.nama)}, ${a.daerah}, ${q(a.telefon)}, ${q(a.email)}, ${q(a.sekolah)}, 'Guru Takmir', ${q(a.mula)}, ${q(a.status)}, ${q(a.tarikh_status)}, '2026-01-05T01:00:00Z', '2026-01-05T01:00:00Z')`);
}
sqlx(st.join(';\n'), false);

// Worker demo (persist berasingan). ensureDemo tidak menimpa kerana pengguna sudah wujud.
const W = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', PERSIST, '--var', 'DEMO_MODE:1'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let wlog = ''; W.stdout.on('data', (d) => { wlog += d; }); W.stderr.on('data', (d) => { wlog += d; });
const tutup = () => { try { process.kill(-W.pid, 'SIGTERM'); } catch { /* */ } }; // hentikan seluruh kumpulan proses (npx, wrangler, workerd)
process.on('exit', tutup);
for (let i = 0; i < 90; i++) {
  try { const r = await fetch(BASE + '/api/health'); if (r.ok) break; } catch { /* tunggu */ }
  await new Promise((r) => setTimeout(r, 1000));
  if (i === 89) { console.error(wlog.slice(-2000)); throw new Error('wrangler dev tidak bermula'); }
}

try {
  const S = {};
  for (const k of ['admin', 'ydp', 'su', 'bendahari', 'guru', 'guru2']) S[k] = await masuk(k);

  // Tetapan persatuan (rekaan).
  await S.admin.put('/api/settings', {
    nama_persatuan: "Persatuan Guru Ta'amir Masjid & Madrasah Negeri Melaka (PERTAMA)",
    no_pendaftaran: 'PPM-000-04-DEMO',
    alamat: 'Aras 1, Kompleks Contoh, Jalan Demo, 75000 Melaka',
    maklumat_bank: 'Bank Contoh Berhad 1234-5678-9012 (akaun rekaan)',
    telefon_hubungi: '06-000 0000',
    emel_hubungi: 'urusetia@contoh.test',
    waktu_operasi: 'Isnin hingga Jumaat, 9.00 pagi hingga 5.00 petang',
    tentang_persatuan: 'PERTAMA menghimpunkan guru takmir masjid dan madrasah di seluruh Negeri Melaka.\nPersatuan mengurus yuran ahli, tabung kebajikan dan program pembangunan guru.\n\nIni sistem DEMO. Semua nama, IC dan transaksi di sini adalah rekaan.',
  });

  // Kadar yuran dan jadual 2024 hingga 2026.
  for (const y of [2024, 2025, 2026]) {
    await S.admin.put(`/api/fee-rates/${y}`, { kadar_tahunan_sen: 6000, kadar_bulanan_sen: 500 });
    await S.admin.post(`/api/fee-rates/${y}/jana`, {});
  }

  // Import bayaran lama (sejarah) untuk ahli lain: campuran tahunan, separa dan tertunggak.
  const rows = [];
  let baris = 2;
  const tunai = ['Tunai', 'Pindahan bank', 'Potongan gaji'];
  for (const a of ahli) {
    if (a.mula !== '2024-01-01') continue;
    const p = rnd();
    if (p < 0.88) rows.push({ baris: baris++, ic: a.ic, tahun: 2024, bulan: '', jumlah: '60.00', tarikh_bayar: `${10 + Math.floor(rnd() * 18)}/0${1 + Math.floor(rnd() * 3)}/2024`, kaedah: pilih(tunai), rujukan: 'L24-' + baris });
    const p25 = rnd();
    if (p25 < 0.72) rows.push({ baris: baris++, ic: a.ic, tahun: 2025, bulan: '', jumlah: '60.00', tarikh_bayar: `${10 + Math.floor(rnd() * 18)}/0${1 + Math.floor(rnd() * 4)}/2025`, kaedah: pilih(tunai), rujukan: 'L25-' + baris });
    else if (p25 < 0.85) for (let m = 1; m <= 6; m++) rows.push({ baris: baris++, ic: a.ic, tahun: 2025, bulan: m, jumlah: '5.00', tarikh_bayar: `05/${String(m).padStart(2, '0')}/2025`, kaedah: 'Tunai', rujukan: '' });
    if (a.status !== 'Aktif') continue;
    const p26 = rnd();
    if (p26 < 0.42) rows.push({ baris: baris++, ic: a.ic, tahun: 2026, bulan: '', jumlah: '60.00', tarikh_bayar: `${10 + Math.floor(rnd() * 18)}/02/2026`, kaedah: pilih(tunai), rujukan: 'L26-' + baris });
    else if (p26 < 0.7) { const k = 3 + Math.floor(rnd() * 7); for (let m = 1; m <= k; m++) rows.push({ baris: baris++, ic: a.ic, tahun: 2026, bulan: m, jumlah: '5.00', tarikh_bayar: `07/${String(m).padStart(2, '0')}/2026`, kaedah: 'Tunai', rujukan: '' }); }
  }
  // Akaun demo guru: sejarah 2024/2025 lunas, 2026 Jan-Jun lunas.
  for (const d of DEMO) {
    rows.push({ baris: baris++, ic: d[4], tahun: 2024, bulan: '', jumlah: '60.00', tarikh_bayar: '15/01/2024', kaedah: 'Tunai', rujukan: 'L24-D' + baris });
    if (d[0] !== 'guru2') rows.push({ baris: baris++, ic: d[4], tahun: 2025, bulan: '', jumlah: '60.00', tarikh_bayar: '12/01/2025', kaedah: 'Pindahan bank', rujukan: 'L25-D' + baris });
    if (['admin', 'ydp', 'su', 'bendahari'].includes(d[0])) rows.push({ baris: baris++, ic: d[4], tahun: 2026, bulan: '', jumlah: '60.00', tarikh_bayar: '14/01/2026', kaedah: 'Pindahan bank', rujukan: 'L26-D' + baris });
  }
  for (let m = 1; m <= 6; m++) rows.push({ baris: baris++, ic: DEMO[4][4], tahun: 2026, bulan: m, jumlah: '5.00', tarikh_bayar: `03/${String(m).padStart(2, '0')}/2026`, kaedah: 'Tunai', rujukan: '' });
  let bid = null;
  for (let i = 0; i < rows.length; i += 50) {
    const r = await S.admin.post('/api/payments/import', { rows: rows.slice(i, i + 50), nama_fail: 'rekod-yuran-lama.xlsx', batch_id: bid || undefined, selesai: i + 50 >= rows.length });
    bid = r.batch_id;
    if (r.ralat && r.ralat.length) console.log('  ralat import:', JSON.stringify(r.ralat.slice(0, 3)));
  }
  console.log(`import bayaran lama: ${rows.length} baris`);

  // Pengecualian (cuti sakit panjang) untuk seorang ahli.
  const ex = sqlx(`SELECT id FROM fee_dues WHERE member_id = '${ahli[3].id}' AND tahun = 2026 AND bulan IN (7,8,9) AND status = 'Belum Bayar'`).map((x) => x.id);
  if (ex.length) await S.admin.post('/api/dues/kecuali', { due_ids: ex, catatan: 'Cuti sakit panjang (contoh)' });

  // Import ahli baharu melalui S-18 supaya sejarah import ada contoh.
  await S.su.post('/api/members/import', { nama_fail: 'senarai-guru-baharu.xlsx', selesai: true, rows: [
    { baris: 2, nama: 'Mohd Akmal bin Rashid', ic: '950411049971', daerah: 'Jasin', emel: 'akmal@contoh.test' },
    { baris: 3, nama: 'Nur Syahirah binti Kamal', ic: '960923049972', daerah: 'Alor Gajah', emel: '' },
    { baris: 4, nama: 'Hafizuddin bin Zainal', ic: '930707049973', daerah: 'Melaka Tengah', emel: 'hafiz@contoh.test' },
  ] });

  const dues = (k, tahun, bulan) => sqlx(`SELECT id FROM fee_dues WHERE member_id = '${DEMO.find((d) => d[0] === k)[2]}' AND tahun = ${tahun} AND bulan IN (${bulan.join(',')}) ORDER BY bulan`).map((x) => x.id);
  const slip = fail('slip-bank.jpg', 'slip.jpg');

  // Guru (Ahmad): bayaran manual Jul-Sep diluluskan, online Okt berjaya. Nov-Dis dibiar untuk pelawat cuba.
  let r = await S.guru.post('/api/payments/manual', { skop: 'Bulanan', due_ids: dues('guru', 2026, [7, 8, 9]), tarikh_bayar: '2026-10-02', slip, catatan: 'Bayaran Julai hingga September' });
  await S.bendahari.post(`/api/payments/${r.id}/lulus`, {});
  r = await S.guru.post('/api/payments/online', { skop: 'Bulanan', due_ids: dues('guru', 2026, [10]), payer_email: 'guru@contoh.test', payer_telefon: '0136203905' });
  await S.guru.post(`/api/demo/bank/${r.rujukan}`, { keputusan: 'berjaya', bank: 'Bank Contoh' });
  // Cubaan online yang dibatalkan (untuk contoh status).
  r = await S.guru.post('/api/payments/online', { skop: 'Bulanan', due_ids: dues('guru', 2026, [11]), payer_email: 'guru@contoh.test', payer_telefon: '0136203905' });
  await S.guru.post(`/api/demo/bank/${r.rujukan}`, { keputusan: 'batal' });

  // Guru 2 (Siti): satu bayaran ditolak, satu menunggu kelulusan bendahari.
  r = await S.guru2.post('/api/payments/manual', { skop: 'Bulanan', due_ids: dues('guru2', 2025, [1, 2]), tarikh_bayar: '2026-11-20', slip });
  await S.bendahari.post(`/api/payments/${r.id}/tolak`, { sebab: 'Jumlah dalam slip tidak sepadan dengan bulan dipilih' });
  await S.guru2.post('/api/payments/manual', { skop: 'Bulanan', due_ids: dues('guru2', 2025, [1, 2, 3, 4, 5, 6]), tarikh_bayar: '2026-12-10', slip, catatan: 'Bayaran tertunggak 2025' });

  // Tuntutan kebajikan.
  const jenis = await S.guru.get('/api/claim-types');
  const tid = (n) => (jenis.jenis || jenis.data || jenis.senarai || jenis.claim_types || jenis.items || Object.values(jenis).find(Array.isArray)).find((x) => x.nama === n).id;
  const surat = fail('surat-hospital.pdf', 'surat.pdf');
  r = await S.guru.post('/api/claims', { claim_type_id: tid('Masuk Wad'), tarikh_kejadian: '2026-11-03', butiran: 'Dimasukkan ke wad Hospital Contoh Melaka selama 3 hari kerana demam denggi.', jumlah_dituntut: 300, persetujuan_kesihatan: true, lampiran: surat });
  const c1 = r.id;
  await S.guru.post(`/api/claims/${c1}/tindakan`, { tindakan: 'Hantar' });
  await S.su.post(`/api/claims/${c1}/tindakan`, { tindakan: 'Semak', catatan: 'Dokumen lengkap' });
  await S.bendahari.post(`/api/claims/${c1}/tindakan`, { tindakan: 'Sahkan', catatan: 'Yuran ahli lunas hingga Oktober' });
  await S.ydp.post(`/api/claims/${c1}/tindakan`, { tindakan: 'Lulus', jumlah_diluluskan: 300, catatan: 'Diluluskan mengikut kadar' });
  await S.bendahari.post(`/api/claims/${c1}/tindakan`, { tindakan: 'Bayar', bayar_tarikh: '2026-11-25', bayar_rujukan: 'TRF-DEMO-1125' });
  r = await S.guru2.post('/api/claims', { claim_type_id: tid('Masuk Wad'), tarikh_kejadian: '2026-12-08', butiran: 'Pembedahan kecil di Hospital Contoh Alor Gajah, 2 hari di wad.', jumlah_dituntut: 200, persetujuan_kesihatan: true, lampiran: surat });
  await S.guru2.post(`/api/claims/${r.id}/tindakan`, { tindakan: 'Hantar' });
  r = await S.guru.post('/api/claims', { claim_type_id: tid('Haji'), tarikh_kejadian: '2026-12-01', butiran: 'Permohonan sumbangan menunaikan haji musim 2027 (draf).', jumlah_dituntut: 500, lampiran: surat });

  // Aduan.
  r = await S.guru.post('/api/complaints', { tajuk: 'Kipas kelas KAFA rosak', butiran: 'Dua kipas siling di kelas KAFA tidak berfungsi sejak awal bulan. Mohon tindakan.' });
  r = await S.guru2.post('/api/complaints', { tajuk: 'Elaun guru lewat dibayar', butiran: 'Elaun bulan November masih belum diterima. Mohon semakan pihak persatuan.' });
  await S.ydp.put('/api/complaints/' + r.id, { status: 'Dalam Semakan', catatan_dalaman: 'Sudah hubungi pihak masjid, menunggu jawapan.' });

  // Laman web: pengumuman dan artikel.
  const pos = async (k, b, gambar) => {
    const p = await S[k].post('/api/posts', b);
    if (gambar) await S[k].post(`/api/posts/${p.id}/fail`, { peranan: 'gambar', fail: { nama_asal: gambar, data_base64: b64(gambar) } });
    return p;
  };
  await pos('su', { jenis: 'pengumuman', kategori: 'Yuran', status: 'terbit', disemat: true, terbit_pada: '2026-12-01T09:00', tajuk: 'Yuran tahun 2027 kini boleh dibayar',
    ringkasan: 'Ahli boleh membayar yuran 2027 secara online atau manual mulai 1 Januari 2027.',
    kandungan: 'Assalamualaikum dan salam sejahtera.\n\nYuran keahlian tahun 2027 kekal RM60 setahun atau RM5 sebulan.\n\n## Cara bayar\n- Online melalui FPX (log masuk, pilih Bayar Yuran)\n- Manual: pindahan bank dan muat naik slip\n\nSemua bayaran akan disahkan oleh Bendahari dan resit dijana secara automatik.' });
  await pos('su', { jenis: 'pengumuman', kategori: 'Program', status: 'terbit', terbit_pada: '2026-11-20T10:00', tajuk: 'Mesyuarat Agung Tahunan kali ke-12',
    ringkasan: 'Semua ahli dijemput hadir pada 10 Januari 2027.', kandungan: 'Mesyuarat Agung Tahunan akan diadakan pada 10 Januari 2027 (Ahad), jam 9.00 pagi di Dewan Seminar, Bandar Hilir.\n\n## Agenda\n- Laporan tahunan\n- Penyata kewangan\n- Pemilihan AJK sesi 2027/2029' }, 'mesyuarat.jpg');
  await pos('admin', { jenis: 'pengumuman', kategori: 'Kebajikan', status: 'terbit', terbit_pada: '2026-11-02T08:30', tajuk: 'Tuntutan kebajikan kini boleh dibuat secara online',
    kandungan: 'Ahli boleh memohon tuntutan kebajikan (masuk wad, haji, kematian) melalui menu Tuntutan. Sila sediakan dokumen sokongan dalam format PDF atau gambar.' });
  await pos('su', { jenis: 'pengumuman', kategori: 'Umum', status: 'terbit', terbit_pada: '2026-10-15T09:00', tajuk: 'Kemas kini maklumat peribadi ahli',
    kandungan: 'Ahli diminta menyemak nombor telefon dan emel dalam profil supaya peringatan yuran dan resit dapat dihantar dengan betul.' });
  await pos('su', { jenis: 'pengumuman', kategori: 'Program', status: 'draf', tajuk: 'Draf: Program Iftar 2027',
    kandungan: 'Pengumuman ini masih draf dan tidak kelihatan kepada orang awam.' });
  await pos('su', { jenis: 'artikel', kategori: 'Aktiviti', status: 'terbit', terbit_pada: '2026-12-05T11:00', tajuk: 'Kursus Pedagogi Al-Quran untuk guru KAFA',
    ringkasan: 'Seramai 85 guru menyertai kursus dua hari di Ayer Keroh.', kandungan: 'Kursus Pedagogi Al-Quran anjuran PERTAMA telah berlangsung selama dua hari dengan penyertaan 85 orang guru dari tiga daerah.\n\n## Antara pengisian\n- Teknik talaqqi dan musyafahah\n- Pengurusan kelas yang berkesan\n- Penilaian bacaan murid\n\nTerima kasih kepada semua penceramah dan peserta.' }, 'kursus.jpg');
  await pos('admin', { jenis: 'artikel', kategori: 'Berita', status: 'terbit', terbit_pada: '2026-11-12T15:00', tajuk: 'Ziarah kebajikan ke rumah ahli di Jasin',
    kandungan: 'AJK kebajikan telah menziarahi tiga orang ahli yang uzur di daerah Jasin dan menyampaikan sumbangan tabung kebajikan persatuan.' }, 'ziarah.jpg');
  await pos('su', { jenis: 'artikel', kategori: 'Ilmu', status: 'terbit', terbit_pada: '2026-10-28T20:00', tajuk: 'Tips mengurus kelas KAFA yang ramai murid',
    kandungan: 'Kelas yang ramai murid memerlukan perancangan yang teliti.\n\n## Cadangan\n- Bahagikan murid mengikut tahap bacaan\n- Lantik ketua kumpulan\n- Gunakan rekod kemajuan mingguan' }, 'ramadan.jpg');

  // ---------- dump ----------
  sqlx("DELETE FROM sessions; DELETE FROM login_attempts; DELETE FROM demo_rate; DELETE FROM demo_meta; DELETE FROM settings WHERE kunci LIKE 'drive_%' OR kunci LIKE 'gmail_%'", false);
  // Pembersihan audit: buang rekod log masuk penjanaan.
  sqlx("DELETE FROM audit_log WHERE tindakan = 'LOGIN_BERJAYA'", false);
} finally {
  tutup();
}

const JADUAL = ['settings', 'daerah', 'members', 'users', 'activation_codes', 'fee_rates', 'files', 'payments', 'fee_dues', 'payment_items',
  'counters', 'receipts', 'gateway_events', 'claim_types', 'claims', 'claim_events', 'complaints', 'import_batches', 'audit_log', 'consents',
  'posts', 'post_files', 'demo_files', 'demo_outbox', 'demo_tx'];

const lit = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  // Baris baharu sebagai char(10) supaya setiap kenyataan kekal satu baris.
  return String(v).split('\n').map((x) => `'${x.replace(/'/g, "''")}'`).join('||char(10)||');
};
const SNAP = [];
for (const t of JADUAL) {
  const cols = sqlx(`SELECT name FROM pragma_table_info('${t}') ORDER BY cid`).map((x) => x.name);
  const sel = cols.map((c) => (t === 'demo_files' && c === 'data' ? 'hex(data) AS data' : c)).join(', ');
  const rows = sqlx(`SELECT ${sel} FROM ${t} ORDER BY rowid`);
  let buf = []; let size = 0;
  const flush = () => { if (buf.length) SNAP.push(`INSERT INTO ${t} (${cols.join(', ')}) VALUES ${buf.join(', ')}`); buf = []; size = 0; };
  for (const r of rows) {
    const v = '(' + cols.map((c) => (t === 'demo_files' && c === 'data' ? `X'${r[c]}'` : lit(r[c]))).join(', ') + ')';
    if (buf.length >= 100 || size + v.length > 90000) flush();
    buf.push(v); size += v.length;
  }
  flush();
  console.log(`  ${t}: ${rows.length}`);
}

// Skema sebagai kenyataan berasingan (tanpa komen).
const skema = (f) => readFileSync(f, 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')
  .split(/;\s*\n/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const SCHEMA = [...skema('db/schema.sql'), ...skema('db/demo.sql')];

const pada = new Date().toISOString().slice(0, 19) + 'Z';
const out = `// DIJANA oleh scripts/demo-jana.mjs pada ${pada}. Jangan sunting dengan tangan.
// Data REKAAN untuk sistem demo sahaja (DEMO_MODE=1). Tidak digunakan oleh sistem sebenar.
export const SNAPSHOT_PADA = ${JSON.stringify(pada)};
export const SCHEMA = ${JSON.stringify(SCHEMA, null, 0).replace(/","/g, '",\n  "')};
export const SNAPSHOT = ${JSON.stringify(SNAP).replace(/","/g, '",\n  "')};
`;
writeFileSync('src/demo/data.js', out);
console.log(`src/demo/data.js: ${SCHEMA.length} skema, ${SNAP.length} kenyataan data, ${(out.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(0);
