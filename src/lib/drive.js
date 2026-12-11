// Klien Apps Script Drive Gateway (BSD s.5, TRD s.6).
// Apps Script web app memulangkan 302 ke googleusercontent.com; fetch ikut redirect (POST -> GET).
import { HttpError } from './http.js';

async function call(env, payload) {
  if (!env.GATEWAY_URL || !env.GATEWAY_SECRET) {
    throw new HttpError(503, 'GATEWAY_TIADA', 'Storan fail belum dikonfigurasi.');
  }
  let res;
  try {
    res = await fetch(env.GATEWAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, secret: env.GATEWAY_SECRET }),
      redirect: 'follow',
    });
  } catch (e) {
    console.error('Drive Gateway tidak dapat dihubungi', e);
    throw new HttpError(502, 'GATEWAY_GAGAL', 'Storan fail tidak dapat dihubungi. Cuba lagi.');
  }
  let data;
  try {
    data = await res.json();
  } catch {
    throw new HttpError(502, 'GATEWAY_GAGAL', 'Respons storan fail tidak sah.');
  }
  if (!res.ok || !data || data.ok !== true) {
    console.error('Drive Gateway ralat', res.status, data && data.ralat);
    throw new HttpError(502, 'GATEWAY_GAGAL', 'Storan fail menolak permintaan.');
  }
  return data;
}

export async function driveUpload(env, { jenis, filename, mime, dataB64 }) {
  const r = await call(env, { action: 'upload', jenis, filename, mime, data: dataB64 });
  if (!r.drive_file_id) throw new HttpError(502, 'GATEWAY_GAGAL', 'Storan fail tidak memulangkan ID.');
  return r.drive_file_id;
}

export async function driveDownload(env, driveFileId) {
  const r = await call(env, { action: 'download', drive_file_id: driveFileId });
  return { mime: r.mime, dataB64: r.data };
}

export async function driveDelete(env, driveFileId) {
  await call(env, { action: 'delete', drive_file_id: driveFileId });
}

export async function drivePing(env) {
  return call(env, { action: 'ping' });
}
