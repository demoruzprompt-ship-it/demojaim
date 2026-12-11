// e-Takmir Melaka: Worker utama (API + static assets).
import { json, errorResponse, notFound, forbidden, HttpError } from './lib/http.js';
import { withSecurityHeaders } from './lib/security.js';
import { safeEqual } from './lib/crypto.js';
import { clientIp } from './lib/util.js';
import { health } from './routes/health.js';
import { uploadFile, downloadFile } from './routes/files.js';
import { spikeCreate, spikeCallback, spikeReturn, spikeQuery } from './routes/spike-bayarcash.js';

// Laluan yang menerima POST dari luar (bukan pelayar pengguna): dikecualikan dari semakan Origin.
const EXTERNAL_POST = new Set(['/api/spike/bayarcash/callback', '/api/gateway/callback']);

// FASA 0 SAHAJA: /api/files dikawal dengan X-Setup-Token. Diganti dengan sesi + role dalam Fasa 1.
function fasa0Principal(request, env) {
  const t = request.headers.get('X-Setup-Token') || '';
  if (!env.SETUP_TOKEN || !safeEqual(t, env.SETUP_TOKEN)) throw forbidden();
  return { user_id: null, role: 'sistem', ip: clientIp(request) };
}
const fasa0Authz = { canUpload: async () => {}, canRead: async () => {} };

const routes = [
  ['GET', /^\/api\/health$/, (req, env) => health(req, env)],
  ['POST', /^\/api\/files$/, (req, env) => uploadFile(req, env, fasa0Principal(req, env), fasa0Authz)],
  ['GET', /^\/api\/files\/([0-9a-f-]{36})$/, (req, env, m) => downloadFile(req, env, fasa0Principal(req, env), fasa0Authz, m[1])],
  ['POST', /^\/api\/spike\/bayarcash\/create$/, spikeCreate],
  ['POST', /^\/api\/spike\/bayarcash\/callback$/, spikeCallback],
  ['GET', /^\/api\/spike\/bayarcash\/return$/, spikeReturn],
  ['GET', /^\/api\/spike\/bayarcash\/query$/, spikeQuery],
];

function checkOrigin(request, url) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  if (EXTERNAL_POST.has(url.pathname)) return;
  const origin = request.headers.get('Origin');
  if (!origin || origin !== url.origin) throw new HttpError(403, 'ORIGIN_DITOLAK', 'Permintaan ditolak.');
}

async function handleApi(request, env, url) {
  checkOrigin(request, url);
  let methodMismatch = false;
  for (const [method, re, handler] of routes) {
    const m = url.pathname.match(re);
    if (!m) continue;
    if (method !== request.method) { methodMismatch = true; continue; }
    return handler(request, env, m);
  }
  if (methodMismatch) throw new HttpError(405, 'KAEDAH', 'Kaedah tidak dibenarkan.');
  throw notFound('Laluan API tidak wujud.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      let res;
      try {
        res = await handleApi(request, env, url);
      } catch (e) {
        res = errorResponse(e);
      }
      return withSecurityHeaders(res, { api: true });
    }
    // Fail statik (PWA).
    const res = await env.ASSETS.fetch(request);
    return withSecurityHeaders(res);
  },
};
