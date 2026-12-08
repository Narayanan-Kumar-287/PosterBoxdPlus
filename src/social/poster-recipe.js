// Poster recipes: a Community post stores the settings that draw a poster (about 3 KB),
// not the picture. The editor captures one with captureRecipe(); the feed redraws it with
// renderRecipe(), using the same style renderers as the editor and the artwork from TMDB.
import { state } from '../state.js';
import { ARCHETYPE_NAMES } from '../constants.js';
import { CANVAS_SIZES, drawPosterFrame } from '../rendering/canvas-renderer.js';
import { initRenderRuntime } from '../rendering/runtime.js';
import { lazyImagesSettled } from '../rendering/posters/studio-shared.js';
import { loadCorsImage } from '../services/media-assets.js';

// Bump when a recipe field changes meaning; renderRecipe() reads older versions.
export const RECIPE_VERSION = 1;

// Every state field a style renderer reads (besides images and the Move & Resize offsets).
const TEXT_FIELDS = [
  'mediaType', 'title', 'year', 'director', 'writer', 'dop', 'music', 'cast', 'genre', 'runtime', 'spine',
  'episodeTitle', 'review', 'detailedReview', 'medium', 'watchedAt', 'watchedDate', 'username',
  'letterboxdUrl', 'punchlineFont', 'accentColor', 'aspectRatio', 'archetype'
];
const NUMBER_FIELDS = [
  'tmdbId', 'rating', 'detailedReviewCharacterLimit', 'posterScale', 'posterOffsetX', 'posterOffsetY',
  'posterRadius', 'fontScale', 'sectionSpacing', 'footerScale', 'backdropBrightness', 'backdropBlur'
];
const FLAG_FIELDS = [
  'isLiked', 'showDetailedReview', 'isFromLetterboxd', 'gradientOverlay', 'filmGrain',
  'tintBackdropWithPalette', 'useLogoImage', 'showQrCode'
];
const OBJECT_FIELDS = ['footerItems', 'posterElements', 'peoplePhotoUrls'];

/** The current editor poster as a recipe (plain JSON). */
export function captureRecipe() {
  const recipe = { v: RECIPE_VERSION };
  TEXT_FIELDS.forEach((key) => { if (state[key] != null && state[key] !== '') recipe[key] = String(state[key]); });
  NUMBER_FIELDS.forEach((key) => { if (Number.isFinite(Number(state[key])) && state[key] !== null) recipe[key] = Number(state[key]); });
  FLAG_FIELDS.forEach((key) => { recipe[key] = Boolean(state[key]); });
  OBJECT_FIELDS.forEach((key) => { recipe[key] = { ...(state[key] || {}) }; });
  recipe.palette = [...(state.palette || [])];
  recipe.frameStills = [...(state.frameStills || [])];
  recipe.posterUrl = state.posters[state.selectedPosterIndex] || '';
  recipe.backdropUrl = state.backdrops[state.selectedBackdropIndex] || '';
  recipe.logoUrl = state.logos[state.selectedLogoIndex] || '';
  // Contact Sheet picks its extra frames from the backdrop list.
  recipe.backdrops = (state.backdrops || []).slice(0, 8);
  // Move & Resize offsets are kept per style in the editor; a post keeps this style's at posting time.
  recipe.transforms = JSON.parse(JSON.stringify(state.elementTransformsByArchetype?.[state.archetype] || {}));
  return recipe;
}

/** Canvas size for a recipe's aspect ratio. */
export function recipeSize(recipe) {
  return CANVAS_SIZES[recipe?.aspectRatio] || CANVAS_SIZES['9:16'];
}

// The canvas fonts index.html loads from Google Fonts; a page drawing recipes waits for them.
const CANVAS_FONTS = [
  '400 40px "Anton"', '400 40px "Archivo Black"', '400 40px "Bebas Neue"', '400 40px "Permanent Marker"',
  '400 40px "Inter"', '600 40px "Inter"', '700 40px "Inter"', '800 40px "Inter"',
  '400 40px "Instrument Serif"', 'italic 400 40px "Instrument Serif"',
  '400 40px "JetBrains Mono"', '600 40px "JetBrains Mono"', '700 40px "JetBrains Mono"', 'italic 400 40px "JetBrains Mono"',
  '400 40px "Plus Jakarta Sans"', '500 40px "Plus Jakarta Sans"', '600 40px "Plus Jakarta Sans"',
  '700 40px "Plus Jakarta Sans"', 'italic 400 40px "Plus Jakarta Sans"',
  '600 40px "Syne"', '700 40px "Syne"', '800 40px "Syne"'
];

