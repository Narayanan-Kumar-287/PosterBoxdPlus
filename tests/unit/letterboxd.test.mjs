// Unit tests for the Letterboxd review parser (src/services/letterboxd.js)
// and the proxy's URL allow-list (worker/letterboxd.js). Run: cd tests && npm test
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const FIXTURE = readFileSync(new URL('../fixtures/letterboxd-review.html', import.meta.url), 'utf8');
const page = (stars = '★★½') => FIXTURE.replaceAll('{{STARS}}', stars);
const REVIEW_URL = 'https://letterboxd.com/testuser/film/test-film/';

let lb, worker;
before(async () => {
  const dom = new JSDOM('');
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.DOMParser = dom.window.DOMParser;
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  lb = await import('../../src/services/letterboxd.js');
  worker = await import('../../worker/letterboxd.js');
});

const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
const response = (body, { ok = true, status = 200, headers = {}, url } = {}) => ({
  ok, status, url, text: async () => body, json: async () => JSON.parse(body),
  headers: { get: (name) => headers[name] ?? null }
});
/** Replaces fetch with a router: the first [pattern, reply] whose pattern matches the URL answers. */
function mockFetch(routes) {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    for (const [pattern, reply] of routes) if (pattern.test(String(url))) return reply();
    throw new Error(`offline: ${url}`);
  };
  return calls;
}
beforeEach(() => mockFetch([]));

test('reads every rating from ½ to 5 stars', () => {
  const cases = [['½', 0.5], ['★', 1], ['★½', 1.5], ['★★', 2], ['★★½', 2.5], ['★★★', 3], ['★★★½', 3.5], ['★★★★', 4], ['★★★★½', 4.5], ['★★★★★', 5]];
  for (const [stars, expected] of cases) {
    assert.equal(lb.extractRatingFromReviewDocument(parse(page(stars))), expected, stars);
  }
});

test('never reads the hidden sprite of all ten glyphs', () => {
  // Remove the meta tags and the review's own glyph: only the sprite is left, so the review is unrated.
  const unrated = page('★★½')
    .replace(/<meta[^>]+(twitter:data2|og:title)[^>]*>/g, '')
    .replace(/<span class="inline-symbol inline-rating">[\s\S]*?<\/span>/, '');
  assert.equal(lb.extractRatingFromReviewDocument(parse(unrated)), 0);
});

test('falls back to the review glyph, then legacy rated-N markup', () => {
  const noMeta = page('★★★★').replace(/<meta[^>]+(twitter:data2|og:title)[^>]*>/g, '');
  assert.equal(lb.extractRatingFromReviewDocument(parse(noMeta)), 4);
  assert.equal(lb.extractRatingFromReviewDocument(parse('<div class="review"><span class="rating rated-9">★★★★½</span></div>')), 4.5);
});

test('reads stars only from the start of a review title', () => {
  assert.equal(lb.parseRatingFromReviewTitle('A ★★★½ review of The Drama (2026)'), 3.5);
  assert.equal(lb.parseRatingFromReviewTitle('A ★½ review of ★★★★★ Movie (2020)'), 1.5);
  assert.equal(lb.parseRatingFromReviewTitle('‘The Drama’ review by emzit • Letterboxd'), 0);
});

test('rejects Cloudflare challenges and proxy error pages', () => {
  assert.equal(lb.isLetterboxdReviewHtml(page()), true);
  assert.equal(lb.isLetterboxdReviewHtml('<html><title>Just a moment...</title>challenge-platform letterboxd</html>'), false);
  assert.equal(lb.isLetterboxdReviewHtml('<html><body>Too many requests</body></html>'), false);
});

test('fetchLetterboxdReview: PosterBoxd worker first, and it resolves boxd.it', async () => {
  const calls = mockFetch([[/\/api\/letterboxd\?/, () => response(page('★★★½'), { headers: { 'X-Final-Url': REVIEW_URL } })]]);
  const review = await lb.fetchLetterboxdReview('https://boxd.it/abc');
  assert.equal(review.rating, 3.5);
  assert.equal(review.ratingFound, true);
  assert.equal(review.url, REVIEW_URL);
  assert.equal(review.movieTitle, 'Test Film');
  assert.equal(review.releaseYear, '2026');
  assert.equal(calls.length, 1, 'no public proxies when the worker answers');
});

test('fetchLetterboxdReview: worker down, a challenge page, then a working proxy', async () => {
  mockFetch([
    [/\/api\/letterboxd\?/, () => response('', { ok: false, status: 503 })],
    [/proxy\.cors\.dev/, () => response('<html><title>Just a moment...</title>challenge-platform</html>')],
    [/cors\.tyxc\.org/, () => response(page('★★'))]
  ]);
  const review = await lb.fetchLetterboxdReview(REVIEW_URL);
  assert.equal(review.rating, 2);
});

