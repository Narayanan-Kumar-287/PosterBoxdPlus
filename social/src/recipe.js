// Checks a poster recipe (src/social/poster-recipe.js) before it is stored. Browsers draw
// recipes and load the images they name, so image URLs must point at TMDB or Letterboxd:
// a post can never make a viewer's browser fetch from anywhere else.
import { HttpError } from './http.js';

export const MAX_RECIPE_BYTES = 24 * 1024;
const SUPPORTED_VERSIONS = new Set([1]);

export const CANVAS_SIZES = {
  '9:16': { w: 1080, h: 1920 },
  '4:5': { w: 1080, h: 1350 },
  '1:1': { w: 1080, h: 1080 },
  '2:3': { w: 1200, h: 1800 }
};

const IMAGE_URL_RE = /^https:\/\/(image\.tmdb\.org\/t\/p\/|a\.ltrbxd\.com\/)[^\s"'<>\\]{1,300}$/;
const LETTERBOXD_URL_RE = /^https:\/\/(letterboxd\.com|boxd\.it)\/[^\s"'<>\\]{0,300}$/;
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;

const bad = (message) => new HttpError(400, `Poster recipe: ${message}`);

function checkImageUrl(value, field) {
  if (value === undefined || value === null || value === '') return;
  if (typeof value !== 'string' || !IMAGE_URL_RE.test(value)) throw bad(`${field} must be a TMDB or Letterboxd image`);
}

function checkImageList(value, field, max) {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length > max) throw bad(`${field} must be a list of at most ${max} images`);
  value.forEach((url, i) => checkImageUrl(url, `${field}[${i}]`));
}

// No deep nesting, no huge strings, nothing but JSON primitives.
function checkShape(value, depth = 0) {
  if (depth > 4) throw bad('nested too deeply');
  if (typeof value === 'string') { if (value.length > 4000) throw bad('a text field is too long'); return; }
  if (value === null || typeof value === 'number' || typeof value === 'boolean') return;
  if (Array.isArray(value)) { value.forEach((item) => checkShape(item, depth + 1)); return; }
  if (typeof value === 'object') { Object.values(value).forEach((item) => checkShape(item, depth + 1)); return; }
  throw bad('unexpected value');
}

/** Returns the recipe as stored JSON text plus its canvas size, or throws a 400. */
export function validateRecipe(recipe) {
  if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe)) throw bad('missing');
  const text = JSON.stringify(recipe);
  if (text.length > MAX_RECIPE_BYTES) throw bad('too large');
  checkShape(recipe);
  if (!SUPPORTED_VERSIONS.has(recipe.v)) throw bad('unsupported version');
  if (typeof recipe.archetype !== 'string' || !/^[a-z0-9-]{1,40}$/.test(recipe.archetype)) throw bad('unknown style');
  const size = CANVAS_SIZES[recipe.aspectRatio];
  if (!size) throw bad('unknown size');

  checkImageUrl(recipe.posterUrl, 'posterUrl');
  checkImageUrl(recipe.backdropUrl, 'backdropUrl');
  checkImageUrl(recipe.logoUrl, 'logoUrl');
  if (!recipe.posterUrl && !recipe.backdropUrl) throw bad('needs poster or backdrop artwork');
  checkImageList(recipe.backdrops, 'backdrops', 12);
  checkImageList(recipe.frameStills, 'frameStills', 6);
  if (recipe.peoplePhotoUrls !== undefined) {
    if (typeof recipe.peoplePhotoUrls !== 'object' || Array.isArray(recipe.peoplePhotoUrls)
      || Object.keys(recipe.peoplePhotoUrls).length > 40) throw bad('peoplePhotoUrls must map at most 40 names to images');
    Object.entries(recipe.peoplePhotoUrls).forEach(([name, url]) => checkImageUrl(url, `peoplePhotoUrls.${name}`));
  }
  if (recipe.letterboxdUrl && (typeof recipe.letterboxdUrl !== 'string' || !LETTERBOXD_URL_RE.test(recipe.letterboxdUrl))) {
    throw bad('letterboxdUrl must be a Letterboxd link');
  }
  if (recipe.accentColor && (typeof recipe.accentColor !== 'string' || !COLOR_RE.test(recipe.accentColor))) throw bad('accentColor must be a colour');
  if (recipe.palette !== undefined) {
    if (!Array.isArray(recipe.palette) || recipe.palette.length > 12 || !recipe.palette.every((c) => typeof c === 'string' && COLOR_RE.test(c))) {
      throw bad('palette must be a list of colours');
    }
  }
  return { text, width: size.w, height: size.h };
}
