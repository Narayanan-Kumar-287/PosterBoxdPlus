import { state } from '../state.js';
import {
  ARCHETYPE_NAMES,
  ARCHETYPE_KEYS,
  DEFAULT_DETAILED_REVIEW_CHARACTER_LIMIT,
  getDefaultDetailedReviewCharacterLimit,
  getReviewCharacterLimit,
  MAX_DETAILED_REVIEW_CHARACTER_LIMIT
} from '../constants.js';
import { scheduleCanvasRender } from '../rendering/canvas-renderer.js';
import { recordCurrentFetchToHistory } from '../services/storage.js';
import { showToast } from './toast.js';
import { applyStyleLook, rememberStyleLook, resetStyleLook, STYLE_LOOK_KEYS } from './style-looks.js';

const MOVIE_ONLY_ARCHETYPES = new Set(['ticket', 'marquee']);
const DETAILED_REVIEW_LIMITS_STORAGE_KEY = 'posterboxd_detailed_review_limits_v2';

function clampDetailedReviewLimit(value, archetype = state.archetype) {
  const fallback = getDefaultDetailedReviewCharacterLimit(archetype) || DEFAULT_DETAILED_REVIEW_CHARACTER_LIMIT;
  return Math.min(
    MAX_DETAILED_REVIEW_CHARACTER_LIMIT,
    Math.max(1, Number(value) || fallback)
  );
}

function getDetailedReviewLimitForArchetype(archetype) {
  const saved = state.detailedReviewCharacterLimits?.[archetype];
  return clampDetailedReviewLimit(saved || getDefaultDetailedReviewCharacterLimit(archetype), archetype);
}

function persistDetailedReviewLimits() {
  localStorage.setItem(DETAILED_REVIEW_LIMITS_STORAGE_KEY, JSON.stringify(state.detailedReviewCharacterLimits || {}));
}

export function syncArchetypeUI() {
  const isTv = state.mediaType === 'tv';
  if (isTv && MOVIE_ONLY_ARCHETYPES.has(state.archetype)) state.archetype = 'classic';
  state.detailedReviewCharacterLimit = getDetailedReviewLimitForArchetype(state.archetype);

  document.querySelectorAll('.arch-select-btn').forEach((button) => {
    const hidden = isTv && button.dataset.movieOnly === 'true';
    const active = button.dataset.archetype === state.archetype;
    button.classList.toggle('hidden', hidden);
    button.disabled = hidden;
    button.setAttribute('aria-hidden', String(hidden));
    button.classList.toggle('active', active);
    button.classList.toggle('bg-lbgreen', active);
    button.classList.toggle('text-obsidian', active);
    button.classList.toggle('bg-slatepanel', !active);
    button.classList.toggle('text-gray-300', !active);
    button.classList.toggle('border-lbgreen/30', active);
    button.classList.toggle('border-white/10', !active);
  });

  const currentName = document.getElementById('current-archetype-name');
  if (currentName) currentName.textContent = ARCHETYPE_NAMES[state.archetype];
  const reviewInput = document.getElementById('input-review');
  const reviewLimit = getReviewCharacterLimit(state.archetype);
  if (reviewInput) reviewInput.maxLength = reviewLimit;
  const reviewCount = document.getElementById('review-char-count');
  if (reviewCount) reviewCount.textContent = `${state.review.length} / ${reviewLimit}`;

  const detailedReviewCount = document.getElementById('detailed-review-char-count');
  if (detailedReviewCount) detailedReviewCount.textContent = `${(state.detailedReview || '').length} chars`;

  const marqueeModeRow = document.getElementById('marquee-mode-selector-row');
  if (marqueeModeRow) {
    const isMarquee = state.archetype === 'marquee';
    marqueeModeRow.classList.toggle('hidden', !isMarquee);
    marqueeModeRow.classList.toggle('flex', isMarquee);

    const activeMode = state.marqueeTitleMode || 'bulb';
    document.querySelectorAll('.marquee-mode-btn').forEach((btn) => {
      const active = btn.dataset.marqueeMode === activeMode;
      btn.classList.toggle('bg-amber-400/20', active);
      btn.classList.toggle('text-amber-300', active);
      btn.classList.toggle('font-bold', active);
      btn.classList.toggle('border', active);
      btn.classList.toggle('border-amber-400/30', active);
      btn.classList.toggle('text-gray-400', !active);
      btn.classList.toggle('font-normal', !active);
    });
  }
}

