// Phone and desktop smoke test: drives the real app in Chromium at three screen sizes.
// TMDB, Letterboxd and artwork are stand-ins (so results never depend on outside data);
// Tailwind, fonts and icons load from their CDNs as on the live site.
// Run: cd tests && npx playwright install chromium && npm run test:ui
//
// Sandboxes without internet can pass PB_TEST_EXTRA_ROUTES=/path/to/module.mjs, a module whose
// default export `(context) => Promise<void>` registers routes that serve the CDN files locally.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const FIXTURE = readFileSync(new URL('../fixtures/letterboxd-review.html', import.meta.url), 'utf8');
const FEED = readFileSync(new URL('../fixtures/letterboxd-rss.xml', import.meta.url), 'utf8');
const LONG_REVIEW = "Not so much my cup of tea. Slept somewhere along the way. Maybe the pacing wasn't constant. It was a mix of Martian, Gravity and Interstellar, but it never found a rhythm of its own for me, sadly, at least.";
const LB_URL = 'https://letterboxd.com/testuser/film/test-film/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };

// 1×1 PNG used for every poster, backdrop and logo.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const MOVIE = { id: 1, title: 'Test Film', release_date: '2026-03-20', poster_path: '/p.png', backdrop_path: '/b.png', vote_average: 7.6, runtime: 120, genres: [{ name: 'Drama' }], overview: 'A film.' };
function tmdb(path) {
  if (path.endsWith('/now_playing') || path.startsWith('/search/movie')) return { results: [MOVIE] };
  if (path.startsWith('/search/tv')) return { results: [] };
  if (path.endsWith('/credits')) return { cast: [{ name: 'Actor One' }, { name: 'Actor Two' }], crew: [{ name: 'Dee Rector', job: 'Director' }] };
  if (path.endsWith('/images')) return { posters: [{ file_path: '/p.png' }], backdrops: [{ file_path: '/b.png' }], logos: [] };
  if (path.endsWith('/watch/providers')) return { results: {} };
  if (path.endsWith('/release_dates')) return { results: [] };
  return MOVIE;
}

