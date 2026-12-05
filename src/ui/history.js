import { state } from '../state.js';
import { ARCHETYPE_NAMES } from '../constants.js';
import { loadCorsImage, extractDominantPalette } from '../services/media-assets.js';
import { getSavedHistory, saveHistoryArray } from '../services/storage.js';
import { renderPaletteSwatchesUI, renderAssetPickerStrips } from './assets.js';
import { captureTvBaseState, restoreTvSelectionFromHistory, syncReviewFormState } from './review-form.js';
import { syncDesignControlsUI } from './design-controls.js';
import { syncPosterElementChips, syncPunchlineFontChips } from './poster-elements.js';
import { showToast } from './toast.js';
import { switchView, updateHeaderHistoryVisibility, updateNavigationButtonsDisabledState } from './navigation.js';

export function renderHistoryListUI() {
  updateHeaderHistoryVisibility();
  const container = document.getElementById('history-list-container');
  if (!container) return;
  const history = getSavedHistory();
  if (history.length === 0) {
    container.innerHTML = `
      <div class="text-center py-10 text-gray-400 text-xs font-mono">
        No history saved yet. Search a movie or import a Letterboxd review to build your history!
      </div>
    `;
    return;
  }

  container.innerHTML = history.map((item, idx) => {
    const thumb = (item.posters && item.posters[0]) || '';
    const dateFormatted = new Date(item.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `
      <div class="bg-cardbg hover:bg-elevated border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3 transition">
        <button type="button" data-history-load="${idx}" class="flex-1 flex items-center gap-3 text-left min-w-0">
          ${thumb
            ? `<img src="${thumb}" alt="${item.title}" class="w-11 h-16 object-cover rounded-lg border border-white/10 shrink-0 bg-obsidian" />`
            : `<div class="w-11 h-16 rounded-lg bg-obsidian border border-white/10 shrink-0 flex items-center justify-center text-[10px] text-gray-500">Art</div>`
          }
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded ${item.isFromLetterboxd ? 'bg-lborange/20 text-lborange' : 'bg-lbgreen/15 text-lbgreen'} font-semibold">
                ${item.isFromLetterboxd ? 'Letterboxd' : (item.mediaType === 'tv' ? 'TV' : 'Movie')}
              </span>
              <span class="text-[11px] font-mono text-lbgreen font-bold">${Number(item.rating || 0).toFixed(1)} ★</span>
              <span class="text-[10px] font-mono text-gray-500 ml-auto">${dateFormatted}</span>
            </div>
            <div class="font-display font-bold text-sm text-white truncate mt-0.5">${item.title} ${item.year ? `<span class="text-xs font-mono text-gray-400 font-normal">(${item.year})</span>` : ''}</div>
            <div class="text-[11px] text-gray-400 truncate">${item.review || item.director || 'Tap to restore poster'}</div>
          </div>
        </button>
        <button type="button" data-history-delete="${idx}" title="Delete from History"
          class="w-8 h-8 rounded-lg bg-obsidian hover:bg-red-500/20 text-gray-400 hover:text-red-400 border border-white/10 flex items-center justify-center shrink-0 transition">
          <i class="fa-solid fa-xmark text-xs"></i>
        </button>
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-history-load]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const idx = parseInt(btn.dataset.historyLoad, 10);
      const item = getSavedHistory()[idx];
      if (!item) return;
      state.hasSelectedMedia = true;
      updateNavigationButtonsDisabledState();
      Object.assign(state, {
        mediaType: item.mediaType || 'movie',
        tmdbId: item.tmdbId || null,
        title: item.title || '',
        year: item.year || '',
        director: item.director || '',
        writer: item.writer || '',
        dop: item.dop || '',
        music: item.music || '',
        cast: item.cast || '',
        genre: item.genre || '',
        runtime: item.runtime || '',
        spine: item.spine || '#2026',
        episodeTitle: item.episodeTitle || '',
        seasonNumber: item.seasonNumber || '',
        episodeNumber: item.episodeNumber || '',
        rating: Number.isFinite(item.rating) ? item.rating : 0,
        isLiked: Boolean(item.isLiked),
        medium: item.medium || 'THEATER',
        watchedAt: item.watchedAt || '',
        username: item.username || state.username,
        watchedDate: item.watchedDate || state.watchedDate,
        review: item.review || '',
        detailedReview: item.detailedReview || '',
        detailedReviewCharacterLimit: item.detailedReviewCharacterLimit || state.detailedReviewCharacterLimit,
        detailedReviewCharacterLimits: item.detailedReviewCharacterLimits || state.detailedReviewCharacterLimits,
        showDetailedReview: item.showDetailedReview !== undefined ? item.showDetailedReview : true,
        isFromLetterboxd: Boolean(item.isFromLetterboxd),
        // Entries saved before v1.5.1 may hold a wrong rating, so they stay editable.
        isRatingLocked: Boolean(item.isRatingLocked),
        peoplePhotoUrls: item.peoplePhotoUrls || {},
        posterElements: item.posterElements || state.posterElements || {},
        accentColor: item.accentColor || null,
        punchlineFont: item.punchlineFont || state.punchlineFont || 'anton',
        frameStills: item.frameStills || [],
        letterboxdUrl: item.letterboxdUrl || '',
        showQrCode: Boolean(item.showQrCode),
        posterOffsetX: item.posterOffsetX || 0,
        posterOffsetY: item.posterOffsetY || 0,
        archetype: ARCHETYPE_NAMES[item.archetype] ? item.archetype : state.archetype, // a removed style (Marquee) falls back
        aspectRatio: item.aspectRatio || state.aspectRatio,
        backdropBrightness: item.backdropBrightness ?? state.backdropBrightness,
        backdropBlur: item.backdropBlur ?? state.backdropBlur,
        posterScale: item.posterScale ?? state.posterScale,
        fontScale: item.fontScale ?? state.fontScale,
        gradientOverlay: item.gradientOverlay !== undefined ? item.gradientOverlay : state.gradientOverlay,
        filmGrain: item.filmGrain !== undefined ? item.filmGrain : state.filmGrain,
        useLogoImage: item.useLogoImage !== undefined ? item.useLogoImage : state.useLogoImage,
        posters: item.posters || [],
        backdrops: item.backdrops || [],
        logos: item.logos || [],
        selectedPosterIndex: 0,
        selectedBackdropIndex: 0,
        selectedLogoIndex: 0
      });
      const selectedPosterIndex = item.selectedPosterUrl ? state.posters.indexOf(item.selectedPosterUrl) : -1;
      const selectedBackdropIndex = item.selectedBackdropUrl ? state.backdrops.indexOf(item.selectedBackdropUrl) : -1;
      const selectedLogoIndex = item.selectedLogoUrl ? state.logos.indexOf(item.selectedLogoUrl) : -1;
      state.selectedPosterIndex = selectedPosterIndex >= 0 ? selectedPosterIndex : 0;
      state.selectedBackdropIndex = selectedBackdropIndex >= 0 ? selectedBackdropIndex : ((state.backdrops && state.backdrops.length > 1) ? 1 : 0);
      state.selectedLogoIndex = selectedLogoIndex >= 0 ? selectedLogoIndex : 0;
      const [pImg, bImg, lImg] = await Promise.all([
        loadCorsImage(state.posters[state.selectedPosterIndex]),
        loadCorsImage(state.backdrops[state.selectedBackdropIndex]),
        loadCorsImage(state.logos[0])
      ]);
      state.posterImg = pImg;
      state.backdropImg = bImg;
      state.logoImg = lImg;
      if (pImg) {
        state.palette = extractDominantPalette(pImg, state.palette);
        renderPaletteSwatchesUI();
      }
      captureTvBaseState();
      if (item.baseSpine && state._baseTvDetails) state._baseTvDetails.spine = item.baseSpine;
      syncReviewFormState();
      syncDesignControlsUI();
      syncPosterElementChips();
      syncPunchlineFontChips();
      try { localStorage.setItem('posterboxd_poster_elements', JSON.stringify(state.posterElements || {})); } catch { /* private mode */ }
      renderAssetPickerStrips();
      await restoreTvSelectionFromHistory();
      switchView('preview');
      showToast(`Restored "${state.title}" from History`);
    });
  });

  container.querySelectorAll('[data-history-delete]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.historyDelete, 10);
      const history = getSavedHistory();
      history.splice(idx, 1);
      saveHistoryArray(history);
      renderHistoryListUI();
      showToast('Removed entry from History');
    });
  });
}

export function initHistory() {
  document.getElementById('clear-all-history-btn')?.addEventListener('click', () => {
    saveHistoryArray([]);
    renderHistoryListUI();
    showToast('Cleared all saved fetch history');
  });
}
