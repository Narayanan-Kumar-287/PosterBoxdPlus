// Unit tests for "Recents from @username": the RSS parser (src/services/letterboxd-rss.js)
// and the proxy's username and feed checks (worker/letterboxd.js). Run: cd tests && npm test
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const FEED = readFileSync(new URL('../fixtures/letterboxd-rss.xml', import.meta.url), 'utf8');
let rss, worker;
before(async () => {
  const dom = new JSDOM('');
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.DOMParser = dom.window.DOMParser;
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  rss = await import('../../src/services/letterboxd-rss.js');
  worker = await import('../../worker/letterboxd.js');
});

const response = (body, { ok = true, status = 200 } = {}) => ({ ok, status, text: async () => body });

test('parses films from the feed and skips lists', () => {
  const entries = rss.parseLetterboxdRss(FEED);
  assert.deepEqual(entries.map((e) => e.title), ['Test Film', 'Another Film', 'A Test Show']);
});

test('reads rating, like, review, poster and TMDB id', () => {
  const [review, watch, show] = rss.parseLetterboxdRss(FEED);
  assert.equal(review.rating, 3.5);
  assert.equal(review.liked, true);
  assert.equal(review.hasReview, true);
  assert.deepEqual(review.reviewLines, ['A short test review.', 'It has two paragraphs.']);
  assert.equal(review.posterUrl, 'https://a.ltrbxd.com/resized/film-poster/test-film.jpg');
  assert.equal(review.tmdbId, '1');
  assert.equal(review.tmdbType, 'movie');
  assert.equal(review.watchedDate, '2026-11-30');

  assert.equal(watch.rating, 0, 'unrated watch');
  assert.equal(watch.hasReview, false);
  assert.deepEqual(watch.reviewLines, [], '"Watched on …" is not a review');
  assert.equal(watch.rewatch, true);

  assert.equal(show.tmdbType, 'tv');
  assert.equal(show.tmdbId, '3');
  assert.equal(show.posterUrl, '');
});

test('turns an entry into import data with the rating locked only when rated', () => {
  const [review, watch] = rss.parseLetterboxdRss(FEED);
  const data = rss.entryToReviewData(review);
  assert.equal(data.rating, 3.5);
  assert.equal(data.ratingFound, true);
  assert.equal(data.url, 'https://letterboxd.com/testuser/film/test-film/');
  assert.equal(data.tmdbId, '1');
  assert.equal(rss.entryToReviewData(watch).ratingFound, false);
});

test('a broken feed gives no entries rather than an error', () => {
  assert.deepEqual(rss.parseLetterboxdRss('<rss><channel><item>'), []);
  assert.deepEqual(rss.parseLetterboxdRss(''), []);
});

test('usernames: accepts @name and profile links, rejects anything else', () => {
  assert.equal(rss.normaliseUsername('@emzit'), 'emzit');
  assert.equal(rss.normaliseUsername(' https://letterboxd.com/emzit/films/ '), 'emzit');
  assert.equal(rss.normaliseUsername('bad name'), '');
  assert.equal(rss.normaliseUsername('../etc'), '');
  assert.equal(worker.normaliseLetterboxdUsername('@Some_User1'), 'Some_User1');
  assert.equal(worker.normaliseLetterboxdUsername('a/b'), null);
});

test('fetchLetterboxdRecents: worker first, 404 becomes a clear message', async () => {
  const calls = [];
  globalThis.fetch = async (url) => { calls.push(String(url)); return response(FEED); };
  const entries = await rss.fetchLetterboxdRecents('@testuser');
  assert.equal(entries.length, 3);
  assert.match(calls[0], /\/api\/letterboxd\/rss\?user=testuser$/);
  assert.equal(calls.length, 1);

  globalThis.fetch = async () => response('{"error":"No Letterboxd profile with that username"}', { ok: false, status: 404 });
  await assert.rejects(rss.fetchLetterboxdRecents('nobody'), /No Letterboxd profile called @nobody/);

  // An older Worker without this route answers 404 "Unknown proxy path": not proof the profile is missing.
  globalThis.fetch = async () => response('{"error":"Unknown proxy path"}', { ok: false, status: 404 });
  await assert.rejects(rss.fetchLetterboxdRecents('someone'), /Couldn’t reach Letterboxd/);
});

test('worker feed fetch: only the RSS feed of a valid username, never a challenge page', async () => {
  let fetched = '';
  const ok = await worker.fetchLetterboxdRss('testuser', async (url) => { fetched = url; return response(FEED); });
  assert.equal(ok.status, 200);
  assert.equal(fetched, 'https://letterboxd.com/testuser/rss/');
  assert.equal((await worker.fetchLetterboxdRss('testuser', async () => response('<html>Just a moment...</html>'))).status, 502);
  assert.equal((await worker.fetchLetterboxdRss('testuser', async () => response('', { ok: false, status: 404 }))).status, 404);
  assert.equal((await worker.fetchLetterboxdRss('x/../y', async () => { throw new Error('must not fetch'); })).status, 400);
});
