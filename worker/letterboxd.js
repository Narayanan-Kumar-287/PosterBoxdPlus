// Letterboxd review fetching for the PosterBoxd proxy.
// Shared by the Cloudflare Worker (worker/index.js) and the local dev server (scripts/dev-server.mjs).
// Only Letterboxd review pages and boxd.it short links are fetched, so the route cannot be used as an open proxy.

export const LETTERBOXD_PREFIX = '/api/letterboxd';
// Short, so a rating changed on Letterboxd shows up within minutes.
export const LETTERBOXD_CACHE_TTL_SECONDS = 600;
const MAX_HTML_BYTES = 2_000_000;

const REVIEW_PATH = /^\/[A-Za-z0-9_]+\/film\/[a-z0-9-]+(?:\/\d+)?\/?$/;
const SHORT_PATH = /^\/[A-Za-z0-9]+\/?$/;

/**
 * Returns a normalised https URL when `raw` is a Letterboxd review page or a boxd.it short link, else null.
 */
export function normaliseLetterboxdUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || '').trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  if ((host === 'letterboxd.com' || host === 'www.letterboxd.com') && REVIEW_PATH.test(url.pathname)) {
    const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
    return `https://letterboxd.com${path}`;
  }
  if (host === 'boxd.it' && SHORT_PATH.test(url.pathname)) {
    return `https://boxd.it${url.pathname.replace(/\/$/, '')}`;
  }
  return null;
}

/** True when the HTML is a real Letterboxd page rather than a Cloudflare challenge or error page. */
export function looksLikeLetterboxdReview(html) {
  return typeof html === 'string'
    && /<html/i.test(html)
    && /property="og:title"|name="twitter:data1"/i.test(html)
    && /letterboxd/i.test(html);
}

/**
 * Fetches a review page. Resolves to { status, html, finalUrl, error }.
 * `fetchImpl` is the platform fetch (Worker or Node).
 */
export async function fetchLetterboxdReviewPage(rawUrl, fetchImpl = fetch) {
  const target = normaliseLetterboxdUrl(rawUrl);
  if (!target) return { status: 400, error: 'Only Letterboxd review pages and boxd.it links are allowed' };

  let response;
  try {
    response = await fetchImpl(target, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; PosterBoxd/1.6; +https://posterboxd.com)',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en'
      }
    });
  } catch (error) {
    return { status: 502, error: `Letterboxd fetch failed: ${error?.message || error}` };
  }

  // A boxd.it link must land on a letterboxd.com review page.
  const finalUrl = normaliseLetterboxdUrl(response.url || target) || target;
  if (!finalUrl.startsWith('https://letterboxd.com/')) {
    return { status: 400, error: 'That link does not lead to a Letterboxd review' };
  }
  if (!response.ok) return { status: response.status === 404 ? 404 : 502, error: `Letterboxd returned HTTP ${response.status}` };

  const html = await response.text();
  if (html.length > MAX_HTML_BYTES) return { status: 502, error: 'Letterboxd page too large' };
  if (!looksLikeLetterboxdReview(html)) return { status: 502, error: 'Letterboxd returned a challenge or error page' };
  return { status: 200, html, finalUrl };
}

// ---------- Profile RSS feed (recent diary entries and reviews) ----------

export const LETTERBOXD_RSS_PREFIX = '/api/letterboxd/rss';
const USERNAME = /^[A-Za-z0-9_]{1,40}$/;

/** Returns the username without "@" when valid, else null. */
export function normaliseLetterboxdUsername(raw) {
  const name = String(raw || '').trim().replace(/^@/, '');
  return USERNAME.test(name) ? name : null;
}

/** True when the text is a Letterboxd RSS feed. */
export function looksLikeLetterboxdRss(xml) {
  return typeof xml === 'string' && /<rss[\s>]/i.test(xml) && /xmlns:letterboxd=/i.test(xml);
}

/**
 * Fetches https://letterboxd.com/<user>/rss/. Resolves to { status, xml, error }.
 */
export async function fetchLetterboxdRss(rawUser, fetchImpl = fetch) {
  const user = normaliseLetterboxdUsername(rawUser);
  if (!user) return { status: 400, error: 'Not a valid Letterboxd username' };
  let response;
  try {
    response = await fetchImpl(`https://letterboxd.com/${user}/rss/`, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; PosterBoxd/1.6; +https://posterboxd.com)',
        Accept: 'application/rss+xml, application/xml, text/xml'
      }
    });
  } catch (error) {
    return { status: 502, error: `Letterboxd fetch failed: ${error?.message || error}` };
  }
  if (response.status === 404) return { status: 404, error: 'No Letterboxd profile with that username' };
  if (!response.ok) return { status: 502, error: `Letterboxd returned HTTP ${response.status}` };
  const xml = await response.text();
  if (xml.length > MAX_HTML_BYTES) return { status: 502, error: 'Feed too large' };
  if (!looksLikeLetterboxdRss(xml)) return { status: 502, error: 'Letterboxd returned a challenge or error page' };
  return { status: 200, xml, user };
}
