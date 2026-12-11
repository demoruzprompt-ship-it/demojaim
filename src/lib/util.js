// Pembantu am: masa ISO, IC, IP.

/** Masa UTC ISO tanpa milisaat: YYYY-MM-DDTHH:MM:SSZ (sama format dengan default SQL). */
export function nowIso(date = new Date()) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function addMinutes(min, from = new Date()) {
  return nowIso(new Date(from.getTime() + min * 60000));
}

export function normalizeIc(v) {
  return String(v ?? '').replace(/[\s-]/g, '');
}

export function isValidIc(ic) {
  return /^[0-9]{12}$/.test(ic);
}

/** IC bertopeng: ******-**-1234 (BSD s.4 peraturan 5). */
export function maskIc(ic) {
  if (!ic) return null;
  return '******-**-' + String(ic).slice(-4);
}

export function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || '0.0.0.0';
}

export function str(v, { max = 200, min = 0, name = 'Medan' } = {}) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') v = String(v);
  v = v.trim();
  if (v.length < min) return { error: `${name} wajib diisi.` };
  if (v.length > max) return { error: `${name} terlalu panjang (maks ${max}).` };
  return { value: v };
}

export const ROLES = ['admin', 'ydp', 'su', 'bendahari', 'guru'];
