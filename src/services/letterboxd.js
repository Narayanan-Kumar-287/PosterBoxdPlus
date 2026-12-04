import { state } from '../state.js';
import { getLetterboxdProxyUrl } from './tmdb.js';

export function getLetterboxdReviewUrl() {
  if (state.letterboxdUrl && /^https?:\/\/(www\.)?(letterboxd\.com|boxd\.it)\//i.test(state.letterboxdUrl)) {
    return state.letterboxdUrl;
  }
  const slug = (state.title || 'film')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const cleanYear = (state.year || '').match(/\d{4}/)?.[0] || '';
  const filmSlug = cleanYear ? `${slug}-${cleanYear}` : slug;
  const cleanUser = (state.username || '').trim().replace(/^@/, '').toLowerCase();
  return cleanUser
    ? `https://letterboxd.com/${cleanUser}/film/${filmSlug}/`
    : `https://letterboxd.com/film/${filmSlug}/`;
}

export function cleanLetterboxdRawTitle(rawTitle, fallbackYear = '') {
  let title = String(rawTitle || '').replace(/\u00A0/g, ' ').trim();
  title = title.replace(/^A\s+[★☆½\s]*review\s+of\s+/i, '').trim();
  title = title.replace(/^Review\s+of\s+/i, '').trim();
  title = title.replace(/^[★☆½\s]+/g, '').trim();
  let extractedYear = fallbackYear || '';
  const yearMatch = title.match(/^(.*?)\s*\((\d{4})\)\s*$/);
  if (yearMatch) {
    title = yearMatch[1].trim();
    if (!extractedYear) extractedYear = yearMatch[2];
  }
  return { title, year: extractedYear };
}

export function cleanLetterboxdParagraphs(paragraphsArray) {
  const cleaned = [];
  for (const rawParagraph of (paragraphsArray || [])) {
    if (!rawParagraph) continue;
    if (/Letterboxd is an independent service|upgrade to a Pro account|support of our members/i.test(rawParagraph)) continue;
    const temporaryDiv = document.createElement('div');
    temporaryDiv.innerHTML = String(rawParagraph).replace(/<br\s*\/?\s*>/gi, '\n');
    const lines = (temporaryDiv.textContent || '')
      .split(/\n+/)
      .map(line => line.trim())
      .filter(Boolean);
    cleaned.push(...lines);
  }
  return cleaned;
}

/**
 * Resolves short boxd.it URLs (e.g., https://boxd.it/gUpRkb) to full Letterboxd review URLs.
 */
export async function resolveBoxdShortUrl(shortUrl) {
  try {
    const res = await fetch(`https://api.microlink.io?url=${encodeURIComponent(shortUrl)}`, {
      signal: AbortSignal.timeout(6000)
    });
    if (res.ok) {
      const json = await res.json();
      const resolved = json.data?.url;
      if (resolved && /^https?:\/\/(www\.)?letterboxd\.com\//i.test(resolved)) {
        return {
          resolvedUrl: resolved,
          metaData: json.data
        };
      }
    }
  } catch (e) {
    // Fall back to direct fetching if microlink fails
  }
  return { resolvedUrl: shortUrl, metaData: null };
}

/**
 * Converts a Letterboxd star string ("★★★½", "½") to a number from 0 to 5.
 * Returns 0 when the text holds no stars.
 */
export function parseStarRating(text) {
  const value = String(text || '');
  const fullStars = (value.match(/★/g) || []).length;
  const halfStar = /½/.test(value) ? 0.5 : 0;
  return Math.min(5, fullStars + halfStar);
}

/**
 * Reads the stars from a review title such as "A ★★½ review of Project Hail Mary (2026)".
 * Only the part before "review of" is used, so stars in a film's own title are ignored.
 */
export function parseRatingFromReviewTitle(rawTitle) {
  const match = String(rawTitle || '').replace(/\u00A0/g, ' ').match(/^\s*(?:A\s+)?([★½\s]+)\s*review\s+of\s/i);
  return match ? parseStarRating(match[1]) : 0;
}

