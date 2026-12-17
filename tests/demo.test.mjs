// Ujian mod DEMO. Dua mod:
//   node tests/demo.test.mjs biasa  -> terhadap pelayan BIASA (tanpa DEMO_MODE): semua ciri demo mesti tiada.
//   BASE=http://127.0.0.1:8797 node tests/demo.test.mjs  -> terhadap Worker demo (DEMO_MODE=1, DB kosong).
import { Client, assert, ok, done, BASE, png1x1, PDF_B64, sql } from './lib.mjs';

const mod = process.argv[2] || 'demo';

if (mod === 'guard') {
  // Worker DEMO_MODE=1 yang tersilap diikat pada DB SEBENAR (ada pengguna/ahli, tiada penanda demo): mesti enggan dan tidak memadam apa-apa.
  console.log('Demo: pengawal DB bukan-demo');
  const before = sql('SELECT (SELECT COUNT(*) FROM members) AS m, (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM payments) AS p')[0];
  assert.ok(before.m > 0 && before.u > 0, 'DB ujian mesti ada data');
  const c = new Client();
  let r = await c.get('/api/config'); assert.equal(r.status, 503); assert.equal(r.data.kod, 'DEMO_BUKAN_DB_DEMO'); ok('API demo enggan pada DB bukan-demo (503)');
  r = await c.post('/api/demo/masuk', { peranan: 'admin' }); assert.equal(r.status, 503); ok('log masuk demo ditolak');
  r = await c.get('/__scheduled?cron=7+19+*+*+*'); await new Promise((x) => setTimeout(x, 1500));
  const after = sql('SELECT (SELECT COUNT(*) FROM members) AS m, (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM payments) AS p')[0];
  assert.deepEqual(after, before); ok('tugas malam dan permintaan tidak memadam data sebenar');
  done('demo (pengawal)');
  process.exit(0);
}

if (mod === 'biasa') {
  console.log('Demo: sistem sebenar tidak terjejas');
  const c = new Client();
  let r = await c.get('/api/config'); assert.equal(r.data.demo, false); ok('config.demo = false');
  assert.equal(r.headers.get('x-robots-tag'), null); ok('tiada X-Robots-Tag pada sistem sebenar');
  for (const [m, p] of [['POST', '/api/demo/masuk'], ['GET', '/api/demo/emel'], ['GET', '/api/demo/info'], ['POST', '/api/demo/reset'], ['GET', '/api/demo/bank/PY-2026-000001']]) {
    r = await c.req(m, p, m === 'POST' ? { peranan: 'admin' } : undefined); assert.equal(r.status, 404, p);
  }
  ok('semua laluan /api/demo/* = 404');
  done('demo (biasa)');
  process.exit(0);
}

console.log('Demo: permulaan sendiri dan log masuk satu klik');
const anon = new Client();
let r = await anon.get('/api/config');
assert.equal(r.status, 200); assert.equal(r.data.demo, true); assert.equal(r.data.google_client_id, null); assert.equal(r.data.emel, true);
assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
ok('DB kosong dimulakan sendiri; config.demo, tiada Google, noindex');
r = await anon.get('/'); assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow'); ok('noindex pada halaman statik');
r = await anon.get('/api/public/laman'); assert.ok(r.data.pengumuman.length >= 3 && r.data.artikel.length >= 3); ok('laman awam ada pengumuman dan artikel contoh');
r = await anon.get('/api/demo/info'); assert.ok(r.data.fail >= 4 && r.data.snapshot); ok('info demo: fail contoh dan tarikh snapshot');
r = await anon.post('/api/demo/masuk', { peranan: 'root' }); assert.equal(r.status, 400); ok('peranan tidak sah ditolak');
r = await anon.post('/api/demo/masuk', { peranan: 'admin' }, { Origin: null }); assert.equal(r.status, 403); ok('demo masuk tanpa Origin ditolak');
r = await anon.post('/api/auth/login', { ic: '850314049901', kata_laluan: 'apa-apa-sahaja' }); assert.equal(r.status, 401); ok('akaun demo tiada kata laluan: log masuk IC gagal');

