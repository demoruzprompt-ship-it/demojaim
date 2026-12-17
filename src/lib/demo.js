// Mod DEMO (DEMO_MODE=1): sistem contoh awam untuk klien mencuba semua butang dengan data rekaan.
// Hanya aktif pada Worker demo yang berasingan (wrangler.demo.toml, D1 sendiri). Bila DEMO_MODE tidak ditetapkan,
// semua fungsi di sini tidak dipanggil dan laluan /api/demo/* memulangkan 404.
// Dalam demo: tiada emel sebenar (peti keluar demo), tiada Google Drive (fail dalam D1 demo),
// tiada Bayarcash sebenar (halaman bank simulasi). Data diset semula setiap malam dan melalui butang Set Semula.
import { json, readJson, bad, notFound, HttpError } from './http.js';
import { requireAuth } from './session.js';
import { clientIp, nowIso } from './util.js';
import { toB64, fromB64 } from './crypto.js';
// Data snapshot (~1 MB) dimuat secara malas supaya sistem sebenar tidak menilainya.
const data = () => import('../demo/data.js');

export const isDemo = (env) => String((env && env.DEMO_MODE) || '') === '1';

// Akaun demo (ID tetap dalam snapshot). Log masuk satu klik tanpa IC/kata laluan.
export const DEMO_AKAUN = {
  admin: { user_id: 'd0000000-0000-4000-8000-000000000001', role: 'admin' },
  ydp: { user_id: 'd0000000-0000-4000-8000-000000000002', role: 'ydp' },
  su: { user_id: 'd0000000-0000-4000-8000-000000000003', role: 'su' },
  bendahari: { user_id: 'd0000000-0000-4000-8000-000000000004', role: 'bendahari' },
  guru: { user_id: 'd0000000-0000-4000-8000-000000000005', role: 'guru' },
  guru2: { user_id: 'd0000000-0000-4000-8000-000000000006', role: 'guru' },
};

// Had untuk URL awam.
const HAD_FAIL = 1400 * 1024; // had satu fail dalam demo (had baris D1 ~2 MB)
const HAD_STORAN = 40 * 1024 * 1024; // jumlah semua fail demo
const HAD_BIL_FAIL = 400;
const HAD_TULIS_MINIT = 60; // permintaan tulis seminit setiap IP
const HAD_MASUK_10MIN = 30; // log masuk demo setiap 10 minit setiap IP
const SELANG_RESET_MS = 10 * 60 * 1000;

// Susunan padam: anak dahulu (FK). Snapshot dimasukkan mengikut susunan terbalik.
export const JADUAL_DEMO = [
  'post_files', 'posts', 'consents', 'audit_log', 'import_batches', 'complaints', 'claim_events', 'claims', 'claim_types',
  'gateway_events', 'receipts', 'counters', 'payment_items', 'fee_dues', 'payments', 'files', 'fee_rates',
  'login_attempts', 'sessions', 'activation_codes', 'users', 'members', 'daerah', 'settings',
  'demo_files', 'demo_outbox', 'demo_tx', 'demo_rate',
];

// Laluan yang disekat dalam demo (mengubah akses atau menyambung perkhidmatan luar).
const DISEKAT = [
  [/^\/api\/setup$/, 'Setup tidak tersedia dalam demo.'],
  [/^\/api\/auth\/google$/, 'Log masuk Google tidak tersedia dalam demo. Guna butang "Cuba sebagai".'],
  [/^\/api\/account\/(password|logout-all|google\/link|google\/unlink)$/, 'Tetapan akaun dikunci dalam demo.'],
  [/^\/api\/(drive|gmail)\/(sambung|putus)$/, 'Demo menggunakan storan dan peti keluar simulasi. Sambungan Google Drive/Gmail hanya pada sistem sebenar.'],
  [/^\/api\/gateway\/callback$/, 'Tidak tersedia dalam demo.'],
];

let siap = false;

const TANDA = 'demo_db'; // penanda dalam demo_meta: hanya DB yang ditanda boleh diset semula