/**
 * Finds the reviewer's own rating on a parsed Letterboxd review page.
 * Every page carries a hidden sprite with all ten rating glyphs (½ to ★★★★★),
 * so the rating must come from the review's metadata or its own glyph, never from the page as a whole.
 */
export function extractRatingFromReviewDocument(documentNode) {
  const meta = name => documentNode.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute('content') || '';

  // 1. Twitter card: twitter:label2 "Rating" / twitter:data2 "★★★½".
  if (/rating/i.test(meta('twitter:label2'))) {
    const fromCard = parseStarRating(meta('twitter:data2'));
    if (fromCard > 0) return fromCard;
  }

  // 2. og:title "A ★★★½ review of The Drama (2026)".
  const fromTitle = parseRatingFromReviewTitle(meta('og:title'));
  if (fromTitle > 0) return fromTitle;

  // 3. The glyph next to the review (not the sprite, whose glyphs carry ids).
  const scope = documentNode.querySelector('.film-viewing-info-wrapper, .review, .js-review') || documentNode;
  const glyph = scope.querySelector('.inline-rating svg[aria-label], svg.-rating[aria-label]:not([id^="icon-rating"])');
  if (glyph) {
    const fromGlyph = parseStarRating(glyph.getAttribute('aria-label'));
    if (fromGlyph > 0) return fromGlyph;
  }

  // 4. Older markup: <span class="rating rated-7">.
  const legacy = scope.querySelector('.rating[class*="rated-"]');
  const ratedMatch = legacy?.className?.match(/rated-(\d+)/);
  if (ratedMatch) return Math.min(5, Number(ratedMatch[1]) / 2);

  return 0;
}

/**
 * True when a proxy returned a real Letterboxd page rather than a Cloudflare challenge or an error page.
 */
export function isLetterboxdReviewHtml(text) {
  if (!text || !/<html/i.test(text)) return false;
  if (/Just a moment\.\.\.|cf-challenge|challenge-platform/i.test(text) && !/og:title/i.test(text)) return false;
  return /letterboxd/i.test(text) && /property="og:title"|name="twitter:data1"/i.test(text);
}

function reviewerFromUrl(targetUrl) {
  try {
    const pathParts = new URL(targetUrl).pathname.split('/').filter(Boolean);
    if (pathParts.length >= 2 && pathParts[1] === 'film') return pathParts[0];
  } catch (error) {
    // Keep the reviewer empty when the URL is malformed.
  }
  return '';
}

