import { state } from '../state.js';
import { tmdbFetch, detectBrowserRegion } from '../services/tmdb.js';
import { REGION_LANGUAGES, splitQueryYear, rankSearchResults } from '../services/search-rank.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
import { fetchLetterboxdReview } from '../services/letterboxd.js';
import { loadDemoPreset, loadTmdbMediaDetails } from '../controllers/media.js';
import { applyLetterboxdReviewData } from '../controllers/letterboxd-import.js';

function setStudioLoading(visible, message = 'Loading artwork, credits & poster studio...') {
  const overlay = document.getElementById('studio-loading-overlay');
  const messageEl = document.getElementById('studio-loading-message');
  if (!overlay) return;
  if (messageEl) messageEl.textContent = message;
  overlay.classList.toggle('hidden', !visible);
  overlay.classList.toggle('flex', visible);
}

async function resolvePosterPreview(reviewData) {
  if (reviewData?.posterImg && !reviewData.posterImg.includes('empty-poster')) return reviewData.posterImg;
  if (!reviewData?.movieTitle) return '';
  try {
    const response = await tmdbFetch('/search/movie', {
      query: reviewData.movieTitle,
      year: String(reviewData.releaseYear || '').slice(0, 4)
    });
    const hit = response.results?.[0];
    return hit?.poster_path ? `https://image.tmdb.org/t/p/w185${hit.poster_path}` : '';
  } catch (error) { return ''; }
}

const languageName = (() => {
  let names = null;
  try { names = new Intl.DisplayNames(['en'], { type: 'language' }); } catch { /* old browsers */ }
  return (code) => { try { return code && names ? names.of(code) : ''; } catch { return ''; } };
})();

export async function openLoadedPosterStudio(loadTask) {
  setStudioLoading(true);
  try {
    const result = await loadTask();
    if (result !== false && result?.ok !== false) {
      document.getElementById('proceed-to-preview-btn')?.click();
    }
  } finally {
    setStudioLoading(false);
  }
}