export function syncFooterChipsUI() {
  const cfg = state.footerItems || { username: true, posterboxd: true, letterboxd: true, venue: true };
  const labels = {
    username: '@Username',
    posterboxd: 'PosterBoxd',
    letterboxd: 'Letterboxd',
    venue: 'Venue / Logged'
  };
  document.querySelectorAll('.footer-chip').forEach((chip) => {
    const key = chip.dataset.footerElement;
    const active = Boolean(cfg[key]);
    chip.classList.toggle('bg-lbgreen/15', active);
    chip.classList.toggle('text-lbgreen', active);
    chip.classList.toggle('border-lbgreen/40', active);
    chip.classList.toggle('font-semibold', active);
    chip.classList.toggle('bg-cardbg', !active);
    chip.classList.toggle('text-gray-400', !active);
    chip.classList.toggle('border-white/10', !active);
    chip.classList.toggle('font-normal', !active);
    chip.classList.toggle('opacity-60', !active);

    chip.innerHTML = active
      ? `<i class="fa-solid fa-check text-[9px]"></i> ${labels[key] || key}`
      : `${labels[key] || key}`;
  });
}

export function syncDesignControlsUI() {
  syncArchetypeUI();
  syncFooterChipsUI();

  // Disable X-Y axis correction if no image artwork is available
  const hasArtwork = Boolean(state.posterImg || state.backdropImg);
  const xSlider = document.getElementById('slider-poster-offset-x');
  const ySlider = document.getElementById('slider-poster-offset-y');
  const resetOffsetsBtn = document.getElementById('reset-photo-offsets-btn');
  const cropContainer = document.getElementById('photo-crop-container');
  if (xSlider) xSlider.disabled = !hasArtwork;
  if (ySlider) ySlider.disabled = !hasArtwork;
  if (resetOffsetsBtn) resetOffsetsBtn.disabled = !hasArtwork;
  if (cropContainer) {
    cropContainer.classList.toggle('opacity-40', !hasArtwork);
    cropContainer.classList.toggle('pointer-events-none', !hasArtwork);
  }

  document.querySelectorAll('.ratio-pill').forEach((button) => {
    const active = button.dataset.ratio === state.aspectRatio;
    button.classList.toggle('active', active);
    button.classList.toggle('bg-lbgreen', active);
    button.classList.toggle('text-obsidian', active);
    button.classList.toggle('text-gray-300', !active);
  });

  const safeZoneBtn = document.getElementById('toggle-safe-zone-btn');
  if (safeZoneBtn) {
    safeZoneBtn.classList.toggle('bg-pink-500/20', Boolean(state.showSafeZoneGuide));
    safeZoneBtn.classList.toggle('text-pink-300', Boolean(state.showSafeZoneGuide));
    safeZoneBtn.classList.toggle('border-pink-500/40', Boolean(state.showSafeZoneGuide));
    safeZoneBtn.classList.toggle('text-gray-400', !state.showSafeZoneGuide);
  }

  const sliderState = [
    ['slider-brightness', 'val-brightness', state.backdropBrightness, (value) => `${value}%`],
    ['slider-blur', 'val-blur', state.backdropBlur, (value) => `${value}px`],
    ['slider-poster-scale', 'val-poster-scale', state.posterScale, (value) => `${value.toFixed(2)}x`],
    ['slider-font-scale', 'val-font-scale', state.fontScale, (value) => `${value.toFixed(2)}x`],
    ['slider-poster-offset-x', 'val-poster-offset-x', state.posterOffsetX, (value) => `${value > 0 ? `+${value}` : value}%`],
    ['slider-poster-offset-y', 'val-poster-offset-y', state.posterOffsetY, (value) => `${value > 0 ? `+${value}` : value}%`]
  ];
  sliderState.forEach(([sliderId, valueId, value, formatValue]) => {
    const slider = document.getElementById(sliderId);
    const label = document.getElementById(valueId);
    if (slider) slider.value = value;
    if (label) label.textContent = formatValue(Number(value));
  });
  const detailedReviewLimitInput = document.getElementById('input-detailed-review-limit');
  if (detailedReviewLimitInput) detailedReviewLimitInput.value = state.detailedReviewCharacterLimit;

  const checkboxState = [
    ['chk-gradient', state.gradientOverlay],
    ['chk-grain', state.filmGrain],
    ['chk-qrcode', state.showQrCode],
    ['toggle-use-logo', state.useLogoImage]
  ];
  checkboxState.forEach(([id, checked]) => {
    const checkbox = document.getElementById(id);
    if (checkbox) checkbox.checked = Boolean(checked);
  });
}

