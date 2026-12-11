// Endpoint kecil: senarai daerah, dashboard (S-04, kosong dalam Fasa 1).
import { json } from '../lib/http.js';
import { requireAuth } from '../lib/session.js';

export async function listDaerah(request, env) {
  await requireAuth(request, env);
  const r = await env.DB.prepare('SELECT id, nama FROM daerah ORDER BY id').all();
  return json({ ok: true, items: r.results });
}

export async function dashboard(request, env) {
  const s = await requireAuth(request, env);
  const kad = [];
  if (s.role === 'admin') {
    const r = await env.DB.prepare(
      'SELECT (SELECT COUNT(*) FROM members) AS guru, (SELECT COUNT(*) FROM users WHERE member_id IS NOT NULL AND aktif = 1) AS akaun_aktif'
    ).first();
    kad.push({ kunci: 'jumlah_guru', label: 'Jumlah guru', nilai: r.guru });
    kad.push({ kunci: 'akaun_aktif', label: 'Akaun guru diaktifkan', nilai: r.akaun_aktif });
  }
  return json({ ok: true, role: s.role, kad });
}
