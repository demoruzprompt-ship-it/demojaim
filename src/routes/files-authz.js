// Kebenaran fail (BSD s.4 peraturan 3). Modul lain (slip, tuntutan, aduan) dibuka dalam fasa masing-masing.
import { forbidden, notFound } from '../lib/http.js';

export const filesAuthz = {
  async canUpload(env, p, { jenis, kaitan_id }) {
    if (jenis === 'gambar') {
      const m = await env.DB.prepare('SELECT id FROM members WHERE id = ?').bind(kaitan_id).first();
      if (!m) throw notFound('Rekod guru tidak dijumpai.');
      if (['admin', 'su'].includes(p.role) || p.member_id === kaitan_id) return;
      throw forbidden();
    }
    throw forbidden('Jenis fail ini belum tersedia.');
  },
  async canRead(env, p, f) {
    if (f.jenis === 'gambar') return; // gambar: semua pengguna log masuk
    throw forbidden();
  },
};
