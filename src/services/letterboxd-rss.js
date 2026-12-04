// Recent diary entries and reviews from a Letterboxd profile's RSS feed (letterboxd.com/<user>/rss/).
// The feed carries the film, the member's rating, like, watched date, review text, poster and TMDB id,
// so a poster can be built from an entry without fetching the review page.
import { getLetterboxdRssProxyUrl } from './tmdb.js';

export const LETTERBOXD_PROFILE_STORAGE_KEY = 'posterboxd_letterboxd_profile';
const USERNAME = /^[A-Za-z0-9_]{1,40}$/;

export function normaliseUsername(raw) {
  const name = String(raw || '').trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?letterboxd\.com\//i, '').replace(/\/.*$/, '');
  return USERNAME.test(name) ? name : '';
}

const text = (item, tag) => item.getElementsByTagName(tag)[0]?.textContent?.trim() || '';

/**
 * Parses a Letterboxd RSS feed into film entries (lists are skipped).
 * @returns {Array<{id, url, title, year, rating, liked, rewatch, watchedDate, hasReview, reviewLines, posterUrl, tmdbId, tmdbType, reviewer}>}
 */
export function parseLetterboxdRss(xml) {
  const feed = new DOMParser().parseFromString(String(xml || ''), 'application/xml');
  if (feed.getElementsByTagName('parsererror').length) return [];
  const entries = [];
  for (const item of Array.from(feed.getElementsByTagName('item'))) {
    const title = text(item, 'letterboxd:filmTitle');
    if (!title) continue; // lists and other non-film items
    const guid = text(item, 'guid');
    const rating = Number(text(item, 'letterboxd:memberRating')) || 0;
    const descriptionHtml = text(item, 'description');
    const description = new DOMParser().parseFromString(descriptionHtml, 'text/html');
    const posterUrl = description.querySelector('img')?.getAttribute('src') || '';
    const paragraphs = Array.from(description.querySelectorAll('p'))
      .filter((p) => !p.querySelector('img'))
      .map((p) => p.textContent.trim())
      .filter(Boolean);
    const hasReview = guid.startsWith('letterboxd-review-');
    const tvId = text(item, 'tmdb:tvId');
    entries.push({
      id: guid,
      url: text(item, 'link'),
      title,
      year: text(item, 'letterboxd:filmYear'),
      rating: Math.min(5, Math.max(0, rating)),
      liked: text(item, 'letterboxd:memberLike') === 'Yes',
      rewatch: text(item, 'letterboxd:rewatch') === 'Yes',
      watchedDate: text(item, 'letterboxd:watchedDate'),
      hasReview,
      // A watch without a review has a "Watched on …" line instead of a review.
      reviewLines: hasReview ? paragraphs.filter((line) => !/^watched on /i.test(line)) : [],
      posterUrl,
      tmdbId: tvId || text(item, 'tmdb:movieId'),
      tmdbType: tvId ? 'tv' : 'movie',
      reviewer: text(item, 'dc:creator')
    });
  }
  return entries;
}

/** Turns a feed entry into the shape applyLetterboxdReviewData() takes. */
export function entryToReviewData(entry) {
  return {
    url: entry.url,
    movieTitle: entry.title,
    releaseYear: entry.year,
    reviewer: entry.reviewer,
    rating: entry.rating,
    ratingFound: entry.rating > 0,
    isLiked: entry.liked,
    watchedDate: entry.watchedDate,
    reviewLines: entry.reviewLines,
    reviewBody: entry.reviewLines.join('\n\n'),
    posterImg: entry.posterUrl,
    tmdbId: entry.tmdbId,
    tmdbType: entry.tmdbType
  };
}

/**
 * Loads a profile's recent entries: PosterBoxd's Worker first, then public CORS proxies.
 * Resolves to an array (possibly empty) or throws an Error with a user-facing message.
 */
export async function fetchLetterboxdRecents(username) {
  const user = normaliseUsername(username);
  if (!user) throw new Error('Enter a Letterboxd username');
  const feedUrl = `https://letterboxd.com/${user}/rss/`;
  const attempts = [
    getLetterboxdRssProxyUrl(user),
    `https://proxy.cors.dev/${feedUrl}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(feedUrl)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(feedUrl)}`
  ].filter(Boolean);

  let sawNotFound = false;
  for (const url of attempts) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (response.status === 404) {
        // Only PosterBoxd's Worker says a profile doesn't exist; any other 404 (e.g. a Worker
        // deployed before this route existed) just means "try the next source".
        const body = await response.text().catch(() => '');
        if (/No Letterboxd profile/i.test(body)) sawNotFound = true;
        continue;
      }
      if (!response.ok) continue;
      const xml = await response.text();
      if (!/<rss[\s>]/i.test(xml) || !/xmlns:letterboxd=/i.test(xml)) continue;
      return parseLetterboxdRss(xml);
    } catch (error) {
      // Try the next source.
    }
  }
  throw new Error(sawNotFound ? `No Letterboxd profile called @${user}` : 'Couldn’t reach Letterboxd. Try again in a moment.');
}
