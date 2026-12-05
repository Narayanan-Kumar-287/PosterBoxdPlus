import { state } from './state.js';
import { installCanvasFilterFallback } from './rendering/canvas-filter-fallback.js';

// iPhone Safari has no canvas `ctx.filter`: add it before anything is drawn.
installCanvasFilterFallback();
import { initRenderRuntime } from './rendering/runtime.js';
import { loadDemoPreset, loadRegionalNowPlayingMovies } from './controllers/media.js';
import { tmdbFetch, detectBrowserRegion } from './services/tmdb.js';

/** Trending this week + now playing in the visitor's region, as poster-field entries. */
async function loadPopularFieldEntries() {
  const region = detectBrowserRegion();
  const [trending, nowPlaying] = await Promise.all([
    tmdbFetch('/trending/movie/week').catch(() => null),
    tmdbFetch('/movie/now_playing', { region: region.code, page: 1 }).catch(() => null)
  ]);
  const seen = new Set();
  return [...(trending?.results || []), ...(nowPlaying?.results || [])]
    .filter((movie) => movie?.poster_path && !seen.has(movie.id) && seen.add(movie.id))
    .map((movie) => ({
      fromTmdb: true,
      tmdbId: movie.id,
      title: movie.title,
      year: (movie.release_date || '').slice(0, 4),
      posterUrl: `https://image.tmdb.org/t/p/w342${movie.poster_path}`
    }));
}
import { renderHistoryListUI, initHistory } from './ui/history.js';
import { configureNavigation, initNavigation, switchView } from './ui/navigation.js';
import { initSearch } from './ui/search.js';
import { initRecents, recentsReady } from './ui/recents.js';
import { renderPosterField, isChristmasSeason } from './ui/poster-field.js';
import { initPosterElements, initAccentPicker, initPunchlineFont } from './ui/poster-elements.js';
import { initReviewForm } from './ui/review-form.js';
import { initAssetControls, initFramePicker } from './ui/assets.js';
import { initDesignControls } from './ui/design-controls.js';
import { initCanvasInteractions } from './ui/canvas-interactions.js';
import { initExportControls } from './ui/export-controls.js';
import { initPwaInstall } from './ui/pwa-install.js';
import { initWhatsNewMenu } from './ui/whats-new.js';
import { initEditor } from './ui/editor.js';

const SPLASH_MIN_MS = 900; // long enough for the P to punch its holes once
const splashShownAt = performance.now();

function setSplashProgress(pct, msg) {
  const bar = document.getElementById('splash-progress-bar');
  const text = document.getElementById('splash-status-message');
  if (bar) bar.style.transform = `scaleX(${pct / 100})`;
  if (text && msg) text.textContent = msg;
}

async function dismissSplashScreen() {
  const splash = document.getElementById('splash-screen');
  if (!splash) return;
  setSplashProgress(100, 'Ready');
  const wait = Math.max(250, SPLASH_MIN_MS - (performance.now() - splashShownAt));
  await new Promise((resolve) => setTimeout(resolve, wait));
  splash.classList.add('is-leaving');
  setTimeout(() => splash.remove(), 450);
}

async function bootstrap() {
  // Christmas edition (1 Dec to 6 Jan): the festive P on Home and falling snow (poster-field.js).
  if (isChristmasSeason()) {
    document.body.classList.add('is-xmas');
    document.querySelector('.home-mark-xmas')?.removeAttribute('hidden');
  }
  try {
    setSplashProgress(20, 'Initializing rendering engine...');
    initRenderRuntime();
    configureNavigation({ historyRenderer: renderHistoryListUI });
    initNavigation();
    initSearch();
    // Home's floating posters come from the Letterboxd diary (For you › Recents); rebuilt whenever
    // the profile is set, changed or refreshed.
    let posterFieldReady = Promise.resolve();
    // Home's field shows this week's trending and in-theaters films for everyone (with or without a
    // Letterboxd profile). They are decoration only.
    posterFieldReady = loadPopularFieldEntries().then((popular) => renderPosterField(document.getElementById('home-poster-field'), popular));

    initRecents();
    initHistory();
    initReviewForm();
    initAssetControls();
    initDesignControls();
    initPosterElements();
    initAccentPicker();
    initPunchlineFont();
    initFramePicker();
    initCanvasInteractions();
    initEditor({ onBack: () => switchView('review') });
    initExportControls();
    initPwaInstall();
    initWhatsNewMenu();

    setSplashProgress(45, 'Loading archival typography & fonts...');
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        // Canvas-only fonts are not used by the page, so `ready` alone would not load them.
        Promise.all(['400 48px "Anton"'].map((font) => document.fonts.load(font).catch(() => null)))
          .then(() => document.fonts.ready),
        new Promise((resolve) => setTimeout(resolve, 1500))
      ]);
    }

    loadRegionalNowPlayingMovies(); // For you › In theaters fills in by itself
    // A brief load: wait for the diary and the first posters of Home's background (at most 4.5s),
    // so Home appears complete instead of popping in.
    setSplashProgress(70, 'Loading your diary');
    await Promise.race([
      Promise.all([recentsReady, posterFieldReady]),
      new Promise((resolve) => setTimeout(resolve, 4500))
    ]);
  } catch (error) {
    console.error('PosterBoxd startup recovered from an initialization error:', error);
    setSplashProgress(90, 'Starting with limited network features...');
  } finally {
    setSplashProgress(95, 'Finalizing PosterBoxd interface...');
    switchView('home');
    await dismissSplashScreen();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