async function adaTanda(env) {
  try { return !!(await env.DB.prepare('SELECT 1 AS x FROM demo_meta WHERE kunci = ? AND nilai = ?').bind(TANDA, '1').first()); } catch { return false; }
}

/**
 * Pastikan DB demo ada skema dan data. Dipanggil sebelum setiap permintaan API dalam mod demo (sekali setiap isolate).
 * PENGAWAL KESELAMATAN: DB yang sudah ada pengguna atau ahli tetapi TIDAK bertanda demo dianggap DB sebenar.
 * Demo enggan menyentuhnya (tiada set semula, tiada tulis) supaya data sebenar tidak boleh terpadam jika
 * Worker demo tersilap diikat pada D1 sebenar.
 */
export async function ensureDemo(env) {
  if (siap) return;
  if (!(await adaTanda(env))) {
    let n = 0;
    try {
      const u = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM members) AS m').first();
      n = (u.u || 0) + (u.m || 0);
    } catch { n = 0; } // jadual belum wujud: DB kosong
    if (n > 0) throw new HttpError(503, 'DEMO_BUKAN_DB_DEMO', 'Worker demo diikat pada pangkalan data yang bukan DB demo. Demo enggan menyentuhnya. Semak database_id dalam wrangler.demo.toml.');
    await resetDemo(env, { skema: true, awal: true });
  }
  siap = true;
}

/** Set semula semua data demo kepada snapshot (satu transaksi D1). Hanya pada DB bertanda demo (atau permulaan DB kosong). */
export async function resetDemo(env, { skema = false, awal = false } = {}) {
  if (!awal && !(await adaTanda(env))) throw new HttpError(503, 'DEMO_BUKAN_DB_DEMO', 'Set semula ditolak: ini bukan DB demo.');
  const { SCHEMA, SNAPSHOT, SNAPSHOT_PADA } = await data();
  const st = [];
  if (skema) for (const q of SCHEMA) st.push(env.DB.prepare(q));
  for (const t of JADUAL_DEMO) st.push(env.DB.prepare(`DELETE FROM ${t}`));
  for (const q of SNAPSHOT) st.push(env.DB.prepare(q));
  st.push(env.DB.prepare("INSERT INTO demo_meta (kunci, nilai) VALUES (?, '1') ON CONFLICT(kunci) DO UPDATE SET nilai = '1'").bind(TANDA));
  st.push(env.DB.prepare("INSERT INTO demo_meta (kunci, nilai) VALUES ('reset_pada', ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai").bind(nowIso()));
  await env.DB.batch(st);
  return { ok: true, snapshot: SNAPSHOT_PADA };
}

/** Semakan sebelum laluan API: sekatan dan had kadar tulis. */
export async function demoGuard(request, env, url) {
  for (const [re, msg] of DISEKAT) if (re.test(url.pathname)) throw new HttpError(403, 'DEMO_DISEKAT', msg);
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  const n = await kira(env, `w|${clientIp(request)}|${Math.floor(Date.now() / 60000)}`);
  if (n > HAD_TULIS_MINIT) throw new HttpError(429, 'DEMO_HAD', 'Terlalu banyak tindakan dalam masa singkat. Cuba lagi seminit lagi.');
}

async function kira(env, k) {
  const r = await env.DB.prepare('INSERT INTO demo_rate (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n').bind(k).first();
  return r ? r.n : 1;
}

// ---------- Laluan /api/demo/* ----------

/** POST /api/demo/masuk { peranan } */
export async function demoMasuk(request, env, loginResponse) {
  const ip = clientIp(request);
  if ((await kira(env, `m|${ip}|${Math.floor(Date.now() / 600000)}`)) > HAD_MASUK_10MIN) throw new HttpError(429, 'DEMO_HAD', 'Terlalu banyak log masuk. Cuba lagi sebentar.');
  const b = await readJson(request);
  const a = DEMO_AKAUN[String(b.peranan || '')];
  if (!a) throw bad('Peranan demo tidak sah.');
  // Pulihkan peranan/status akaun demo jika diubah oleh pelawat lain.
  await env.DB.prepare('UPDATE users SET role = ?, aktif = 1, must_change_password = 0 WHERE id = ?').bind(a.role, a.user_id).run();
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(a.user_id).first();
  if (!user) throw new HttpError(409, 'DEMO_ROSAK', 'Data demo tidak lengkap. Sila tekan Set Semula Demo.');
  return loginResponse(env, request, user, { user_id: user.id, tindakan: 'LOGIN_BERJAYA', entiti: 'users', entiti_id: user.id, ringkasan: 'Demo: ' + b.peranan, ip });
}

