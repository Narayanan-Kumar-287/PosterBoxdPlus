const ALLOWED_ORIGINS = new Set([
  'https://posterboxd.com',
  'https://www.posterboxd.com',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:8080'
]);

import { LETTERBOXD_PREFIX, LETTERBOXD_RSS_PREFIX, LETTERBOXD_CACHE_TTL_SECONDS, fetchLetterboxdReviewPage, fetchLetterboxdRss, normaliseLetterboxdUrl, normaliseLetterboxdUsername } from './letterboxd.js';

const TMDB_PREFIX = '/api/tmdb';
const CACHE_TTL_SECONDS = 86400;

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    // EXTRA_ALLOWED_ORIGINS (comma-separated) lets another deployment, such as the
    // social Worker in social/, reuse these routes for its own origin.
    const extraOrigins = String(env.EXTRA_ALLOWED_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean);
    const isAllowedOrigin = ALLOWED_ORIGINS.has(origin) || extraOrigins.includes(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(isAllowedOrigin ? origin : 'https://posterboxd.com')
      });
    }

    if (request.method !== 'GET' || !isAllowedOrigin) {
      return jsonResponse({ error: 'Forbidden origin or method' }, 403, isAllowedOrigin ? origin : '');
    }

    const incomingUrl = new URL(request.url);
    if (incomingUrl.pathname === LETTERBOXD_PREFIX) {
      return handleLetterboxd(incomingUrl, origin, ctx);
    }
    if (incomingUrl.pathname === LETTERBOXD_RSS_PREFIX) {
      return handleLetterboxdRss(incomingUrl, origin, ctx);
    }
    if (incomingUrl.pathname !== TMDB_PREFIX && !incomingUrl.pathname.startsWith(`${TMDB_PREFIX}/`)) {
      return jsonResponse({ error: 'Unknown proxy path' }, 404, origin);
    }

    // TMDB v3 takes either credential (developer.themoviedb.org/docs/authentication-application):
    // the API Read Access Token as a Bearer header (TMDB's default), or the API Key as ?api_key=.
    const tmdbReadToken = String(env.TMDB_READ_TOKEN || '').trim().replace(/^Bearer\s+/i, '');
    const tmdbApiKey = String(env.TMDB_API_KEY || '').trim();
    if (!tmdbReadToken && !tmdbApiKey) {
      return jsonResponse({ error: 'TMDB proxy is not configured' }, 503, origin);
    }

    const tmdbPath = incomingUrl.pathname.slice(TMDB_PREFIX.length) || '/configuration';
    const tmdbUrl = new URL(`https://api.themoviedb.org/3${tmdbPath}`);
    incomingUrl.searchParams.forEach((value, key) => {
      if (key !== 'api_key') tmdbUrl.searchParams.append(key, value);
    });

    const cacheKey = new Request(tmdbUrl.toString(), { method: 'GET' });
    const cache = caches.default;
    let response = await cache.match(cacheKey);

    if (!response) {
      // The cache key above never holds the credential; only the outgoing request does.
      const upstreamUrl = new URL(tmdbUrl);
      const headers = { Accept: 'application/json' };
      if (tmdbReadToken) headers.Authorization = `Bearer ${tmdbReadToken}`;
      else upstreamUrl.searchParams.set('api_key', tmdbApiKey);
      const tmdbResponse = await fetch(upstreamUrl, { headers });

      response = new Response(tmdbResponse.body, tmdbResponse);
      if (tmdbResponse.ok) {
        response.headers.set(
          'Cache-Control',
          `public, s-maxage=${CACHE_TTL_SECONDS}, stale-while-revalidate=3600`
        );
        ctx.waitUntil(cache.put(cacheKey, response.clone()));
      }
    }

    const headers = new Headers(response.headers);
    Object.entries(corsHeaders(origin)).forEach(([name, value]) => headers.set(name, value));

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
};

async function handleLetterboxd(incomingUrl, origin, ctx) {
  const target = normaliseLetterboxdUrl(incomingUrl.searchParams.get('url'));
  if (!target) return jsonResponse({ error: 'Only Letterboxd review pages and boxd.it links are allowed' }, 400, origin);

  const cache = caches.default;
  const cacheKey = new Request(`https://posterboxd-cache.invalid${LETTERBOXD_PREFIX}?url=${encodeURIComponent(target)}`, { method: 'GET' });
  let response = await cache.match(cacheKey);

  if (!response) {
    const result = await fetchLetterboxdReviewPage(target);
    if (result.status !== 200) return jsonResponse({ error: result.error }, result.status, origin);
    response = new Response(result.html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Final-Url': result.finalUrl,
        'Cache-Control': `public, s-maxage=${LETTERBOXD_CACHE_TTL_SECONDS}`
      }
    });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }

  const headers = new Headers(response.headers);
  Object.entries(corsHeaders(origin)).forEach(([name, value]) => headers.set(name, value));
  headers.set('Access-Control-Expose-Headers', 'X-Final-Url');
  return new Response(response.body, { status: response.status, headers });
}

async function handleLetterboxdRss(incomingUrl, origin, ctx) {
  const user = normaliseLetterboxdUsername(incomingUrl.searchParams.get('user'));
  if (!user) return jsonResponse({ error: 'Not a valid Letterboxd username' }, 400, origin);

  const cache = caches.default;
  const cacheKey = new Request(`https://posterboxd-cache.invalid${LETTERBOXD_RSS_PREFIX}?user=${user.toLowerCase()}`, { method: 'GET' });
  let response = await cache.match(cacheKey);

  if (!response) {
    const result = await fetchLetterboxdRss(user);
    if (result.status !== 200) return jsonResponse({ error: result.error }, result.status, origin);
    response = new Response(result.xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': `public, s-maxage=${LETTERBOXD_CACHE_TTL_SECONDS}`
      }
    });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }

  const headers = new Headers(response.headers);
  Object.entries(corsHeaders(origin)).forEach(([name, value]) => headers.set(name, value));
  return new Response(response.body, { status: response.status, headers });
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    Vary: 'Origin'
  };
}

function jsonResponse(body, status, origin = '') {
  const headers = new Headers({
    'Content-Type': 'application/json'
  });
  if (origin) {
    Object.entries(corsHeaders(origin)).forEach(([name, value]) => headers.set(name, value));
  }

  return new Response(JSON.stringify(body), {
    status,
    headers
  });
}