const S = {};
for (const k of ['admin', 'ydp', 'su', 'bendahari', 'guru', 'guru2']) {
  S[k] = new Client();
  r = await S[k].post('/api/demo/masuk', { peranan: k });
  assert.equal(r.status, 200, k); assert.ok(S[k].cookie);
}
assert.equal((await S.admin.get('/api/me')).data.user.role, 'admin');
assert.equal((await S.guru.get('/api/me')).data.user.role, 'guru');
ok('log masuk satu klik untuk 6 peranan');

console.log('Demo: sekatan');
for (const [p, b] of [['/api/account/password', { semasa: 'x', baharu: 'Abcdefgh1' }], ['/api/account/logout-all', {}], ['/api/drive/sambung', {}], ['/api/drive/putus', { sahkan: true }], ['/api/gmail/sambung', {}], ['/api/setup', {}], ['/api/auth/google', { credential: 'x' }]]) {
  r = await S.admin.post(p, b); assert.equal(r.status, 403, p); assert.equal(r.data.kod, 'DEMO_DISEKAT', p);
}
ok('tukar kata laluan, log keluar semua, Drive/Gmail, setup, Google: 403 DEMO_DISEKAT');
r = await S.admin.get('/api/drive/status'); assert.equal(r.data.sumber, 'demo'); ok('status storan = demo');
r = await S.admin.post('/api/admin/users/d0000000-0000-4000-8000-000000000003/role', { role: 'guru' }); assert.equal(r.status, 200);
r = await new Client().post('/api/demo/masuk', { peranan: 'su' }); assert.equal(r.data.user.role, 'su'); ok('peranan akaun demo dipulihkan semasa log masuk');