/** GET /api/demo/emel: peti keluar demo (awam; data rekaan sahaja). */
export async function demoEmel(request, env) {
  const r = await env.DB.prepare('SELECT id, kepada, subjek, teks, created_at FROM demo_outbox ORDER BY created_at DESC, rowid DESC LIMIT 30').all();
  return json({ ok: true, emel: r.results });
}

/** GET /api/demo/info */
export async function demoInfo(request, env) {
  const m = await env.DB.prepare("SELECT nilai FROM demo_meta WHERE kunci = 'reset_pada'").first();
  const f = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(saiz),0) AS saiz FROM demo_files').first();
  const { SNAPSHOT_PADA } = await data();
  return json({ ok: true, reset_pada: m ? m.nilai : null, snapshot: SNAPSHOT_PADA, fail: f.n, storan: f.saiz, had_storan: HAD_STORAN });
}

/** POST /api/demo/reset: sesiapa yang log masuk; sekali setiap 10 minit (semua pelawat berkongsi). */
export async function demoReset(request, env) {
  await requireAuth(request, env, null, { allowIncomplete: true });
  const m = await env.DB.prepare("SELECT nilai FROM demo_meta WHERE kunci = 'reset_pada'").first();
  const lalu = m ? Date.parse(m.nilai) : 0;
  if (Date.now() - lalu < SELANG_RESET_MS) {
    const minit = Math.ceil((SELANG_RESET_MS - (Date.now() - lalu)) / 60000);
    throw new HttpError(429, 'DEMO_RESET_TERLALU_KERAP', `Demo baru sahaja diset semula. Cuba lagi dalam ${minit} minit.`);
  }
  return json(await resetDemo(env));
}

async function pesananDemo(request, env, order) {
  const s = await requireAuth(request, env);
  const p = await env.DB.prepare(`SELECT p.id, p.member_id, p.status, p.jumlah_sen, p.rujukan, p.gateway_order_no, m.nama
    FROM payments p JOIN members m ON m.id = p.member_id WHERE p.gateway_order_no = ? AND p.kaedah = 'Bayarcash'`).bind(order).first();
  if (!p || (p.member_id !== s.member_id && !['admin', 'bendahari'].includes(s.role))) throw notFound('Pesanan tidak dijumpai.');
  return { s, p };
}

/** GET /api/demo/bank/:order: maklumat untuk halaman bank simulasi. */
export async function demoBankInfo(request, env, order) {
  const { p } = await pesananDemo(request, env, order);
  return json({ ok: true, id: p.id, rujukan: p.rujukan, order: p.gateway_order_no, jumlah_sen: p.jumlah_sen, nama: p.nama, status: p.status });
}

/** POST /api/demo/bank/:order { keputusan: berjaya|gagal|batal, bank } */
export async function demoBankBayar(request, env, order, processOrder) {
  const { s, p } = await pesananDemo(request, env, order);
  const b = await readJson(request);
  const kod = { berjaya: 3, gagal: 2, batal: 4 }[String(b.keputusan || '')];
  if (!kod) throw bad('Keputusan tidak sah.');
  if (p.status !== 'Menunggu Bayaran') return json({ ok: true, id: p.id, status: p.status });
  const bank = String(b.bank || 'Bank Demo').replace(/[^\p{L}\p{N} .&-]/gu, '').slice(0, 40) || 'Bank Demo';
  await env.DB.prepare('INSERT INTO demo_tx (id, order_number, amount, status, bank, created_at) VALUES (?,?,?,?,?,?)')
    .bind('trx_' + crypto.randomUUID().slice(0, 12), order, (p.jumlah_sen / 100).toFixed(2), kod, bank, nowIso()).run();
  const r = await processOrder(env, order, 'Return', { userId: s.user_id, ip: s.ip });
  return json({ ok: true, id: p.id, status: r.status });
}

