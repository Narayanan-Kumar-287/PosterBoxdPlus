// Per-render rules applied while a poster style draws, then undone:
// - the QR code only in styles where it is part of the design (QR_CODE_ARCHETYPES)
// - "Show on poster": hidden elements are drawn as missing data (styles already handle a film with no cast, etc.)
// - accent colour: a chosen colour stands in for the colours sampled from the artwork
import { state } from '../state.js';
import { styleShowsQrCode } from '../constants.js';

// Poster elements the user can switch off (Details › Show on poster).
export const POSTER_ELEMENTS = Object.freeze([
  ['rating', 'Rating'],
  ['director', 'Director'],
  ['cast', 'Cast'],
  ['genre', 'Genre'],
  ['runtime', 'Runtime'],
  ['format', 'Format badge']
]);

export function isElementShown(key) {
  return state.posterElements?.[key] !== false;
}

function hexToRgb(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

function mix(hex, target, amount) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `#${rgb.map((c) => Math.round(c + (target - c) * amount).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** Five colours built from one accent, in the roles the styles read from the palette. */
export function paletteFromAccent(accent) {
  return [accent, mix(accent, 0, 0.62), accent, mix(accent, 255, 0.35), mix(accent, 0, 0.3)];
}

export function withRenderRules(archetype, draw) {
  const saved = {};
  const set = (key, value) => {
    if (!(key in saved)) saved[key] = state[key];
    state[key] = value;
  };
  set('showQrCode', Boolean(state.showQrCode && styleShowsQrCode(archetype)));
  if (!isElementShown('rating')) { set('rating', 0); set('isLiked', false); }
  if (!isElementShown('director')) set('director', '');
  if (!isElementShown('cast')) set('cast', '');
  if (!isElementShown('genre')) set('genre', '');
  if (!isElementShown('runtime')) set('runtime', '');
  if (!isElementShown('format')) set('medium', '');
  if (hexToRgb(state.accentColor)) set('palette', paletteFromAccent(state.accentColor));
  try {
    return draw();
  } finally {
    Object.assign(state, saved);
  }
}