test('fetchLetterboxdReview: only metadata available (microlink)', async () => {
  mockFetch([[/microlink/, () => response(JSON.stringify({ data: { title: 'A ★★★★½ review of Test Film (2026)', author: 'testuser', description: 'Short.' } }))]]);
  const review = await lb.fetchLetterboxdReview(REVIEW_URL);
  assert.equal(review.rating, 4.5);
  assert.equal(review.movieTitle, 'Test Film');
});

test('fetchLetterboxdReview: nothing reachable returns null (never a made-up rating)', async () => {
  mockFetch([]);
  assert.equal(await lb.fetchLetterboxdReview(REVIEW_URL), null);
});

test('worker allow-list: only review pages and boxd.it', () => {
  const n = worker.normaliseLetterboxdUrl;
  assert.equal(n('https://letterboxd.com/emzit/film/the-drama'), 'https://letterboxd.com/emzit/film/the-drama/');
  assert.equal(n('https://www.letterboxd.com/emzit/film/the-drama/2/'), 'https://letterboxd.com/emzit/film/the-drama/2/');
  assert.equal(n('https://boxd.it/gUpRkb'), 'https://boxd.it/gUpRkb');
  for (const bad of ['https://evil.com/emzit/film/x/', 'https://letterboxd.com/settings/', 'https://letterboxd.com.evil.com/emzit/film/x/', 'javascript:alert(1)', '']) {
    assert.equal(n(bad), null, bad);
  }
});

test('worker fetch: follows boxd.it to a review, refuses anything else', async () => {
  const ok = await worker.fetchLetterboxdReviewPage('https://boxd.it/abc', async () => response(page(), { url: REVIEW_URL }));
  assert.equal(ok.status, 200);
  assert.equal(ok.finalUrl, REVIEW_URL);
  const elsewhere = await worker.fetchLetterboxdReviewPage('https://boxd.it/abc', async () => response(page(), { url: 'https://letterboxd.com/film/x/' }));
  assert.equal(elsewhere.status, 400);
  const challenge = await worker.fetchLetterboxdReviewPage(REVIEW_URL, async () => response('<html><title>Just a moment...</title></html>', { url: REVIEW_URL }));
  assert.equal(challenge.status, 502);
  const notAllowed = await worker.fetchLetterboxdReviewPage('https://example.com/', async () => { throw new Error('must not fetch'); });
  assert.equal(notAllowed.status, 400);
});

test('QR code only in styles where it is part of the design', async () => {
  const { styleShowsQrCode } = await import('../../src/constants.js');
  for (const style of ['ticket', 'vippass', 'receipt', 'contactsheet', 'swissgrid', 'archivestub', 'spatial', 'glassstack', 'splitspread']) {
    assert.equal(styleShowsQrCode(style), true, style);
  }
  for (const style of ['floatingticket', 'editorial', 'polaroid', 'criterion', 'scoreboard', 'brutalist', 'glassplayer', 'billboard', 'archivepass']) {
    assert.equal(styleShowsQrCode(style), false, style);
  }
});

test('wrapQuote: no doubled quote marks, nested quotes become single', async () => {
  globalThis.window ??= globalThis;
  const { wrapQuote } = await import('../../src/rendering/primitives.js');
  assert.equal(wrapQuote('"Masterpiece."'), '“Masterpiece.”');
  assert.equal(wrapQuote('“Already curly.”'), '“Already curly.”');
  assert.equal(wrapQuote('"Don\'t worry. It\'s your fault."Damn! Masterpiece work.'), '“‘Don\'t worry. It\'s your fault.’Damn! Masterpiece work.”');
  assert.equal(wrapQuote('He said "wow" twice.'), '“He said ‘wow’ twice.”');
  assert.equal(wrapQuote('Plain, it\'s fine.'), '“Plain, it\'s fine.”');
  assert.equal(wrapQuote(''), '');
});