console.log('Demo: bank simulasi');
const yuran = (await S.guru.get('/api/dues/saya')).data;
const belum = JSON.stringify(yuran).match(/"id":"([0-9a-f-]{36})"[^{}]*"status":"Belum Bayar"/g) || [];
const dueIds = belum.map((x) => x.match(/"id":"([0-9a-f-]{36})"/)[1]);
assert.ok(dueIds.length >= 2, 'guru demo ada bulan Belum Bayar');
r = await S.guru.post('/api/payments/online', { skop: 'Bulanan', due_ids: [dueIds[0]], payer_email: 'guru@contoh.test', payer_telefon: '0123456789' });
assert.equal(r.status, 201); assert.match(r.data.url, /\/#\/demo-bank\/PY-\d{4}-\d{6}$/); const order = r.data.rujukan;
ok('bayaran online dibawa ke bank simulasi (bukan Bayarcash)');
r = await S.guru2.get('/api/demo/bank/' + order); assert.equal(r.status, 404); ok('guru lain tidak nampak pesanan');
r = await S.guru2.post('/api/demo/bank/' + order, { keputusan: 'berjaya' }); assert.equal(r.status, 404); ok('guru lain tidak boleh bayar pesanan orang');
r = await S.guru.get('/api/demo/bank/' + order); assert.equal(r.data.status, 'Menunggu Bayaran'); assert.equal(r.data.jumlah_sen, 500);
r = await S.guru.post('/api/demo/bank/' + order, { keputusan: 'entah' }); assert.equal(r.status, 400);
r = await S.guru.post('/api/demo/bank/' + order, { keputusan: 'berjaya', bank: 'Maybank2u<script>' }); assert.equal(r.status, 200); assert.equal(r.data.status, 'Diluluskan');
ok('Berjaya: bayaran Diluluskan melalui processOrder sebenar');
const pid = r.data.id;
r = await S.guru.get(`/api/payments/${pid}/resit`); assert.equal(r.status, 200); ok('resit dijana');
r = await S.guru.post('/api/demo/bank/' + order, { keputusan: 'gagal' }); assert.equal(r.data.status, 'Diluluskan'); ok('pesanan selesai tidak berubah lagi');
r = await S.guru.post('/api/payments/online', { skop: 'Bulanan', due_ids: [dueIds[1]], payer_email: 'guru@contoh.test', payer_telefon: '0123456789' });
r = await S.guru.post('/api/demo/bank/' + r.data.rujukan, { keputusan: 'gagal' }); assert.equal(r.data.status, 'Gagal'); ok('Simulasi gagal: status Gagal, bulan dilepaskan');

console.log('Demo: storan fail dan peti emel');
r = await S.guru.post('/api/payments/manual', { skop: 'Bulanan', due_ids: [dueIds[1]], tarikh_bayar: '2026-12-01', slip: { nama_asal: 's.png', data_base64: png1x1() } });
assert.equal(r.status, 201, JSON.stringify(r.data)); const mp = r.data.id;
r = await S.bendahari.get('/api/payments/' + mp); const slip = r.data.payment.slip_file_id || (r.data.fail && r.data.fail[0] && r.data.fail[0].id) || r.data.payment.files?.[0]?.id;
const fid = slip || JSON.stringify(r.data).match(/"(?:slip_file_id|file_id|id)":"([0-9a-f-]{36})"[^}]*"mime"/)?.[1];
if (fid) { r = await S.bendahari.get('/api/files/' + fid); assert.equal(r.status, 200); ok('slip disimpan dan dibaca dari storan demo'); }
const big = Buffer.alloc(1500 * 1024); Buffer.from('%PDF-1.4\n').copy(big);
r = await S.guru.post('/api/complaints', { tajuk: 'Aduan fail besar', butiran: 'Lampiran melebihi had demo.', lampiran: { nama_asal: 'b.pdf', data_base64: big.toString('base64') } });
assert.equal(r.status, 413); ok('fail > had demo ditolak (413)');
r = await S.guru.post('/api/complaints', { tajuk: 'Aduan dengan lampiran', butiran: 'Lampiran PDF kecil untuk demo.', lampiran: { nama_asal: 'a.pdf', data_base64: PDF_B64 } });
assert.equal(r.status, 201); ok('lampiran kecil diterima');
r = await S.admin.post('/api/admin/emel-uji', { kepada: 'ujian@contoh.test' }); assert.equal(r.status, 200);
r = await anon.post('/api/auth/lupa', { emel: 'guru@contoh.test', ic: '881203049905' });
r = await anon.get('/api/demo/emel'); assert.ok(r.data.emel.length >= 1); assert.ok(r.data.emel.some((e) => e.kepada === 'ujian@contoh.test'));
ok('emel masuk peti keluar demo (tiada penghantaran sebenar)');

console.log('Demo: set semula');
r = await anon.post('/api/demo/reset', {}); assert.equal(r.status, 401); ok('set semula perlu log masuk');
r = await S.guru.post('/api/demo/reset', {}); assert.equal(r.status, 429); ok('set semula dihadkan (baru dimulakan)');
r = await anon.get('/__scheduled?cron=17+19+*+*+*'); assert.equal(r.status, 200);
for (let i = 0; i < 20; i++) { r = await S.guru.get('/api/me'); if (r.status === 401) break; await new Promise((x) => setTimeout(x, 500)); }
assert.equal(r.status, 401); ok('tugas malam: data diset semula, sesi lama tamat');
const g = new Client(); await g.post('/api/demo/masuk', { peranan: 'guru' });
r = await g.get('/api/complaints'); assert.ok(!JSON.stringify(r.data).includes('Aduan dengan lampiran')); ok('data pelawat dibuang selepas set semula');
r = await anon.get('/api/demo/emel'); assert.equal(r.data.emel.length, 0); ok('peti keluar dikosongkan');
done('demo');
