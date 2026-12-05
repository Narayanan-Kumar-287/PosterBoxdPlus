// Details › Show on poster: switch the rating, director, cast, genre, runtime and format badge on or off.
// Hidden elements are drawn as missing data (see rendering/render-rules.js). The choice is a personal
// preference, so it is kept across posters (localStorage) and saved with each History entry.
// Colour › Accent: "Auto" (colours sampled from the artwork) or one chosen colour.
import { state } from '../state.js';
import { POSTER_ELEMENTS } from '../rendering/render-rules.js';
import { PUNCHLINE_FONTS } from '../constants.js';
import { scheduleCanvasRender } from '../rendering/canvas-renderer.js';
import { recordCurrentFetchToHistory } from '../services/storage.js';

const ELEMENTS_STORAGE_KEY = 'posterboxd_poster_elements';

function savePreference() {
  try { localStorage.setItem(ELEMENTS_STORAGE_KEY, JSON.stringify(state.posterElements || {})); } catch { /* private mode */ }
}

export function syncPosterElementChips() {
  document.querySelectorAll('[data-poster-element]').forEach((chip) => {
    const on = state.posterElements?.[chip.dataset.posterElement] !== false;
    chip.classList.toggle('is-on', on);
    chip.setAttribute('aria-pressed', String(on));
  });
}

export function initPosterElements() {
  try {
    const saved = JSON.parse(localStorage.getItem(ELEMENTS_STORAGE_KEY) || '{}');
    if (saved && typeof saved === 'object') state.posterElements = saved;
  } catch { /* ignore a broken value */ }

  const container = document.getElementById('poster-element-chips');
  if (container) {
    container.innerHTML = POSTER_ELEMENTS.map(([key, label]) => `
      <button type="button" class="element-chip" data-poster-element="${key}" data-setting="show-${key}" aria-pressed="true">
        <i class="fa-solid fa-check" aria-hidden="true"></i>${label}
      </button>`).join('');
    container.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-poster-element]');
      if (!chip) return;
      const key = chip.dataset.posterElement;
      const next = { ...(state.posterElements || {}) };
      if (next[key] === false) delete next[key]; else next[key] = false;
      state.posterElements = next;
      savePreference();
      syncPosterElementChips();
      scheduleCanvasRender();
      recordCurrentFetchToHistory();
    });
  }
  syncPosterElementChips();
}

// ---------- Accent colour ----------

/** Renders Auto + the sampled colours + a custom picker into #palette-swatch-bar. */
export function renderAccentPicker() {
  const container = document.getElementById('palette-swatch-bar');
  if (!container) return;
  const current = state.accentColor ? state.accentColor.toUpperCase() : null;
  const sampled = [...new Set((state.palette || []).map((hex) => String(hex).toUpperCase()))].slice(0, 5);
  const autoGradient = `conic-gradient(${sampled.length ? sampled.join(', ') : '#888, #444'}, ${sampled[0] || '#888'})`;
  const isCustom = current && !sampled.includes(current);
  container.innerHTML = `
    <button type="button" class="accent-option${current ? '' : ' is-on'}" data-accent="auto" aria-pressed="${!current}">
      <span class="accent-dot" style="background:${autoGradient}"></span><span>Auto</span>
    </button>
    ${sampled.map((hex) => `
      <button type="button" class="accent-option${current === hex ? ' is-on' : ''}" data-accent="${hex}" aria-pressed="${current === hex}" aria-label="Accent ${hex}">
        <span class="accent-dot" style="background:${hex}"></span>
      </button>`).join('')}
    <label class="accent-option${isCustom ? ' is-on' : ''}" aria-label="Custom accent colour">
      <span class="accent-dot accent-dot--custom" style="${isCustom ? `background:${current}` : ''}"><i class="fa-solid fa-eye-dropper" aria-hidden="true"></i></span><span>Custom</span>
      <input type="color" value="${current || sampled[0] || '#00E054'}" class="accent-custom-input" />
    </label>`;
}

export function initAccentPicker() {
  const container = document.getElementById('palette-swatch-bar');
  if (!container) return;
  const apply = (value) => {
    state.accentColor = value;
    renderAccentPicker();
    scheduleCanvasRender();
    recordCurrentFetchToHistory();
  };
  container.addEventListener('click', (event) => {
    const option = event.target.closest('[data-accent]');
    if (!option) return;
    apply(option.dataset.accent === 'auto' ? null : option.dataset.accent);
  });
  container.addEventListener('input', (event) => {
    if (event.target.matches('.accent-custom-input')) {
      state.accentColor = event.target.value.toUpperCase();
      scheduleCanvasRender();
    }
  });
  container.addEventListener('change', (event) => {
    if (event.target.matches('.accent-custom-input')) apply(event.target.value.toUpperCase());
  });
  renderAccentPicker();
}

// ---------- Verdict Tape › Punchline font ----------
const PUNCHLINE_STORAGE_KEY = 'posterboxd_punchline_font';
const PUNCHLINE_PREVIEW = {
  anton: '"Anton"', bebas: '"Bebas Neue"', archivo: '"Archivo Black"', marker: '"Permanent Marker"', syne: '"Syne"', serif: '"Instrument Serif"'
};

export function syncPunchlineFontChips() {
  document.querySelectorAll('[data-punchline-font]').forEach((chip) => {
    const on = chip.dataset.punchlineFont === (state.punchlineFont || 'anton');
    chip.classList.toggle('is-on', on);
    chip.setAttribute('aria-pressed', String(on));
  });
}

export function initPunchlineFont() {
  try {
    const saved = localStorage.getItem(PUNCHLINE_STORAGE_KEY);
    if (saved && PUNCHLINE_FONTS[saved]) state.punchlineFont = saved;
  } catch { /* private mode */ }
  const container = document.getElementById('punchline-font-chips');
  if (!container) return;
  container.innerHTML = Object.entries(PUNCHLINE_FONTS).map(([key, font]) => `
    <button type="button" class="font-chip" data-punchline-font="${key}" aria-pressed="false" style="font-family:${PUNCHLINE_PREVIEW[key]}${key === 'serif' ? ';font-style:italic' : ''}">${font.label}</button>`).join('');
  container.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-punchline-font]');
    if (!chip) return;
    const key = chip.dataset.punchlineFont;
    state.punchlineFont = key;
    try { localStorage.setItem(PUNCHLINE_STORAGE_KEY, key); } catch { /* private mode */ }
    syncPunchlineFontChips();
    // Canvas fonts load on first use: draw now, and again once the font has arrived.
    scheduleCanvasRender();
    document.fonts?.load(PUNCHLINE_FONTS[key].css(48)).then(() => scheduleCanvasRender()).catch(() => {});
    recordCurrentFetchToHistory();
  });
  syncPunchlineFontChips();
  if (state.punchlineFont !== 'anton') document.fonts?.load(PUNCHLINE_FONTS[state.punchlineFont].css(48)).then(() => scheduleCanvasRender()).catch(() => {});
}