export function initSearch() {
  const homeInput = document.getElementById('home-search-input');
  const homeResults = document.getElementById('home-search-results');
  const headerInput = document.getElementById('header-search-input');
  const headerResults = document.getElementById('header-search-results');

  // Reusable search function for both Home Search and Header Search (Supports Letterboxd URLs, Raw JSON, and TMDB Search)
  const runLiveSearch = async (inputEl, resultsEl) => {
    const q = inputEl.value.trim();
    if (!q) {
      inputEl.focus();
      return;
    }

    // 1. Check if user pasted raw Letterboxd JSON output directly
    if (q.startsWith('{') && q.endsWith('}')) {
      try {
        const parsedJson = JSON.parse(q);
        if (parsedJson.movie || parsedJson.review || parsedJson.url || parsedJson.movieTitle) {
          const mTitle = parsedJson.movie?.title || parsedJson.movieTitle || 'Review Film';
          const mYear = parsedJson.movie?.year || parsedJson.releaseYear || '';
          const mUser = parsedJson.reviewer?.name || parsedJson.reviewer || 'user';
          const mRating = parsedJson.review?.ratingStars || parsedJson.rating || '';
           const mText = (parsedJson.review?.paragraphs?.[0] || parsedJson.review || 'Letterboxd review import').substring(0, 110);
           const mPoster = parsedJson.movie?.posterUrl || parsedJson.posterImg || '';

          resultsEl.classList.remove('hidden');
          resultsEl.innerHTML = `
            <div class="p-1 space-y-1">
              <div class="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-lbgreen flex items-center justify-between">
                <span class="flex items-center gap-1.5"><i class="fa-solid fa-square-check"></i> Letterboxd JSON Found</span>
                <span class="text-[9px] text-gray-400 font-mono">1 Match</span>
              </div>
              <button type="button" id="select-lb-json-hit"
                class="w-full flex items-center gap-3 p-2.5 rounded-xl bg-cardbg hover:bg-elevated border border-lbgreen/30 text-left transition group">
                ${mPoster ? `<img src="${mPoster}" class="w-10 h-14 object-cover rounded shrink-0 shadow" />` : `<div class="w-10 h-14 bg-obsidian border border-white/10 rounded flex items-center justify-center shrink-0 text-lbgreen"><i class="fa-solid fa-code text-base"></i></div>`}
                <div class="flex-1 min-w-0">
                  <div class="text-xs font-bold text-white flex items-center gap-2 truncate">
                    <span class="truncate">${mTitle} ${mYear ? `(${mYear})` : ''}</span>
                    ${mRating ? `<span class="text-amber-400 font-mono text-[11px] shrink-0 font-normal">★ ${mRating}</span>` : ''}
                  </div>
                  <div class="text-[11px] text-gray-300 truncate mt-0.5">
                    <span class="text-lbblue font-semibold">@${mUser}</span>: "${mText}"
                  </div>
                  <div class="text-[10px] text-lbgreen font-mono mt-1 flex items-center gap-1 group-hover:underline">
                    <i class="fa-solid fa-wand-magic-sparkles text-[9px]" aria-hidden="true"></i> Tap to build poster
                  </div>
                </div>
              </button>
            </div>
          `;
          document.getElementById('select-lb-json-hit')?.addEventListener('click', async () => {
            resultsEl.classList.add('hidden');
             await applyLetterboxdReviewData(parsedJson);
          });
          return;
        }
      } catch (e) {}
    }

    // 2. Check if user pasted a Letterboxd URL
    const lbUrlMatch = q.match(/https?:\/\/(?:www\.)?(?:letterboxd\.com|boxd\.it)\/[^\s]+/i);
    if (lbUrlMatch) {
      const reviewUrl = lbUrlMatch[0];
      const banner = document.getElementById('lb-fetch-status-banner');
      const statusText = document.getElementById('lb-fetch-status-text');
      if (banner) {
        banner.classList.remove('hidden');
        banner.classList.add('inline-flex');
      }
      if (statusText) statusText.textContent = 'Fetching Letterboxd review page...';
      resultsEl.classList.remove('hidden');
      resultsEl.innerHTML = `<div class="text-xs font-mono text-lbblue py-3 flex items-center justify-center gap-2" role="status"><span class="pb-loader" aria-hidden="true"><span></span><span></span><span></span></span>Fetching Letterboxd review...</div>`;

      let reviewData = await fetchLetterboxdReview(reviewUrl);
      if (!reviewData || !reviewData.movieTitle) {
        // Fallback: Extract username & film slug from the URL itself so it still works even if CORS proxies are rate-limited
        try {
          const u = new URL(reviewUrl);
          const parts = u.pathname.split('/').filter(Boolean);
          const filmIdx = parts.indexOf('film');
          const slug = filmIdx !== -1 ? parts[filmIdx + 1] : '';
          const user = filmIdx > 0 ? parts[0] : '';
          if (slug) {
            const yearInSlug = slug.match(/-(\d{4})$/);
            const cleanSlugTitle = slug.replace(/-(\d{4})$/, '').replace(/-/g, ' ');
            reviewData = {
              url: reviewUrl,
              movieTitle: cleanSlugTitle,
              releaseYear: yearInSlug ? yearInSlug[1] : '',
              reviewer: user,
              // The page could not be read, so the rating is unknown. Never carry over the previous poster's rating.
              rating: 0,
              ratingFound: false,
              reviewLines: []
            };
          }
        } catch (err) {}
      }

      if (banner) {
        banner.classList.add('hidden');
        banner.classList.remove('inline-flex');
      }

      if (reviewData && reviewData.movieTitle) {
        const starStr = reviewData.rating ? '★ ' + Number(reviewData.rating).toFixed(1) : '';
        const excerpt = (reviewData.reviewLines && reviewData.reviewLines.length > 0)
          ? reviewData.reviewLines[0].substring(0, 110)
          : (reviewData.review ? reviewData.review.substring(0, 110) : 'Tap to import review & generate poster');
         const posterSrc = await resolvePosterPreview(reviewData);

        resultsEl.innerHTML = `
          <div class="p-1 space-y-1">
            <div class="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-lbgreen flex items-center justify-between">
              <span class="flex items-center gap-1.5"><i class="fa-solid fa-square-check"></i> Letterboxd Review Found</span>
              <span class="text-[9px] text-gray-400 font-mono">1 Match</span>
            </div>
            <button type="button" id="select-lb-review-hit"
              class="w-full flex items-center gap-3 p-2.5 rounded-xl bg-cardbg hover:bg-elevated border border-lbgreen/30 text-left transition group">
              ${posterSrc ? `<img src="${posterSrc}" class="w-10 h-14 object-cover rounded shrink-0 shadow" />` : `<div class="w-10 h-14 bg-obsidian border border-white/10 rounded flex items-center justify-center shrink-0 text-lbgreen"><i class="fa-solid fa-film text-base"></i></div>`}
              <div class="flex-1 min-w-0">
                <div class="text-xs font-bold text-white flex items-center gap-2 truncate">
                  <span class="truncate">${reviewData.movieTitle} ${reviewData.releaseYear ? `(${reviewData.releaseYear})` : ''}</span>
                  ${starStr ? `<span class="text-amber-400 font-mono text-[11px] shrink-0 font-normal">${starStr}</span>` : ''}
                </div>
                <div class="text-[11px] text-gray-300 truncate mt-0.5">
                  <span class="text-lbblue font-semibold">@${reviewData.reviewer || 'user'}</span>: "${excerpt}"
                </div>
                <div class="text-[10px] text-lbgreen font-mono mt-1 flex items-center gap-1 group-hover:underline">
                  <i class="fa-solid fa-wand-magic-sparkles text-[9px]" aria-hidden="true"></i> Tap to build poster
                </div>
              </div>
            </button>
          </div>
        `;

        document.getElementById('select-lb-review-hit')?.addEventListener('click', async () => {
          resultsEl.classList.add('hidden');
          await openLoadedPosterStudio(() => applyLetterboxdReviewData(reviewData));
        });
        return;
      } else {
        resultsEl.innerHTML = `<div class="text-xs text-red-400 p-3">Could not load Letterboxd review from that URL. Please try again.</div>`;
        return;
      }
    }

    // 3. TMDB Search through the hosted edge proxy.
    resultsEl.classList.remove('hidden');
    resultsEl.innerHTML = `<div class="text-xs font-mono text-gray-400 py-3 flex items-center justify-center gap-2" role="status"><span class="pb-loader" aria-hidden="true"><span></span><span></span><span></span></span>Searching TMDB...</div>`;

    const searchId = (resultsEl.dataset.searchId = String(Number(resultsEl.dataset.searchId || 0) + 1));
    try {
      // Search what was typed. If it ends in a year ("Dude 2025"), also search the title alone for
      // that year; a title that really ends in a number ("Wonder Woman 1984") still matches the first.
      const { text, year } = splitQueryYear(q);
      const [movies, tvShows, moviesInYear, showsInYear] = await Promise.all([
        tmdbFetch('/search/movie', { query: q }),
        tmdbFetch('/search/tv', { query: q }),
        year ? tmdbFetch('/search/movie', { query: text, year }).catch(() => null) : null,
        year ? tmdbFetch('/search/tv', { query: text, first_air_date_year: year }).catch(() => null) : null
      ]);
      const mergeUnique = (...lists) => {
        const seen = new Set();
        return lists.flatMap((list) => list?.results || []).filter((item) => !seen.has(item.id) && seen.add(item.id));
      };
      const languages = REGION_LANGUAGES[detectBrowserRegion().code] || [];
      (navigator.languages || []).forEach((tag) => { const base = String(tag).slice(0, 2).toLowerCase(); if (base && base !== 'en' && !languages.includes(base)) languages.push(base); });
      const combined = rankSearchResults(mergeUnique(moviesInYear, movies), mergeUnique(showsInYear, tvShows), year ? text : q, { year, languages, typed: q }).slice(0, 10);
      if (resultsEl.dataset.searchId !== searchId) return; // a newer search has started; don't overwrite it

      if (combined.length === 0) {
        resultsEl.innerHTML = `<div class="text-xs text-gray-400 p-3">No results found for "${escapeHtml(q)}".</div>`;
        return;
      }

      resultsEl.innerHTML = `<div class="search-results-head"><span>${combined.length} result${combined.length === 1 ? '' : 's'}</span><button type="button" class="search-results-close" aria-label="Close results"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>` + combined.map(item => {
        const title = item.title || item.name;
        const year = (item.release_date || item.first_air_date || '').substring(0, 4) || '—';
        const poster = item.poster_path ? `https://image.tmdb.org/t/p/w185${item.poster_path}` : '';
        return `
          <button type="button" data-sel-id="${item.id}" data-sel-type="${item.media_type}"
            class="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-elevated text-left transition">
            ${poster ? `<img src="${poster}" class="w-9 h-13 object-cover rounded shrink-0" />` : `<div class="w-9 h-13 bg-obsidian rounded shrink-0"></div>`}
            <div class="flex-1 min-w-0">
              <div class="text-xs font-bold text-white truncate">${escapeHtml(title)} (${year})</div>
              <div class="text-[11px] text-gray-400 truncate">${item.media_type === 'tv' ? 'TV Series' : 'Movie'}${item.original_language && item.original_language !== 'en' && languageName(item.original_language) ? ` · ${escapeHtml(languageName(item.original_language))}` : ''} · ${escapeHtml(item.overview || 'Tap to select')}</div>
            </div>
          </button>
        `;
      }).join('');

      resultsEl.querySelectorAll('[data-sel-id]').forEach(btn => {
        btn.addEventListener('click', async () => {
          resultsEl.classList.add('hidden');
           await loadTmdbMediaDetails(btn.dataset.selId, btn.dataset.selType);
        });
      });
    } catch (err) {
      if (resultsEl.dataset.searchId === searchId) resultsEl.innerHTML = `<div class="text-xs text-red-400 p-3">Couldn't search right now. Check your connection and try again.</div>`;
    }
  };

  homeInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); runLiveSearch(homeInput, homeResults); }
  });
  document.getElementById('home-search-submit-btn')?.addEventListener('click', () => {
    runLiveSearch(homeInput, homeResults);
  });

  headerInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); runLiveSearch(headerInput, headerResults); }
  });
  document.getElementById('header-search-btn')?.addEventListener('click', () => {
    runLiveSearch(headerInput, headerResults);
  });

  // Close the results: tapping outside the search box (Home is all one view, so this used to check
  // the whole page and never closed), the × in the results, or Escape.
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#header-search-container')) headerResults?.classList.add('hidden');
    if (!e.target.closest('.home-search-block')) homeResults?.classList.add('hidden');
    const close = e.target.closest('.search-results-close');
    if (close) close.closest('#home-search-results, #header-search-results')?.classList.add('hidden');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    homeResults?.classList.add('hidden');
    headerResults?.classList.add('hidden');
  });
  // Clear (×) inside the search box, shown while it has text.
  const clearBtn = document.getElementById('home-search-clear');
  const syncClear = () => clearBtn?.classList.toggle('hidden', !homeInput?.value);
  homeInput?.addEventListener('input', syncClear);
  clearBtn?.addEventListener('click', () => {
    homeInput.value = '';
    homeResults?.classList.add('hidden');
    syncClear();
    homeInput.focus();
  });
  // Coming back to a search you already ran: show its results again.
  homeInput?.addEventListener('focus', () => {
    if (homeInput.value.trim() && homeResults?.querySelector('[data-sel-id]')) homeResults.classList.remove('hidden');
  });

  // Search mode on Home: while typing (keyboard up) or while results are open, the P fades away and
  // the search box glides to the top, so neither it nor the results end up behind the keyboard.
  // The move is animated from where the box was (FLIP), and leaving waits for the keyboard to close,
  // so the box travels once, smoothly, instead of jumping as the screen resizes.
  let typing = false;
  let mode = false;
  let exitTimer = 0;
  const searchBlock = document.querySelector('#view-home .home-search-block');
  const glide = (change) => {
    if (!searchBlock || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return; }
    const before = searchBlock.getBoundingClientRect().top;
    change();
    const delta = before - searchBlock.getBoundingClientRect().top;
    if (Math.abs(delta) < 1) return;
    searchBlock.style.transition = 'none';
    searchBlock.style.transform = `translateY(${delta}px)`;
    searchBlock.getBoundingClientRect(); // apply the start position before animating
    searchBlock.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
    searchBlock.style.transform = '';
  };
  // iPhone: Safari does not shrink the page for the keyboard; it scrolls the page up to keep the
  // tapped box in view. The search box then moves to the top of a page that has been scrolled off
  // screen and vanishes. While searching, undo that scroll and pin the box to the top of what is
  // actually visible (visualViewport.offsetTop), following it as the keyboard animates.
  const pinToVisibleTop = () => {
    const vv = window.visualViewport;
    if (!mode) { document.documentElement.style.removeProperty('--vv-top'); return; }
    if (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop) {
      window.scrollTo(0, 0);
      document.body.scrollTop = 0;
    }
    document.documentElement.style.setProperty('--vv-top', `${Math.max(0, Math.round(vv?.offsetTop || 0))}px`);
  };
  const fitResults = () => {
    pinToVisibleTop();
    const vv = window.visualViewport;
    if (!homeResults) return;
    if (mode && vv) {
      const top = homeResults.getBoundingClientRect().top;
      homeResults.style.maxHeight = `${Math.max(160, vv.height + vv.offsetTop - top - 12)}px`;
    } else {
      homeResults.style.maxHeight = '';
    }
  };
  const syncSearchMode = () => {
    const want = typing || Boolean(homeResults && !homeResults.classList.contains('hidden'));
    document.body.classList.toggle('is-typing', typing);
    clearTimeout(exitTimer);
    if (want && !mode) {
      mode = true;
      glide(() => document.body.classList.add('is-searching'));
    } else if (!want && mode) {
      // Let the keyboard finish closing (the screen grows back), then glide back to the centre once.
      exitTimer = setTimeout(() => {
        if (typing || (homeResults && !homeResults.classList.contains('hidden'))) return;
        mode = false;
        glide(() => document.body.classList.remove('is-searching'));
        fitResults();
      }, 280);
    }
    fitResults();
  };
  homeInput?.addEventListener('focus', () => {
    typing = true;
    syncSearchMode();
    // Safari scrolls in steps while the keyboard slides up: re-pin a few times.
    [50, 150, 300, 500, 800].forEach((ms) => setTimeout(fitResults, ms));
  });
  homeInput?.addEventListener('blur', () => { typing = false; setTimeout(syncSearchMode, 60); });
  if (homeResults) new MutationObserver(syncSearchMode).observe(homeResults, { attributes: true, attributeFilter: ['class'] });
  window.visualViewport?.addEventListener('resize', fitResults);
  window.visualViewport?.addEventListener('scroll', fitResults);
  window.addEventListener('scroll', () => { if (mode) pinToVisibleTop(); }, { passive: true });

  document.querySelectorAll('.demo-chip').forEach(btn => {
    btn.addEventListener('click', () => loadDemoPreset(btn.dataset.demo, true));
  });
}
