// Mock Drive Gateway untuk ujian local. Meniru protokol gateway/Code.gs,
// termasuk 302 redirect seperti Apps Script sebenar (POST /exec -> GET googleusercontent).
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.MOCK_PORT || 8790);
const SECRET = process.env.GATEWAY_SECRET || 'dev-gateway-secret-abcdefghijklmnop';
const store = new Map();
const pending = new Map();

function handle(b) {
  if (b.secret !== SECRET) return { ok: false, ralat: 'unauthorized' };
  if (b.action === 'ping') return { ok: true, folders: ['gambar', 'slip', 'tuntutan', 'aduan', '_arkib'] };
  if (b.action === 'upload') {
    const id = 'drv' + randomUUID().replace(/-/g, '');
    store.set(id, { mime: b.mime, data: b.data, jenis: b.jenis, filename: b.filename });
    return { ok: true, drive_file_id: id };
  }
  if (b.action === 'download') {
    const f = store.get(b.drive_file_id);
    return f ? { ok: true, mime: f.mime, data: f.data } : { ok: false, ralat: 'tiada' };
  }
  if (b.action === 'delete') return store.delete(b.drive_file_id) ? { ok: true } : { ok: false, ralat: 'tiada' };
  return { ok: false, ralat: 'tindakan tidak sah' };
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/macros/')) {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let result;
      try { result = handle(JSON.parse(body)); } catch (e) { result = { ok: false, ralat: String(e) }; }
      const key = randomUUID();
      pending.set(key, result);
      res.writeHead(302, { Location: `http://127.0.0.1:${PORT}/echo?k=${key}` });
      res.end();
    });
    return;
  }
  if (req.method === 'GET' && req.url.startsWith('/echo')) {
    const k = new URL(req.url, 'http://x').searchParams.get('k');
    const r = pending.get(k);
    pending.delete(k);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(r || { ok: false, ralat: 'tamat' }));
    return;
  }
  if (req.url === '/_stats') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ files: [...store.keys()], names: [...store.values()].map((f) => f.filename) }));
    return;
  }
  res.writeHead(405); res.end();
}).listen(PORT, '127.0.0.1', () => console.log('mock gateway on', PORT));