function reviewFromMicrolinkMeta(targetUrl, meta) {
  if (!meta || !meta.title) return null;
  const rawTitle = meta.title || '';
  const { title: movieTitle, year: releaseYear } = cleanLetterboxdRawTitle(rawTitle);
  if (!movieTitle) return null;
  const rating = parseRatingFromReviewTitle(rawTitle);
  const description = (meta.description || '').trim();
  return {
    url: targetUrl,
    movieTitle,
    releaseYear,
    reviewer: meta.author || reviewerFromUrl(targetUrl),
    rating,
    ratingFound: rating > 0,
    isLiked: false,
    watchedDate: meta.date ? new Date(meta.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '',
    reviewLines: description ? [description] : [],
    reviewBody: description,
    posterImg: meta.image?.url || ''
  };
}

/**
 * Fallbacks for when no proxy returns the page: microlink metadata, then the Jina reader.
 */
async function fetchReviewFromMetadataServices(targetUrl, preloadedMeta) {
  const fromPreloaded = reviewFromMicrolinkMeta(targetUrl, preloadedMeta);
  if (fromPreloaded) return fromPreloaded;

  try {
    const res = await fetch(`https://api.microlink.io?url=${encodeURIComponent(targetUrl)}`, {
      signal: AbortSignal.timeout(6000)
    });
    if (res.ok) {
      const json = await res.json();
      const fromMicrolink = reviewFromMicrolinkMeta(targetUrl, json.data);
      if (fromMicrolink) return fromMicrolink;
    }
  } catch (e) {}

  try {
    const jinaRes = await fetch(`https://r.jina.ai/${targetUrl}`, { signal: AbortSignal.timeout(6000) });
    if (jinaRes.ok) {
      const jinaText = await jinaRes.text();
      const rawTitleMatch = jinaText.match(/Title:\s*(?:A\s+)?([★☆½\s]*review of\s+.*)/i) || jinaText.match(/Title:\s*(.+)/i);
      const rawTitle = rawTitleMatch ? rawTitleMatch[1] : '';
      const { title: movieTitle, year: releaseYear } = cleanLetterboxdRawTitle(rawTitle);
      const rating = parseRatingFromReviewTitle(rawTitle);

      const imgMatch = jinaText.match(/!\[Image \d+:[^\]]*\]\((https:\/\/a\.ltrbxd\.com\/resized\/film-poster\/[^)]+)\)/);
      const posterImg = imgMatch ? imgMatch[1] : '';

      const reviewBlock = jinaText.match(/### [^\n]+ review published on Letterboxd:\n\n([\s\S]*?)(?=\n\n\[\d+ likes|\n\n## |\n\nRemove Ads|\s*$)/i);
      const reviewBody = reviewBlock ? reviewBlock[1].trim() : '';
      const reviewLines = reviewBody ? reviewBody.split(/\n\s*\n/).map(l => l.trim()).filter(Boolean) : [];

      if (movieTitle) {
        return {
          url: targetUrl,
          movieTitle,
          releaseYear,
          reviewer: reviewerFromUrl(targetUrl),
          rating,
          ratingFound: rating > 0,
          isLiked: false,
          watchedDate: '',
          reviewLines,
          reviewBody,
          posterImg
        };
      }
    }
  } catch (jinaErr) {}

  return null;
}

/**
 * Asks PosterBoxd's own Worker for the review page. Resolves to { html, finalUrl } or null.
 */
