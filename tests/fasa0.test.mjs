// Ujian Fasa 0: health, header, fail (upload/download melalui Drive Gateway), static PWA.
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';

const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const TOKEN = process.env.SETUP_TOKEN || 'dev-setup-token-0123456789abcdef';
const H = { 'Content-Type': 'application/json', Origin: BASE, 'X-Setup-Token': TOKEN };
let pass = 0;
const ok = (name) => { pass++; console.log('  ✓', name); };

// PNG 1x1 sah
function png1x1() {
  const crc = (buf) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const b of buf) x = t[(x ^ b) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.from([0,0,0,1, 0,0,0,1, 8, 2, 0, 0, 0]);
  return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.from([0, 0x1b, 0x5e, 0x43]))), chunk('IEND', Buffer.alloc(0))]);
}
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
const exeAsJpg = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200, 1)]);

async function up(jenis, buf, nama, headers = H) {
  const r = await fetch(`${BASE}/api/files`, { method: 'POST', headers, body: JSON.stringify({ jenis, kaitan_id: 'ujian-fasa0', nama_asal: nama, data_base64: buf.toString('base64') }) });
  return { status: r.status, body: await r.json() };
}

console.log('Fasa 0');
{
  const r = await fetch(`${BASE}/api/health`); const b = await r.json();
  assert.equal(r.status, 200); assert.equal(b.status, 'OK'); assert.equal(b.jadual, 22); ok('/api/health OK, 22 jadual');
  for (const h of ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'x-frame-options'])
    assert.ok(r.headers.get(h), h);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/); ok('header keselamatan pada API');
}
{
  const r = await fetch(`${BASE}/`); const t = await r.text();
  assert.equal(r.status, 200); assert.match(t, /Hello, e-Takmir Melaka/);
  assert.match(r.headers.get('content-security-policy') || '', /default-src 'self'/); ok('halaman Hello + header pada fail statik');
  for (const p of ['/manifest.webmanifest', '/sw.js', '/icons/icon-192.png', '/icons/icon-512.png', '/offline.html']) {
    const x = await fetch(BASE + p); assert.equal(x.status, 200, p);
  }
  ok('manifest, service worker, ikon, offline.html dihidang');
}
let pngId, pdfId;
{
  const png = png1x1();
  const r = await up('gambar', png, '../../etc/passwd<x>.png');
  assert.equal(r.status, 201, JSON.stringify(r.body)); pngId = r.body.file.id;
  assert.equal(r.body.file.mime, 'image/png'); assert.ok(!JSON.stringify(r.body).includes('drv'), 'tiada ID Drive dalam respons');
  assert.equal(r.body.file.nama_asal, 'passwdx.png'); ok('upload PNG: 201, nama disanitasi, ID Drive tidak didedahkan');
  const d = await fetch(`${BASE}/api/files/${pngId}`, { headers: { 'X-Setup-Token': TOKEN } });
  const buf = Buffer.from(await d.arrayBuffer());
  assert.equal(d.status, 200); assert.equal(d.headers.get('content-type'), 'image/png'); assert.ok(buf.equals(png)); ok('download PNG: bait sama dengan asal');

  const r2 = await up('slip', pdf, 'slip.pdf');
  assert.equal(r2.status, 201); pdfId = r2.body.file.id;
  const d2 = await fetch(`${BASE}/api/files/${pdfId}`, { headers: { 'X-Setup-Token': TOKEN } });
  assert.ok(Buffer.from(await d2.arrayBuffer()).equals(pdf)); assert.equal(d2.headers.get('content-type'), 'application/pdf'); ok('upload + download PDF');
  const stats = await (await fetch('http://127.0.0.1:8790/_stats')).json();
  assert.ok(stats.names.every((n) => /^(gambar|slip)_[0-9a-f-]{36}\.(png|pdf)$/.test(n))); ok('nama fail dalam Drive: <jenis>_<id>.<ext> (tiada nama sebenar)');
}
{
  let r = await up('gambar', exeAsJpg, 'virus.jpg'); assert.equal(r.status, 415); ok('fail .exe dinamakan .jpg ditolak (magic bytes)');
  r = await up('gambar', pdf, 'bukan-gambar.pdf'); assert.equal(r.status, 415); ok('PDF sebagai gambar ditolak');
  const big = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(2.5 * 1024 * 1024)]);
  r = await up('slip', big, 'besar.pdf'); assert.ok([413].includes(r.status), String(r.status)); ok('fail > 2MB ditolak (413)');
  const ten = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(10 * 1024 * 1024)]);
  r = await up('slip', ten, '10mb.pdf'); assert.equal(r.status, 413); ok('fail 10MB ditolak (413)');
  r = await up('gambar', png1x1(), 'x.png', { ...H, 'X-Setup-Token': 'salah' }); assert.equal(r.status, 403); ok('tanpa token sah: 403');
  r = await up('gambar', png1x1(), 'x.png', { ...H, Origin: 'https://jahat.example' }); assert.equal(r.status, 403); ok('Origin asing: 403');
  const nr = await fetch(`${BASE}/api/files`, { method: 'POST', headers: { Origin: BASE, 'X-Setup-Token': TOKEN, 'Content-Type': 'text/plain' }, body: '{}' });
  assert.equal(nr.status, 415); ok('Content-Type bukan JSON: 415');
  const nf = await fetch(`${BASE}/api/files/00000000-0000-0000-0000-000000000000`, { headers: { 'X-Setup-Token': TOKEN } });
  assert.equal(nf.status, 404); ok('fail tidak wujud: 404');
}
{
  const r = await fetch(`${BASE}/api/spike/bayarcash/create`, { method: 'POST', headers: H, body: '{}' });
  assert.equal(r.status, 404); ok('laluan spike Bayarcash tertutup bila SPIKE_BAYARCASH tidak diaktifkan');
}
console.log(`\nLULUS ${pass} ujian Fasa 0`);
