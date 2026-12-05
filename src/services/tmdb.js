const DEFAULT_TMDB_PROXY_BASE = 'https://posterboxd-tmdb-proxy.jaygatsby.workers.dev/api/tmdb';

function getTmdbProxyBase() {
  if (typeof window !== 'undefined') {
    const configuredBase = window.__POSTERBOXD_TMDB_PROXY_URL__;
    if (typeof configuredBase === 'string') {
      return configuredBase.trim().replace(/\/$/, '');
    }
  }
  return DEFAULT_TMDB_PROXY_BASE;
}

/**
 * URL of PosterBoxd's own Letterboxd route on the same Worker (or the local dev server), or '' if none is set.
 */
export function getLetterboxdProxyUrl(reviewUrl) {
  const base = getTmdbProxyBase();
  if (!/\/api\/tmdb$/.test(base)) return '';
  return `${base.replace(/\/api\/tmdb$/, '/api/letterboxd')}?url=${encodeURIComponent(reviewUrl)}`;
}

/** URL of PosterBoxd's Letterboxd RSS route for a username, or '' if no proxy is set. */
export function getLetterboxdRssProxyUrl(username) {
  const base = getTmdbProxyBase();
  if (!/\/api\/tmdb$/.test(base)) return '';
  return `${base.replace(/\/api\/tmdb$/, '/api/letterboxd/rss')}?user=${encodeURIComponent(username)}`;
}

// Session cache: the same request within 10 minutes (reopening a film, the same search, History)
// is answered from memory, and identical requests in flight share one fetch. The Worker also caches
// every TMDB response at the edge for 24h, so a miss here is usually a fast edge hit.
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 120;
const responseCache = new Map(); // url -> { at, data }
const inFlight = new Map();      // url -> Promise

export async function tmdbFetch(endpoint, params = {}) {
  const url = new URL(`${getTmdbProxyBase()}${endpoint}`);
  Object.entries(params).forEach(([keyName, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(keyName, value);
  });
  const key = url.toString();
  const cached = responseCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;
  if (inFlight.has(key)) return inFlight.get(key);

  const request = (async () => {
    const response = await fetch(key, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(15000) });
    if (!response.ok) throw new Error(`TMDB HTTP ${response.status}`);
    const data = await response.json();
    responseCache.delete(key);
    responseCache.set(key, { at: Date.now(), data });
    if (responseCache.size > CACHE_MAX) responseCache.delete(responseCache.keys().next().value);
    return data;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

export function detectBrowserRegion() {
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const timezoneMap = {
      'Asia/Kolkata': { code: 'IN', name: 'India' },
      'Asia/Calcutta': { code: 'IN', name: 'India' },
      'Europe/Warsaw': { code: 'PL', name: 'Poland' },
      'Europe/London': { code: 'GB', name: 'UK' },
      'Europe/Berlin': { code: 'DE', name: 'Germany' },
      'Europe/Paris': { code: 'FR', name: 'France' },
      'America/New_York': { code: 'US', name: 'USA' },
      'America/Los_Angeles': { code: 'US', name: 'USA' },
      'America/Chicago': { code: 'US', name: 'USA' },
      'America/Toronto': { code: 'CA', name: 'Canada' },
      'Australia/Sydney': { code: 'AU', name: 'Australia' },
      'Asia/Tokyo': { code: 'JP', name: 'Japan' },
      'Asia/Dubai': { code: 'AE', name: 'UAE' },
      'Asia/Singapore': { code: 'SG', name: 'Singapore' }
    };
    if (timezoneMap[timezone]) return timezoneMap[timezone];
    const languageRegion = (navigator.language || 'en-US').split('-')[1];
    if (languageRegion && languageRegion.length === 2) {
      return { code: languageRegion.toUpperCase(), name: languageRegion.toUpperCase() };
    }
  } catch (error) {
    // Fall through to the stable default region.
  }
  return { code: 'US', name: 'Your Region' };
}
