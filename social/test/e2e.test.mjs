// End-to-end test against a running `wrangler dev` (local D1):
//   cd social && npm run db:migrate:local && npx wrangler dev --port 8787 &
//   npm run db:reset-limits:local   # sign-ups are limited to 5 per IP per hour
//   SOCIAL_URL=http://127.0.0.1:8787 npm run test:e2e
// Drives the studio → Post → sign up → community flow in Chromium. TMDB answers and
// artwork are stubbed so the run never depends on outside data. Sandboxes without internet can
// pass PB_TEST_EXTRA_ROUTES (see tests/ui/mobile-smoke.test.mjs) to serve the CDN files locally.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = (process.env.SOCIAL_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
const SHOTS = process.env.SOCIAL_SCREENSHOTS || '';
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const MOVIE = { id: 4242, title: 'Test Film', release_date: '2026-03-20', poster_path: '/p.png', backdrop_path: '/b.png', vote_average: 7.6, runtime: 120, genres: [{ name: 'Drama' }], overview: 'A film.' };

function tmdb(path) {
  if (path.endsWith('/now_playing') || path.startsWith('/search/movie')) return { results: [MOVIE] };
  if (path.startsWith('/search/tv')) return { results: [] };
  if (path.endsWith('/credits')) return { cast: [{ name: 'Actor One' }], crew: [{ name: 'Dee Rector', job: 'Director' }] };
  if (path.endsWith('/images')) return { posters: [{ file_path: '/p.png' }], backdrops: [{ file_path: '/b.png' }], logos: [] };
  if (path.endsWith('/watch/providers') || path.endsWith('/release_dates')) return { results: path.endsWith('/watch/providers') ? {} : [] };
  return MOVIE;
}

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function newPage(viewport) {
  const mobile = viewport.width < 1024;
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block', deviceScaleFactor: SHOTS ? 2 : 1 });
  if (process.env.PB_TEST_EXTRA_ROUTES) await (await import(process.env.PB_TEST_EXTRA_ROUTES)).default(context);
  await context.route(/\/api\/tmdb\//, (route) => route.fulfill({ json: tmdb(new URL(route.request().url()).pathname.split('/api/tmdb')[1]) }));
  await context.route(/image\.tmdb\.org|ltrbxd\.com|themoviedb\.org\/assets/, (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
  await context.route(/microlink|jina|cors\.dev|tyxc|allorigins|codetabs|herokuapp/, (route) => route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return { context, page, errors };
}

const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }) : null);

test('studio → sign up → post → like and comment in the community', async () => {
  const handle = `tester${Date.now().toString(36)}`;
  const { context, page, errors } = await newPage({ width: 390, height: 844 });
  try {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3500); // splash
    assert.ok(await page.isVisible('#header-community-link'), 'Community link shows when served by the social Worker');

    await page.fill('#home-search-input', 'test');
    await page.keyboard.press('Enter');
    await page.getByText('Test Film (2026)').first().click();
    await page.waitForSelector('#view-review:not(.hidden)');
    await page.$eval('#rating-range', (el) => { el.value = '4.5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.fill('#input-review', 'Quiet, patient and great.');
    await page.getByText('See Poster Designs').click();
    await page.waitForSelector('#post-poster-btn:not(.hidden)');
    await page.waitForTimeout(800);

    // Not signed in yet: Post opens the sign-up dialog first.
    await page.click('#post-poster-btn');
    await page.getByText('New here? Create an account').click();
    await page.fill('input[name=handle]', handle);
    await page.fill('input[name=displayName]', 'Test Person');
    await page.fill('input[name=email]', `${handle}@example.com`);
    await page.fill('input[name=password]', 'correct horse battery');
    await shot(page, '1-signup');
    await page.getByRole('button', { name: 'Create account' }).click();

    await page.getByRole('dialog', { name: 'Post to Community' }).waitFor();
    await page.fill('textarea[aria-label=Caption]', 'My first <b>poster</b> on here');
    await shot(page, '2-post-dialog');
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await page.getByText('Posted to Community').waitFor();
    await page.getByRole('link', { name: 'View' }).click();

    // Post page: the poster, caption as plain text, the film line with its rating.
    await page.waitForSelector('.pbx-detail img');
    assert.equal(await page.textContent('.pbx-detail p.text-sm'), 'My first <b>poster</b> on here');
    assert.ok((await page.textContent('.pbx-detail')).includes('Test Film (2026)'));
    assert.ok((await page.textContent('.pbx-detail')).includes('★★★★½'));
    const imageOk = await page.waitForFunction(() => {
      const img = document.querySelector('.pbx-detail img');
      return img && img.complete && img.naturalWidth > 100;
    }, null, { timeout: 10000 }).then(() => true, () => false);
    assert.ok(imageOk, 'poster is drawn from its recipe');
    assert.ok((await page.getAttribute('.pbx-detail img', 'src')).startsWith('blob:'), 'post page shows the drawn recipe, not a stored image');
    const stored = await page.evaluate(async () => (await (await fetch(`/api/posts/${location.hash.split('/p/')[1]}`)).json()).post);
    assert.equal(stored.imageUrl, null, 'no image is stored for a recipe post');
    assert.equal(stored.recipe.title, 'Test Film');
    assert.ok(JSON.stringify(stored.recipe).length < 24 * 1024, 'recipe stays small');

    // The Worker refuses recipes whose images point anywhere but TMDB or Letterboxd.
    const refused = await page.evaluate(async (recipe) => {
      const response = await fetch('/api/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipe, meta: {} }) });
      return { status: response.status, error: (await response.json()).error };
    }, { ...stored.recipe, posterUrl: 'https://evil.example/track.png' });
    assert.equal(refused.status, 400);
    assert.match(refused.error, /posterUrl/);

    await page.getByRole('button', { name: 'Like' }).click();
    await page.getByRole('button', { name: 'Unlike' }).waitFor();
    await page.fill('textarea[aria-label=Comment]', '<img src=x onerror=alert(1)> nice');
    await page.locator('form').filter({ has: page.locator('textarea[aria-label=Comment]') }).getByRole('button', { name: 'Post' }).click();
    await page.getByText('<img src=x onerror=alert(1)> nice').waitFor();
    await shot(page, '3-post-page');

    // Feed shows it; film page groups it under the TMDB id.
    await page.goto(`${BASE}/community.html#/`);
    await page.waitForSelector('.pbx-card');
    assert.ok((await page.textContent('.pbx-grid')).includes(`@${handle}`));
    await page.waitForFunction(() => document.querySelector('.pbx-card img')?.src.startsWith('blob:'), null, { timeout: 15000 });
    await shot(page, '4-feed-mobile');
    await page.goto(`${BASE}/community.html#/film/movie/4242`);
    await page.waitForSelector('.pbx-card');
    assert.equal(await page.textContent('h1'), 'Test Film (2026)');

    await page.goto(`${BASE}/community.html#/u/${handle}`);
    await page.waitForSelector('.pbx-profile');
    assert.ok((await page.textContent('.pbx-profile')).includes('1 posters'));
    await shot(page, '5-profile');

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'community page scrolls sideways at 390px');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('desktop feed lays out in a grid', async () => {
  const { context, page, errors } = await newPage({ width: 1440, height: 900 });
  try {
    await page.goto(`${BASE}/community.html#/`);
    await page.waitForSelector('.pbx-card');
    await page.waitForFunction(() => !document.querySelector('.pbx-card img.pbx-drawing'), null, { timeout: 30000 });
    const onScreen = await page.evaluate(() => Array.from(document.querySelectorAll('.pbx-card img'))
      .filter((img) => img.getBoundingClientRect().top < innerHeight)
      .map((img) => img.complete && img.naturalWidth > 1));
    assert.ok(onScreen.length > 0 && onScreen.every(Boolean), 'every poster on screen is drawn');
    await shot(page, '6-feed-desktop');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});
