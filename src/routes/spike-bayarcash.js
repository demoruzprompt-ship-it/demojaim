// SPIKE Fasa 0 (IPD 0.6): uji Bayarcash sandbox hujung ke hujung.
// Hanya aktif bila SPIKE_BAYARCASH=1 DAN BAYARCASH_ENV=sandbox. Akan dibuang/diganti dalam Fasa 5.
import { json, readJson, bad, forbidden, notFound } from '../lib/http.js';
import { safeEqual } from '../lib/crypto.js';
import { nowIso } from '../lib/util.js';
import { createPaymentIntent, getTransactionsByOrderNumber, verifyTransactionCallback, verifyReturnUrl } from '../lib/bayarcash.js';

function enabled(env) {
  return env.SPIKE_BAYARCASH === '1' && env.BAYARCASH_ENV === 'sandbox';
}

function requireSetupToken(request, env) {
  const t = request.headers.get('X-Setup-Token') || '';
  if (!env.SETUP_TOKEN || !safeEqual(t, env.SETUP_TOKEN)) throw forbidden();
}

export async function spikeCreate(request, env) {
  if (!enabled(env)) throw notFound();
  requireSetupToken(request, env);
  const body = await readJson(request);
  if (!body.payer_email) throw bad('payer_email wajib.');
  const origin = new URL(request.url).origin;
  const order_number = 'SPK-' + Date.now();
  const r = await createPaymentIntent(env, {
    order_number,
    amount: '1.00',
    payer_name: String(body.payer_name || 'Ujian Spike'),
    payer_email: String(body.payer_email),
    payer_telephone_number: body.payer_telefon ? String(body.payer_telefon) : undefined,
    return_url: `${origin}/api/spike/bayarcash/return`,
    callback_url: `${origin}/api/spike/bayarcash/callback`,
  });
  await env.DB.prepare(
    "INSERT OR IGNORE INTO gateway_events (order_no, sumber_terakhir, payload_json, status_sahih, created_at) VALUES (?, NULL, ?, 'Belum Disahkan', ?)"
  ).bind(order_number, JSON.stringify({ spike: true, intent_status: r.status }), nowIso()).run();
  return json({ ok: r.status < 300, order_number, bayarcash_status: r.status, url: r.body && r.body.url, body: r.body });
}

export async function spikeCallback(request, env) {
  if (!enabled(env)) throw notFound();
  const form = Object.fromEntries((await request.formData()).entries());
  const sah = await verifyTransactionCallback(form, env.BAYARCASH_API_SECRET_KEY);
  const order = String(form.order_number || '').slice(0, 30) || 'TIADA-ORDER';
  const { checksum, ...tanpaChecksum } = form;
  await env.DB.prepare(
    `INSERT INTO gateway_events (order_no, sumber_terakhir, payload_json, status_sahih, diproses_pada, ralat, created_at)
     VALUES (?, 'Callback', ?, ?, ?, ?, ?)
     ON CONFLICT(order_no) DO UPDATE SET sumber_terakhir='Callback', payload_json=excluded.payload_json,
       status_sahih=excluded.status_sahih, diproses_pada=excluded.diproses_pada, ralat=excluded.ralat`
  ).bind(order, JSON.stringify(tanpaChecksum), sah ? 'Belum Disahkan' : 'Checksum Tidak Sah', nowIso(), sah ? null : 'checksum tidak sepadan', nowIso()).run();
  if (!sah) return json({ ok: false }, 400);
  return json({ ok: true });
}

export async function spikeReturn(request, env) {
  if (!enabled(env)) throw notFound();
  const q = Object.fromEntries(new URL(request.url).searchParams.entries());
  const sah = await verifyReturnUrl(q, env.BAYARCASH_API_SECRET_KEY);
  return json({ ok: true, checksum_sah: sah, order_number: q.order_number, status: q.status, nota: 'Spike sahaja. Status sebenar mesti disemak melalui API.' });
}

export async function spikeQuery(request, env) {
  if (!enabled(env)) throw notFound();
  requireSetupToken(request, env);
  const order = new URL(request.url).searchParams.get('order');
  if (!order) throw bad('order wajib.');
  const r = await getTransactionsByOrderNumber(env, order);
  const ev = await env.DB.prepare('SELECT * FROM gateway_events WHERE order_no = ?').bind(order).first();
  return json({ ok: r.status < 300, bayarcash_status: r.status, transaksi: r.body, gateway_event: ev });
}
