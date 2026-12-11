// Kebenaran fail (BSD s.4 peraturan 3). Modul lain (slip, tuntutan, aduan) dibuka dalam fasa masing-masing.
import { forbidden, notFound } from '../lib/http.js';
import { driveDelete } from '../lib/drive.js';
import { nowIso } from '../lib/util.js';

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
  /** Selepas gambar dimuat naik: pautkan ke members dan arkib fail lama (best effort). */
  async afterUpload(env, p, { id, jenis, kaitan_id }) {
    if (jenis !== 'gambar') return;
    const old = await env.DB.prepare(
      'SELECT f.id, f.drive_file_id FROM members m JOIN files f ON f.id = m.gambar_file_id WHERE m.id = ?'
    ).bind(kaitan_id).first();
    await env.DB.prepare('UPDATE members SET gambar_file_id = ?, updated_at = ? WHERE id = ?').bind(id, nowIso(), kaitan_id).run();
    if (old) {
      try {
        await driveDelete(env, old.drive_file_id);
        await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(old.id).run();
      } catch (e) {
        console.error('Gagal arkib gambar lama', e);
      }
    }
  },
  async canRead(env, p, f) {
    if (f.jenis === 'gambar') return; // gambar: semua pengguna log masuk
    throw forbidden();
  },
};