async function fetchViaPosterboxdProxy(reviewUrl) {
  const proxyUrl = getLetterboxdProxyUrl(reviewUrl);
  if (!proxyUrl) return null;
  try {
    const response = await fetch(proxyUrl, { headers: { Accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const html = await response.text();
    if (!isLetterboxdReviewHtml(html)) return null;
    return { html, finalUrl: response.headers.get('X-Final-Url') || reviewUrl };
  } catch (error) {
    return null;
  }
}

export async function fetchLetterboxdReview(reviewUrl, corsAnywhereBase = 'https://cors.tyxc.org/') {
  let targetUrl = reviewUrl;
  let preloadedMeta = null;
  let htmlText = '';

  // 1. PosterBoxd's own Worker: most reliable, and it resolves boxd.it links itself.
  const viaWorker = await fetchViaPosterboxdProxy(reviewUrl);
  if (viaWorker) {
    htmlText = viaWorker.html;
    targetUrl = viaWorker.finalUrl;
  }

  // Handle boxd.it short URLs
  if (!htmlText && /boxd\.it/i.test(targetUrl)) {
    const { resolvedUrl, metaData } = await resolveBoxdShortUrl(targetUrl);
    targetUrl = resolvedUrl;
    preloadedMeta = metaData;
  }

  const proxyAttempts = [
    {
      url: `https://proxy.cors.dev/${targetUrl}`,
      options: {}
    },
    {
      url: (corsAnywhereBase.endsWith('/') ? corsAnywhereBase : corsAnywhereBase + '/') + targetUrl,
      options: { headers: { 'X-Requested-With': 'XMLHttpRequest' } }
    },
    {
      url: `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      options: {}
    },
    {
      url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`,
      options: {}
    },
    {
      url: 'https://cors-anywhere.herokuapp.com/' + targetUrl,
      options: { headers: { 'X-Requested-With': 'XMLHttpRequest' } }
    }
  ];

  // 2. Public CORS proxies, only when the Worker could not help.
  for (const attempt of (htmlText ? [] : proxyAttempts)) {
    try {
      const response = await fetch(attempt.url, { ...attempt.options, signal: AbortSignal.timeout(6000) });
      if (response.ok) {
        const text = await response.text();
        // Skip Cloudflare challenges and proxy error pages: they parse as HTML but hold no review.
        if (isLetterboxdReviewHtml(text)) {
          htmlText = text;
          break;
        }
      }
    } catch (error) {
      // Try the next public proxy.
    }
  }

  if (!htmlText) {
    const fallback = await fetchReviewFromMetadataServices(targetUrl, preloadedMeta);
    if (fallback) return fallback;
    console.error('Failed to fetch Letterboxd HTML through proxies');
    return null;
  }

  try {
    const parser = new DOMParser();
    const documentNode = parser.parseFromString(htmlText, 'text/html');
    const rawTitle =
      documentNode.querySelector('.headline-1.film-title-wrapper a')?.textContent.trim() ||
      documentNode.querySelector('.film-title-wrapper a')?.textContent.trim() ||
      documentNode.querySelector('.inline-production-masthead .name a')?.textContent.trim() ||
      documentNode.querySelector('.inline-production-masthead .primaryname a')?.textContent.trim() ||
      documentNode.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
      '';
    const rawYear =
      documentNode.querySelector('.release-year')?.textContent.trim() ||
      documentNode.querySelector('.releasedate a')?.textContent.trim() ||
      '';
    const { title: movieTitle, year: releaseYear } = cleanLetterboxdRawTitle(rawTitle, rawYear);
    if (!movieTitle) {
      // The page parsed but holds no film; use the metadata services instead.
      return await fetchReviewFromMetadataServices(targetUrl, preloadedMeta);
    }

    let reviewer =
      documentNode.querySelector('.person-summary .name span')?.textContent.trim() ||
      documentNode.querySelector('.name')?.textContent.trim() ||
      documentNode.querySelector('.user-name')?.textContent.trim() ||
      '';
    if (!reviewer) reviewer = reviewerFromUrl(targetUrl);

    const rating = extractRatingFromReviewDocument(documentNode);

    const isLiked = Boolean(
      documentNode.querySelector('.icon-liked') ||
      documentNode.querySelector('.content-reactions-strip .inline-liked') ||
      documentNode.querySelector('svg[aria-label="Liked"]')
    );
    let watchedDate = '';
    const viewDateLinks = documentNode.querySelectorAll('.view-date.date-links a');
    if (viewDateLinks.length >= 3) {
      watchedDate = `${viewDateLinks[0].textContent.trim()} ${viewDateLinks[1].textContent.trim()} ${viewDateLinks[2].textContent.trim()}`;
    }

    const rawParagraphs = Array.from(documentNode.querySelectorAll('.review-body p, .js-review-body p')).map(p => p.innerHTML);
    const reviewLines = cleanLetterboxdParagraphs(rawParagraphs);
    const posterImg =
      documentNode.querySelector('.film-poster img')?.getAttribute('src') ||
      documentNode.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
      '';
    const namesFromLinks = (selector, limit = Infinity) => [...new Set(
      Array.from(documentNode.querySelectorAll(selector))
        .map(link => link.textContent.trim())
        .filter(Boolean)
    )].slice(0, limit);
    const director = namesFromLinks('a[href*="/director/"]', 3).join(', ');
    const writer = namesFromLinks('a[href*="/writer/"], a[href*="/screenwriter/"]', 3).join(', ');
    const cast = namesFromLinks('a[href*="/actor/"]', 8).join(', ');
    const genre = namesFromLinks('a[href*="/films/genre/"]', 3).join(' | ');
    const runtimeMatch = documentNode.body?.textContent.match(/\b(\d{2,3})\s+mins?\b/i);
    const runtime = runtimeMatch ? Number(runtimeMatch[1]) : null;

    return {
      url: targetUrl,
      movieTitle,
      releaseYear,
      reviewer,
      rating,
      ratingFound: rating > 0,
      isLiked,
      watchedDate,
      reviewLines,
      reviewBody: reviewLines.join('\n\n'),
      posterImg,
      director,
      writer,
      cast,
      genre,
      runtime
    };
  } catch (error) {
    console.error('Failed to parse Letterboxd HTML:', error);
    return null;
  }
}