export function initDesignControls() {
  applyStyleLook(state.archetype);
  const setArchetype = (archetype) => {
    if (state.mediaType === 'tv' && MOVIE_ONLY_ARCHETYPES.has(archetype)) return;
    state.archetype = archetype;
    applyStyleLook(archetype); // each style keeps its own brightness, sizes and vignette
    syncDesignControlsUI();
    syncArchetypeUI();
    const activeButton = document.querySelector(`.arch-select-btn[data-archetype="${archetype}"]`);
    activeButton?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
  };

  document.querySelectorAll('.arch-select-btn').forEach((button) => {
    button.addEventListener('click', () => setArchetype(button.dataset.archetype));
  });

  // Random: any other style available for this title (TV hides the movie-only ones).
  document.getElementById('random-style-btn')?.addEventListener('click', () => {
    const choices = ARCHETYPE_KEYS.filter((key) => key !== state.archetype
      && !(state.mediaType === 'tv' && MOVIE_ONLY_ARCHETYPES.has(key)));
    if (choices.length) setArchetype(choices[Math.floor(Math.random() * choices.length)]);
  });

  document.getElementById('prev-style-btn')?.addEventListener('click', () => {
    const index = (ARCHETYPE_KEYS.indexOf(state.archetype) - 1 + ARCHETYPE_KEYS.length) % ARCHETYPE_KEYS.length;
    setArchetype(ARCHETYPE_KEYS[index]);
  });

  document.getElementById('next-style-btn')?.addEventListener('click', () => {
    const index = (ARCHETYPE_KEYS.indexOf(state.archetype) + 1) % ARCHETYPE_KEYS.length;
    setArchetype(ARCHETYPE_KEYS[index]);
  });

  document.querySelectorAll('.ratio-pill').forEach((button) => {
    button.addEventListener('click', () => {
      state.aspectRatio = button.dataset.ratio;
      document.querySelectorAll('.ratio-pill').forEach((ratioButton) => {
        const active = ratioButton.dataset.ratio === state.aspectRatio;
        ratioButton.classList.toggle('active', active);
        ratioButton.classList.toggle('bg-lbgreen', active);
        ratioButton.classList.toggle('text-obsidian', active);
        ratioButton.classList.toggle('text-gray-300', !active);
      });
      scheduleCanvasRender();
      recordCurrentFetchToHistory();
    });
  });

  const safeZoneBtn = document.getElementById('toggle-safe-zone-btn');
  safeZoneBtn?.addEventListener('click', () => {
    state.showSafeZoneGuide = !state.showSafeZoneGuide;
    safeZoneBtn.classList.toggle('bg-pink-500/20', state.showSafeZoneGuide);
    safeZoneBtn.classList.toggle('text-pink-300', state.showSafeZoneGuide);
    safeZoneBtn.classList.toggle('border-pink-500/40', state.showSafeZoneGuide);
    safeZoneBtn.classList.toggle('text-gray-400', !state.showSafeZoneGuide);
    scheduleCanvasRender();
    showToast(state.showSafeZoneGuide ? 'Story Safe Zone (1080×1610) shown' : 'Safe Zone guide hidden');
  });

  const bindSlider = (sliderId, valueId, stateKey, formatValue) => {
    const slider = document.getElementById(sliderId);
    const valueLabel = document.getElementById(valueId);
    if (!slider) return;
    slider.addEventListener('input', () => {
      const number = parseFloat(slider.value);
      state[stateKey] = number;
      if (STYLE_LOOK_KEYS.includes(stateKey)) rememberStyleLook();
      if (valueLabel) valueLabel.textContent = formatValue(number);
      scheduleCanvasRender();
      recordCurrentFetchToHistory();
    });
  };

  bindSlider('slider-brightness', 'val-brightness', 'backdropBrightness', (value) => `${value}%`);
  bindSlider('slider-blur', 'val-blur', 'backdropBlur', (value) => `${value}px`);
  bindSlider('slider-poster-scale', 'val-poster-scale', 'posterScale', (value) => `${value.toFixed(2)}x`);
  bindSlider('slider-font-scale', 'val-font-scale', 'fontScale', (value) => `${value.toFixed(2)}x`);
  const detailedReviewLimitSlider = document.getElementById('slider-detailed-review-limit');
  const detailedReviewLimitInput = document.getElementById('input-detailed-review-limit');
  const setDetailedReviewOutputLimit = (rawLimit) => {
    const number = clampDetailedReviewLimit(rawLimit, state.archetype);
    state.detailedReviewCharacterLimit = number;
    state.detailedReviewCharacterLimits = {
      ...(state.detailedReviewCharacterLimits || {}),
      [state.archetype]: number
    };
    persistDetailedReviewLimits();
    if (detailedReviewLimitSlider) detailedReviewLimitSlider.value = Math.min(5000, number);
    if (detailedReviewLimitInput) detailedReviewLimitInput.value = number;
    const detailedReviewCount = document.getElementById('detailed-review-char-count');
    if (detailedReviewCount) detailedReviewCount.textContent = `${(state.detailedReview || '').length} chars`;
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
  };
  detailedReviewLimitSlider?.addEventListener('input', () => {
    setDetailedReviewOutputLimit(detailedReviewLimitSlider.value);
  });
  detailedReviewLimitInput?.addEventListener('change', () => setDetailedReviewOutputLimit(detailedReviewLimitInput.value));
  bindSlider('slider-poster-offset-x', 'val-poster-offset-x', 'posterOffsetX', (value) => `${value > 0 ? `+${value}` : value}%`);
  bindSlider('slider-poster-offset-y', 'val-poster-offset-y', 'posterOffsetY', (value) => `${value > 0 ? `+${value}` : value}%`);

  document.getElementById('reset-photo-offsets-btn')?.addEventListener('click', () => {
    state.posterOffsetX = 0;
    state.posterOffsetY = 0;
    const xSlider = document.getElementById('slider-poster-offset-x');
    const xVal = document.getElementById('val-poster-offset-x');
    const ySlider = document.getElementById('slider-poster-offset-y');
    const yVal = document.getElementById('val-poster-offset-y');
    if (xSlider) xSlider.value = 0;
    if (xVal) xVal.textContent = '0%';
    if (ySlider) ySlider.value = 0;
    if (yVal) yVal.textContent = '0%';
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
    showToast('Photo crop centered (0, 0)');
  });

  document.getElementById('chk-gradient')?.addEventListener('change', (event) => {
    state.gradientOverlay = event.target.checked;
    rememberStyleLook();
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
  });

  document.getElementById('chk-grain')?.addEventListener('change', (event) => {
    state.filmGrain = event.target.checked;
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
  });

  document.getElementById('chk-qrcode')?.addEventListener('change', (event) => {
    state.showQrCode = event.target.checked;
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
  });

  document.querySelectorAll('.marquee-mode-btn').forEach((button) => {
    button.addEventListener('click', () => {
      state.marqueeTitleMode = button.dataset.marqueeMode;
      document.querySelectorAll('.marquee-mode-btn').forEach((btn) => {
        const active = btn === button;
        btn.classList.toggle('bg-amber-400/20', active);
        btn.classList.toggle('text-amber-300', active);
        btn.classList.toggle('font-bold', active);
        btn.classList.toggle('border', active);
        btn.classList.toggle('border-amber-400/30', active);
        btn.classList.toggle('text-gray-400', !active);
        btn.classList.toggle('font-normal', !active);
      });
      scheduleCanvasRender();
      recordCurrentFetchToHistory();
    });
  });

  document.querySelectorAll('.footer-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.footerElement;
      if (!state.footerItems) {
        state.footerItems = { username: true, posterboxd: true, letterboxd: true, venue: true };
      }
      state.footerItems[key] = !state.footerItems[key];
      syncFooterChipsUI();
      scheduleCanvasRender();
      recordCurrentFetchToHistory();
    });
  });

  document.getElementById('toggle-use-logo')?.addEventListener('change', (event) => {
    state.useLogoImage = event.target.checked;
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
  });

  // Reset: this style's starting look, photo position centred, default review length for this style.
  document.getElementById('reset-sliders-btn')?.addEventListener('click', () => {
    resetStyleLook();
    state.posterOffsetX = 0;
    state.posterOffsetY = 0;
    if (state.detailedReviewCharacterLimits) delete state.detailedReviewCharacterLimits[state.archetype];
    state.detailedReviewCharacterLimit = getDefaultDetailedReviewCharacterLimit(state.archetype);
    persistDetailedReviewLimits();
    syncDesignControlsUI();
    const limitSlider = document.getElementById('slider-detailed-review-limit');
    if (limitSlider) limitSlider.value = state.detailedReviewCharacterLimit;
    const detailedReviewCount = document.getElementById('detailed-review-char-count');
    if (detailedReviewCount) detailedReviewCount.textContent = `${(state.detailedReview || '').length} chars`;
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
    showToast(`${(ARCHETYPE_NAMES[state.archetype] || 'Style').split('·').pop().trim()} reset to its starting look`);
  });

  syncDesignControlsUI();
}
