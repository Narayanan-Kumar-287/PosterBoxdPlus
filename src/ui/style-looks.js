// Per-style look: each style keeps its own brightness, art size, text size and vignette, so tuning one
// style no longer changes the others. A style you have not touched opens with its starting values
// (BASE_LOOK plus its STYLE_DEFAULTS entry). Photo position stays per poster: it depends on the artwork.
import { state } from '../state.js';

const STORAGE_KEY = 'posterboxd_style_looks_v1';
export const STYLE_LOOK_KEYS = Object.freeze(['backdropBrightness', 'posterScale', 'fontScale', 'gradientOverlay']);
export const BASE_LOOK = Object.freeze({ backdropBrightness: 55, posterScale: 1.0, fontScale: 1.0, gradientOverlay: true });

// Starting values that differ from BASE_LOOK, per style. Only add a value after checking it on real
// artwork in several films: a value tuned on one poster can look wrong on the next.
export const STYLE_DEFAULTS = Object.freeze({});

let looks = null;

function load() {
  if (looks) return looks;
  try { looks = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch { looks = {}; }
  return looks;
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(looks || {})); } catch { /* private mode */ }
}

export function getStartingLook(archetype) {
  return { ...BASE_LOOK, ...(STYLE_DEFAULTS[archetype] || {}) };
}

/** Records the current look for the current style (call after the user changes a look setting). */
export function rememberStyleLook(archetype = state.archetype) {
  const store = load();
  const start = getStartingLook(archetype);
  const look = {};
  STYLE_LOOK_KEYS.forEach((key) => { if (state[key] !== start[key]) look[key] = state[key]; });
  if (Object.keys(look).length) store[archetype] = look; else delete store[archetype];
  save();
}

/** Puts the remembered (or starting) look for `archetype` into state. */
export function applyStyleLook(archetype = state.archetype) {
  const look = { ...getStartingLook(archetype), ...(load()[archetype] || {}) };
  STYLE_LOOK_KEYS.forEach((key) => { state[key] = look[key]; });
}

/** Forgets this style's changes and goes back to its starting values. */
export function resetStyleLook(archetype = state.archetype) {
  delete load()[archetype];
  save();
  applyStyleLook(archetype);
}