// ---------- Pengganti perkhidmatan luar ----------

/** Pengganti createPaymentIntent: hantar pelayar ke halaman bank simulasi. */
export function demoIntent(data) {
  let origin = '';
  try { origin = new URL(data.return_url).origin; } catch { /* kosong */ }
  return { status: 200, body: { id: 'pi_demo_' + data.order_number, url: `${origin}/#/demo-bank/${encodeURIComponent(data.order_number)}` } };
}

/** Pengganti getTransactionsByOrderNumber. */
export async function demoTransactions(env, order) {
  const r = await env.DB.prepare('SELECT * FROM demo_tx WHERE order_number = ? ORDER BY created_at').bind(order).all();
  const desc = { 2: 'Failed', 3: 'Successful', 4: 'Cancelled' };
  return { status: 200, body: { data: r.results.map((t) => ({
    id: t.id, order_number: t.order_number, amount: Number(t.amount), currency: 'MYR', status: t.status, status_description: desc[t.status] || '',
    payer_bank_name: t.bank, exchange_reference_number: 'DEMO-' + t.id.slice(4, 12).toUpperCase(),
    datetime: t.created_at.replace('T', ' ').slice(0, 19), updated_at: t.created_at,
  })), meta: {} } };
}

/** Pengganti sendEmail: simpan dalam peti keluar demo. */
export async function demoSend(env, msg) {
  await env.DB.batch([
    env.DB.prepare('INSERT INTO demo_outbox (id, kepada, subjek, teks, created_at) VALUES (?,?,?,?,?)')
      .bind(crypto.randomUUID(), String(msg.to).slice(0, 200), String(msg.subject || '').slice(0, 300), String(msg.text || '').slice(0, 20000), nowIso()),
    env.DB.prepare('DELETE FROM demo_outbox WHERE id NOT IN (SELECT id FROM demo_outbox ORDER BY created_at DESC LIMIT 200)'),
  ]);
  return true;
}

/** Pengganti driveUpload: simpan bait dalam D1 demo. */
export async function demoUpload(env, { jenis, mime, dataB64 }) {
  const bytes = fromB64(dataB64);
  if (bytes.length > HAD_FAIL) throw new HttpError(413, 'FAIL_TERLALU_BESAR', `Dalam demo, had satu fail ialah ${Math.round(HAD_FAIL / 1024)} KB. Sistem sebenar menerima sehingga had biasa.`);
  const t = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(saiz),0) AS saiz FROM demo_files').first();
  if (t.n >= HAD_BIL_FAIL || t.saiz + bytes.length > HAD_STORAN) throw new HttpError(507, 'DEMO_STORAN_PENUH', 'Storan demo penuh. Tekan Set Semula Demo untuk mula semula.');
  const id = 'demo_' + crypto.randomUUID();
  await env.DB.prepare('INSERT INTO demo_files (id, jenis, mime, saiz, data, created_at) VALUES (?,?,?,?,?,?)').bind(id, jenis, mime, bytes.length, bytes, nowIso()).run();
  return id;
}

export async function demoDownload(env, id) {
  const f = await env.DB.prepare('SELECT mime, data FROM demo_files WHERE id = ?').bind(id).first();
  if (!f) throw new HttpError(404, 'TIDAK_DIJUMPAI', 'Fail tidak dijumpai dalam storan.');
  return { mime: f.mime, dataB64: toB64(new Uint8Array(f.data)) };
}

export async function demoDelete(env, id) {
  await env.DB.prepare('DELETE FROM demo_files WHERE id = ?').bind(id).run();
}

export const DEMO_STORAN = { disediakan: true, tersambung: true, sumber: 'demo', akaun: 'Storan demo (simulasi, bukan Google Drive)' };
export const DEMO_GMAIL = { disediakan: true, tersambung: true, akaun: 'Peti keluar demo (emel tidak dihantar)' };
