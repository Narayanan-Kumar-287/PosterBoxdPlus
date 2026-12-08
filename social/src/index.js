// PosterBoxd Social Worker: one origin for the static app, the social API,
// poster images (R2) and the TMDB / Letterboxd proxy routes from worker/.
import proxyWorker from '../../worker/index.js';
import { handleSocialApi } from './api.js';
import { HttpError, errorResponse, json } from './http.js';

const PROXY_PATH_RE = /^\/api\/(tmdb|letterboxd)(\/|$)/;
const MEDIA_KEY_RE = /^posters\/[0-9a-zA-Z]{1,32}\/[0-9a-zA-Z]{1,32}\.(png|jpg|webp)$/;

// Tells the page it is served by the social Worker and where its proxy lives.
const CONFIG_SCRIPT = `<script>window.__POSTERBOXD_TMDB_PROXY_URL__=location.origin+'/api/tmdb';window.__POSTERBOXD_SOCIAL__=true;</script>`;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN'
};

function withHeaders(response, headers) {
  const out = new Response(response.body, response);
  Object.entries(headers).forEach(([name, value]) => out.headers.set(name, value));
  return out;
}

/**
 * Cookie-authenticated writes must come from this site. Browsers always send Origin on
 * POST/PATCH/DELETE fetches, so a missing or foreign Origin is refused (CSRF protection).
 */
function assertSameOrigin(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return;
  const origin = request.headers.get('Origin');
  if (origin !== new URL(request.url).origin) throw new HttpError(403, 'Cross-site request refused');
}

async function serveMedia(request, env, key) {
  if (!MEDIA_KEY_RE.test(key)) return new Response('Not found', { status: 404 });
  const object = await env.MEDIA.get(key);
  if (!object) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  return new Response(object.body, { headers });
}

function proxy(request, env, ctx) {
  // The proxy only accepts listed origins; let this deployment's own origin through.
  const ownOrigin = new URL(request.url).origin;
  const headers = new Headers(request.headers);
  if (!headers.get('Origin')) headers.set('Origin', ownOrigin);
  return proxyWorker.fetch(new Request(request, { headers }), { ...env, EXTRA_ALLOWED_ORIGINS: ownOrigin }, ctx);
}

async function serveAsset(request, env) {
  const response = await env.ASSETS.fetch(request);
  if (!(response.headers.get('Content-Type') || '').includes('text/html')) return response;
  const rewritten = new HTMLRewriter()
    .on('head', { element(element) { element.prepend(CONFIG_SCRIPT, { html: true }); } })
    .transform(response);
  return withHeaders(rewritten, { ...SECURITY_HEADERS, 'Cache-Control': 'no-cache' });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/media/')) return await serveMedia(request, env, decodeURIComponent(url.pathname.slice(7)));
      if (PROXY_PATH_RE.test(url.pathname)) return await proxy(request, env, ctx);
      if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
        assertSameOrigin(request);
        return withHeaders(await handleSocialApi(request, env), SECURITY_HEADERS);
      }
      return await serveAsset(request, env);
    } catch (error) {
      if (url.pathname.startsWith('/api/')) return errorResponse(error);
      console.error(error);
      return json({ error: 'Something went wrong' }, 500);
    }
  }
};