test('every poster style has a measured settings list, using known keys only', async () => {
  const { STYLE_SETTINGS, ARCHETYPE_KEYS } = await import('../../src/constants.js');
  const known = new Set(['brightness', 'vignette', 'logo', 'palette', 'artsize', 'textsize', 'imagex', 'imagey', 'reviewlength',
    'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'punchfont', 'art-poster', 'art-backdrop', 'frames']);
  for (const style of ARCHETYPE_KEYS) {
    assert.ok(Array.isArray(STYLE_SETTINGS[style]), `${style} has no settings list`);
    for (const key of STYLE_SETTINGS[style]) assert.ok(known.has(key), `${style}: unknown setting ${key}`);
    assert.ok(STYLE_SETTINGS[style].includes('textsize'), `${style}: text size works everywhere`);
  }
});

test('Show on poster: hidden elements are left out of the render, then put back', async () => {
  const { state } = await import('../../src/state.js');
  const { withRenderRules, paletteFromAccent } = await import('../../src/rendering/render-rules.js');
  Object.assign(state, { rating: 4.5, director: 'Jane Doe', cast: 'A, B', genres: 'Drama', posterElements: { rating: false, cast: false }, accentColor: '#FF0000' });
  const before = { rating: state.rating, director: state.director, cast: state.cast, palette: state.palette };
  let seen;
  withRenderRules('classic', () => { seen = { rating: state.rating, director: state.director, cast: state.cast, palette: state.palette }; });
  assert.equal(seen.rating, 0);
  assert.equal(seen.cast, '');
  assert.equal(seen.director, 'Jane Doe');
  assert.deepEqual(seen.palette, paletteFromAccent('#FF0000'));
  assert.equal(state.rating, before.rating);
  assert.equal(state.cast, before.cast);
  assert.deepEqual(state.palette, before.palette);
  Object.assign(state, { posterElements: {}, accentColor: null });
});

test('each style keeps its own look', async () => {
  const { state } = await import('../../src/state.js');
  const looks = await import('../../src/ui/style-looks.js');
  state.archetype = 'classic';
  looks.applyStyleLook('classic');
  state.backdropBrightness = 20;
  looks.rememberStyleLook('classic');
  looks.applyStyleLook('criterion');
  assert.equal(state.backdropBrightness, looks.getStartingLook('criterion').backdropBrightness);
  looks.applyStyleLook('classic');
  assert.equal(state.backdropBrightness, 20);
  looks.resetStyleLook('classic');
  assert.equal(state.backdropBrightness, looks.getStartingLook('classic').backdropBrightness);
});

test('tmdbFetch: identical requests share one fetch and repeats come from the session cache', async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; await new Promise((r) => setTimeout(r, 5)); return new Response('{"ok":1}', { status: 200 }); };
  try {
    const { tmdbFetch } = await import('../../src/services/tmdb.js');
    const [a, b] = await Promise.all([tmdbFetch('/movie/1', { x: 1 }), tmdbFetch('/movie/1', { x: 1 })]);
    await tmdbFetch('/movie/1', { x: 1 });
    assert.deepEqual(a, { ok: 1 });
    assert.equal(a, b);
    assert.equal(calls, 1);
    await tmdbFetch('/movie/2');
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('search ranking: an exact title in the visitor\'s languages beats bigger films with similar names', async () => {
  const { rankSearchResults, splitQueryYear } = await import('../../src/services/search-rank.js');
  const movies = [
    { id: 1, title: "Dude, Where's My Car?", popularity: 40, original_language: 'en', poster_path: '/a' },
    { id: 2, title: 'Dude Bro Party Massacre III', popularity: 12, original_language: 'en', poster_path: '/b' },
    { id: 3, title: 'Dude', popularity: 9, original_language: 'ta', release_date: '2025-10-17', poster_path: '/c' },
    { id: 4, title: 'Dude', popularity: 3, original_language: 'en', release_date: '2018-04-20', poster_path: '/d' }
  ];
  const shows = [{ id: 9, name: 'Dude Perfect Show', popularity: 80, original_language: 'en', poster_path: '/e' }];
  assert.equal(rankSearchResults(movies, shows, 'Dude', { languages: ['ta', 'hi'] })[0].id, 3);
  assert.equal(rankSearchResults(movies, [], 'Dude', { year: '2018' })[0].id, 4);
  assert.deepEqual(splitQueryYear('Dude 2025'), { text: 'Dude', year: '2025' });
  assert.deepEqual(splitQueryYear('Dude (2025)'), { text: 'Dude', year: '2025' });
  assert.equal(splitQueryYear('Blade Runner 2049').year, '');
  assert.equal(splitQueryYear('Wonder Woman 1984').year, '1984'); // searched both ways, see search.js
  const ww = [{ id: 10, title: 'Wonder Woman', popularity: 50, release_date: '2017-05-30' }, { id: 11, title: 'Wonder Woman 1984', popularity: 30, release_date: '2020-12-16' }];
  assert.equal(rankSearchResults(ww, [], 'Wonder Woman', { year: '1984', typed: 'Wonder Woman 1984' })[0].id, 11);
});
