// Spike Fasa 0: callback Bayarcash dengan checksum sah diterima & direkod; palsu ditolak & direkod.
import assert from 'node:assert/strict';
import { hmacSha256Hex } from '../src/lib/crypto.js';
const BASE = 'http://127.0.0.1:8788';
const secret = 'rahsia-ujian-123';
const cb = { record_type: 'transaction', transaction_id: 'trx_1', exchange_reference_number: '1-1', exchange_transaction_id: 'X1', order_number: 'SPK-UJIAN-1', currency: 'MYR', amount: '1.00', payer_name: 'UJIAN', payer_email: 'a@b.com', payer_bank_name: 'Test Bank', status: '3', status_description: 'Approved', datetime: '2026-12-11 10:00:00' };
const sig = await hmacSha256Hex(secret, Object.keys(cb).sort().map((k) => cb[k]).join('|'));
const post = (data) => fetch(`${BASE}/api/spike/bayarcash/callback`, { method: 'POST', body: new URLSearchParams(data) });
let r = await post({ ...cb, checksum: sig }); assert.equal(r.status, 200); console.log('  ✓ callback checksum sah: 200');
r = await post({ ...cb, order_number: 'SPK-UJIAN-2', checksum: sig }); assert.equal(r.status, 400); console.log('  ✓ callback diubah (order lain, checksum lama): 400');
r = await post({ ...cb, order_number: 'SPK-UJIAN-3', checksum: 'abc' }); assert.equal(r.status, 400); console.log('  ✓ checksum palsu: 400');
const q = await fetch(`${BASE}/api/spike/bayarcash/create`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE }, body: '{}' });
assert.equal(q.status, 403); console.log('  ✓ cipta intent tanpa X-Setup-Token: 403');