let ready = null;
function prepare() {
  if (!ready) {
    initRenderRuntime();
    const fonts = document.fonts
      ? Promise.all(CANVAS_FONTS.map((font) => document.fonts.load(font).catch(() => null)))
      : Promise.resolve();
    ready = Promise.race([fonts, new Promise((resolve) => setTimeout(resolve, 4000))]);
  }
  return ready;
}

function applyRecipe(recipe) {
  TEXT_FIELDS.forEach((key) => { state[key] = typeof recipe[key] === 'string' ? recipe[key] : ''; });
  NUMBER_FIELDS.forEach((key) => { if (Number.isFinite(recipe[key])) state[key] = recipe[key]; });
  FLAG_FIELDS.forEach((key) => { if (typeof recipe[key] === 'boolean') state[key] = recipe[key]; });
  OBJECT_FIELDS.forEach((key) => { state[key] = recipe[key] && typeof recipe[key] === 'object' ? { ...recipe[key] } : {}; });
  state.accentColor = recipe.accentColor || null;
  state.tmdbId = Number.isFinite(recipe.tmdbId) ? recipe.tmdbId : null;
  // A style removed since the post was made falls back to the first style, as History does.
  if (!ARCHETYPE_NAMES[state.archetype]) state.archetype = Object.keys(ARCHETYPE_NAMES)[0];
  if (!CANVAS_SIZES[state.aspectRatio]) state.aspectRatio = '9:16';
  if (Array.isArray(recipe.palette) && recipe.palette.length) state.palette = [...recipe.palette];
  state.frameStills = Array.isArray(recipe.frameStills) ? [...recipe.frameStills] : [];
  state.backdrops = Array.isArray(recipe.backdrops) ? [...recipe.backdrops] : [];
  if (recipe.backdropUrl && !state.backdrops.includes(recipe.backdropUrl)) state.backdrops.unshift(recipe.backdropUrl);
  state.selectedBackdropIndex = Math.max(0, state.backdrops.indexOf(recipe.backdropUrl));
  state.posters = recipe.posterUrl ? [recipe.posterUrl] : [];
  state.logos = recipe.logoUrl ? [recipe.logoUrl] : [];
  state.selectedPosterIndex = 0;
  state.selectedLogoIndex = 0;
  state.elementTransformsByArchetype = { [state.archetype]: recipe.transforms && typeof recipe.transforms === 'object' ? recipe.transforms : {} };
  state.isInteractiveEdit = false;
  state.showSafeZoneGuide = false;
  state.selectedElementId = null;
}

// Recipes share the one app state, so they are drawn one at a time.
let queue = Promise.resolve();

/**
 * Draws a recipe at full size and returns a canvas `width` pixels wide (the full-size canvas
 * when `width` is omitted). Only for pages without the editor: it replaces the app state.
 */
export function renderRecipe(recipe, width) {
  const job = queue.then(async () => {
    await prepare();
    applyRecipe(recipe);
    const [posterImg, backdropImg, logoImg] = await Promise.all([
      loadCorsImage(recipe.posterUrl), loadCorsImage(recipe.backdropUrl), loadCorsImage(recipe.logoUrl)
    ]);
    Object.assign(state, { posterImg, backdropImg, logoImg });
    const { w, h } = recipeSize(recipe);
    const full = document.createElement('canvas');
    full.width = w;
    full.height = h;
    const ctx = full.getContext('2d');
    drawPosterFrame(ctx, w, h); // asks for headshots and extra stills…
    await lazyImagesSettled();
    drawPosterFrame(ctx, w, h); // …and draws again once they are here
    if (!width || width >= w) return full;
    const out = document.createElement('canvas');
    out.width = Math.round(width);
    out.height = Math.round(width * (h / w));
    const outCtx = out.getContext('2d');
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(full, 0, 0, out.width, out.height);
    return out;
  });
  queue = job.catch(() => null);
  return job;
}
