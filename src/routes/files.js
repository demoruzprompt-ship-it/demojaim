// /api/files: muat naik dan muat turun melalui Drive Gateway. Pautan Drive tidak pernah didedahkan.
import { json, readJson, bad, notFound, HttpError } from '../lib/http.js';
import { fromB64 } from '../lib/crypto.js';
import { nowIso } from '../lib/util.js';
import { FILE_RULES, JENIS_KAITAN, sniffMime, EXT, sanitizeFilename } from '../lib/filecheck.js';
import { driveUpload, driveDownload } from '../lib/drive.js';
import { auditStmt } from '../lib/audit.js';

// Kebenaran disuntik oleh pemanggil (authz.canUpload / authz.canRead) supaya modul ini
// tidak tahu tentang sesi; lihat index.js.
export async function uploadFile(request, env, principal, authz) {
  const body = await readJson(request, 3 * 1024 * 1024);
  const jenis = String(body.jenis || '');
  const rule = FILE_RULES[jenis];
  if (!rule) throw bad('Jenis fail tidak sah.');
  const kaitan_jenis = JENIS_KAITAN[jenis];
  const kaitan_id = String(body.kaitan_id || '').slice(0, 64);
  if (!kaitan_id) throw bad('kaitan_id wajib.');

  await authz.canUpload(env, principal, { jenis, kaitan_jenis, kaitan_id });

  let bytes;
  try {
    bytes = fromB64(String(body.data_base64 || ''));
  } catch {
    throw bad('Data fail tidak sah.');
  }
  if (bytes.length === 0) throw bad('Fail kosong.');
  if (bytes.length > rule.max) throw new HttpError(413, 'FAIL_TERLALU_BESAR', `Fail terlalu besar (maks ${Math.round(rule.max / 1024)} KB).`);
  const mime = sniffMime(bytes);
  if (!mime || !rule.mimes.includes(mime)) throw new HttpError(415, 'JENIS_FAIL', 'Jenis fail tidak dibenarkan. Hanya JPEG, PNG atau PDF.');

  const id = crypto.randomUUID();
  const nama_asal = sanitizeFilename(body.nama_asal);
  const driveName = `${jenis}_${id}.${EXT[mime]}`; // tiada nama sebenar atau IC dalam nama fail
  const drive_file_id = await driveUpload(env, { jenis, filename: driveName, mime, dataB64: String(body.data_base64) });

  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO files (id, drive_file_id, jenis, kaitan_jenis, kaitan_id, nama_asal, mime, saiz, uploaded_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
    ).bind(id, drive_file_id, jenis, kaitan_jenis, kaitan_id, nama_asal, mime, bytes.length, principal.user_id, nowIso()),
    auditStmt(env, { user_id: principal.user_id, tindakan: 'MUAT_NAIK_FAIL', entiti: 'files', entiti_id: id, ringkasan: `${jenis} ${kaitan_jenis}:${kaitan_id} ${bytes.length}B`, ip: principal.ip }),
  ]);
  if (authz.afterUpload) await authz.afterUpload(env, principal, { id, jenis, kaitan_jenis, kaitan_id });
  return json({ ok: true, file: { id, jenis, mime, saiz: bytes.length, nama_asal } }, 201);
}

export async function downloadFile(request, env, principal, authz, id) {
  const f = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first();
  if (!f) throw notFound('Fail tidak dijumpai.');
  await authz.canRead(env, principal, f);
  const { dataB64 } = await driveDownload(env, f.drive_file_id);
  const bytes = fromB64(dataB64);
  // Semak semula jenis kandungan sebenar sebelum dihidang.
  const mime = sniffMime(bytes) || 'application/octet-stream';
  return new Response(bytes, {
    headers: {
      'Content-Type': mime,
      'Content-Length': String(bytes.length),
      'Content-Disposition': `inline; filename="${f.jenis}.${EXT[mime] || 'bin'}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