let server, browser, baseUrl;
before(async () => {
  server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
    try {
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  baseUrl = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

async function openApp(viewport, { lbStars = '★★½', lbBody, safari = false } = {}) {
  const mobile = viewport.width < 1024;
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
  if (process.env.PB_TEST_EXTRA_ROUTES) await (await import(process.env.PB_TEST_EXTRA_ROUTES)).default(context);
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-Final-Url' };
  await context.route(/workers\.dev\/api\/tmdb/, (route) => route.fulfill({ json: tmdb(new URL(route.request().url()).pathname.split('/api/tmdb')[1]), headers: cors }));
  await context.route(/workers\.dev\/api\/letterboxd\/rss/, (route) => {
    const user = new URL(route.request().url()).searchParams.get('user');
    return user === 'testuser'
      ? route.fulfill({ contentType: 'application/rss+xml', body: FEED, headers: cors })
      : route.fulfill({ status: 404, json: { error: 'No Letterboxd profile with that username' }, headers: cors });
  });
  await context.route(/workers\.dev\/api\/letterboxd\?/, (route) => route.fulfill({
    contentType: 'text/html', headers: { ...cors, 'X-Final-Url': LB_URL },
    body: lbBody ? FIXTURE.replaceAll('{{STARS}}', lbStars).replace('<p>A short test review. It has two sentences.</p>', `<p>${lbBody}</p>`) : FIXTURE.replaceAll('{{STARS}}', lbStars)
  }));
  await context.route(/image\.tmdb\.org|ltrbxd\.com|themoviedb\.org\/assets/, (route) => route.fulfill({ contentType: 'image/png', body: PIXEL, headers: cors }));
  await context.route(/microlink|jina|cors\.dev|tyxc|allorigins|codetabs|herokuapp/, (route) => route.abort());
  // iPhone Safari has no canvas ctx.filter: remove Chromium's so the app's fallback runs.
  if (safari) await context.addInitScript(() => { delete CanvasRenderingContext2D.prototype.filter; });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('home-search-input')).display !== 'none', null, { timeout: 15000 });
  await page.waitForTimeout(3500); // splash screen
  return { page, errors, close: () => context.close() };
}

const horizontalOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

async function searchAndOpenReview(page) {
  await page.fill('#home-search-input', 'test');
  await page.keyboard.press('Enter');
  await page.getByText('Test Film (2026)').first().click();
  await page.waitForSelector('#view-review:not(.hidden)');
  await page.waitForTimeout(800);
}

const SIZES = [
  { name: 'iPhone SE', viewport: { width: 320, height: 568 } },
  { name: 'iPhone 15', viewport: { width: 390, height: 844 } },
  { name: 'desktop', viewport: { width: 1440, height: 900 } }
];

for (const { name, viewport } of SIZES) {
  test(`${name}: home, review and studio lay out without overflow`, async () => {
    const { page, errors, close } = await openApp(viewport);
    try {
      assert.ok(await horizontalOverflow(page) <= 0, 'home scrolls sideways');

      if (viewport.width < 1024) {
        const footer = await page.evaluate(() => {
          scrollTo(0, 1e6);
          const content = document.querySelector('body > footer').firstElementChild.getBoundingClientRect();
          return { bottom: content.bottom, tabBarTop: document.querySelector('.ios-tabbar').getBoundingClientRect().top };
        });
        assert.ok(footer.bottom <= footer.tabBarTop + 1, `footer content (${footer.bottom}) hidden behind the tab bar (${footer.tabBarTop})`);
      }

      await searchAndOpenReview(page);
      assert.equal(await page.inputValue('#rating-range'), '0', 'title search must start unrated, not with TMDB\'s average');
      assert.ok(await horizontalOverflow(page) <= 0, 'review scrolls sideways');

      await page.fill('#input-review', LONG_REVIEW);
      const clipped = await page.evaluate(() => {
        const t = document.getElementById('input-review');
        return t.scrollHeight - t.clientHeight;
      });
      assert.ok(clipped <= 2, `one-line review box cuts off ${clipped}px of text`);

      const wrappedPills = await page.evaluate(() => [...document.querySelectorAll('#view-review .field-action, #view-review .field-switch')]
        .filter((el) => el.offsetParent && el.getBoundingClientRect().height > 36).map((el) => el.innerText.trim()));
      assert.deepEqual(wrappedPills, [], 'field action pills wrap onto two lines');

      await page.getByText('See Poster Designs').click();
      await page.waitForSelector('#poster-canvas');
      await page.waitForTimeout(800);
      const toolBar = await page.evaluate(() => {
        const bar = document.querySelector('[data-editor-tool]').parentElement;
        return bar.scrollWidth - bar.clientWidth;
      });
      assert.ok(toolBar <= 1, `studio tool bar overflows by ${toolBar}px`);

      assert.deepEqual(errors, []);
    } finally {
      await close();
    }
  });
}

test('Letterboxd import: rating is read and locked, a short review stays whole', async () => {
  const { page, errors, close } = await openApp({ width: 390, height: 844 }, { lbStars: '★★★½', lbBody: LONG_REVIEW });
  try {
    await page.fill('#home-search-input', LB_URL);
    await page.keyboard.press('Enter');
    await page.click('#select-lb-review-hit');
    await page.waitForSelector('#poster-canvas');
    await page.waitForTimeout(1000);
    await page.click('#editor-back-btn');
    await page.waitForSelector('#view-review:not(.hidden)');
    assert.equal(await page.inputValue('#rating-range'), '3.5');
    assert.equal((await page.innerText('#rating-locked-badge')).trim(), 'From Letterboxd');
    assert.equal(await page.inputValue('#input-review'), LONG_REVIEW, 'a 206-character review should be the whole quote');
    assert.equal(await page.inputValue('#input-detailed-review'), '');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('For you › Recents from @username: a typo keeps the form, a real profile shows cards, a card opens its poster', async () => {
  const { page, errors, close } = await openApp({ width: 390, height: 844 });
  try {
    await page.waitForSelector('#view-home .pf-card', { state: 'attached' });
    assert.ok(await page.locator('#view-home .pf-card').count() > 0, 'no profile: Home shows trending films instead of an empty field');
    await page.click('[data-nav-target=foryou]');
    await page.fill('#recents-username-input', 'nobody');
    await page.click('#recents-connect-form button[type=submit]');
    await page.waitForSelector('#recents-status.is-error');
    assert.match(await page.innerText('#recents-status'), /No Letterboxd profile called @nobody/);
    assert.ok(await page.isVisible('#recents-username-input'), 'form stays open after a typo');

    await page.fill('#recents-username-input', '@testuser');
    await page.click('#recents-connect-form button[type=submit]');
    await page.waitForSelector('.recent-card');
    assert.equal(await page.locator('.recent-card').count(), 3);
    // With a profile set, Home's background shows the diary's posters (laid out when Home is shown).
    await page.click('[data-nav-target=home]');
    await page.waitForSelector('#home-poster-field .pf-card', { state: 'attached' });
    // The posters are decoration: they drift on their own, and tapping one opens nothing.
    const where = () => page.$eval('#home-poster-field .pf-card', (c) => c.style.transform);
    const before = await where();
    await page.waitForTimeout(800);
    assert.notEqual(await where(), before, 'floating posters drift');
    const box = await page.$eval('#home-poster-field .pf-card:not([style*="filter"])', (c) => c.getBoundingClientRect().toJSON()).catch(() => null);
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => document.body.dataset.view), 'home', 'tapping a floating poster does nothing');
    }
    await page.click('[data-nav-target=foryou]');
    assert.equal((await page.innerText('#recents-handle')).trim(), 'from @testuser');
    assert.equal(await page.evaluate(() => localStorage.getItem('posterboxd_letterboxd_profile')), 'testuser');
    assert.ok(await horizontalOverflow(page) <= 0, 'the recents row must scroll inside itself, not the page');

    await page.locator('.recent-card').first().click();
    await page.waitForSelector('#poster-canvas');
    await page.waitForTimeout(1000);
    await page.click('#editor-back-btn');
    await page.waitForSelector('#view-review:not(.hidden)');
    assert.equal(await page.inputValue('#rating-range'), '3.5');
    assert.equal((await page.innerText('#rating-locked-badge')).trim(), 'From Letterboxd');
    assert.equal(await page.inputValue('#input-review'), 'A short test review. It has two paragraphs.');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('iPhone Safari simulation (no ctx.filter): the filter fallback installs and blurred styles render', async () => {
  const { page, errors, close } = await openApp({ width: 390, height: 844 }, { safari: true });
  try {
    await searchAndOpenReview(page);
    await page.getByText('See Poster Designs').click();
    await page.waitForSelector('#poster-canvas');
    assert.equal(await page.evaluate(() => Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'filter')?.get?.toString().includes('current.get')), true, 'fallback installed');
    for (const style of ['glassplayer', 'spatial', 'glassstack', 'vippass', 'floatingticket', 'classic']) {
      await page.click(`.arch-select-btn[data-archetype="${style}"]`);
      await page.waitForTimeout(400);
    }
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
