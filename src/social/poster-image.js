// Community posts are recipes: this draws one into an <img> when it scrolls into view and keeps
// the result, in memory and in the browser's Cache Storage, so each poster is drawn once per device.
import { h } from './dom.js';
import { renderRecipe, RECIPE_VERSION } from './poster-recipe.js';

const CACHE_NAME = 'pbx-posters-v1';
const memory = new Map(); // cache key -> object URL
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const cacheKey = (post, width) => `/__pbx-poster/${encodeURIComponent(post.id)}-${width}-r${post.recipe?.v || 0}-${RECIPE_VERSION}.webp`;

const canvasToBlob = (canvas, type, quality) => new Promise((resolve) => {
  try { canvas.toBlob(resolve, type, quality); } catch { resolve(null); } // a tainted canvas cannot be exported
});

async function cachedUrl(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const hit = await (await caches.open(CACHE_NAME)).match(key);
    if (hit) {
      const url = URL.createObjectURL(await hit.blob());
      memory.set(key, url);
      return url;
    }
  } catch { /* Cache Storage unavailable (private mode): draw again */ }
  return null;
}

async function drawToUrl(post, width) {
  const key = cacheKey(post, width);
  const cached = await cachedUrl(key);
  if (cached) return cached;
  const canvas = await renderRecipe(post.recipe, width);
  const blob = await canvasToBlob(canvas, 'image/webp', 0.9);
  if (!blob) return null;
  try {
    await (await caches.open(CACHE_NAME)).put(key, new Response(blob, { headers: { 'Content-Type': blob.type } }));
  } catch { /* not cached; still shown */ }
  const url = URL.createObjectURL(blob);
  memory.set(key, url);
  return url;
}

let observer = null;
const pending = new WeakMap();
function observe(img, start) {
  if (!('IntersectionObserver' in window)) { start(); return; }
  if (!observer) {
    observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      pending.get(entry.target)?.();
    }), { rootMargin: '600px 0px' });
  }
  pending.set(img, start);
  observer.observe(img);
}

/**
 * The poster for a post as an <img>. Recipe posts are drawn `width` pixels wide when near the
 * viewport (`eager` draws at once); older posts show their stored image. If drawing fails, the
 * film's TMDB poster stands in.
 */
export function postImage(post, { width = 720, eager = false, alt = '' } = {}) {
  // A blank placeholder until drawn: an <img> with alt text and no source shows a broken-image icon.
  const img = h('img', { alt, decoding: 'async', class: 'pbx-drawing', src: BLANK });
  if (!post.recipe) {
    img.src = post.imageUrl || '';
    img.loading = 'lazy';
    img.classList.remove('pbx-drawing');
    return img;
  }
  const start = () => {
    drawToUrl(post, width).then((url) => {
      img.src = url || post.recipe.posterUrl || post.recipe.backdropUrl || '';
    }).catch((error) => {
      console.error('Could not draw poster', post.id, error);
      img.src = post.recipe.posterUrl || post.recipe.backdropUrl || '';
    }).finally(() => img.classList.remove('pbx-drawing'));
  };
  if (eager) start(); else observe(img, start);
  return img;
}

/** Saves a post's poster as a full-size PNG (drawn again from its recipe). */
export async function downloadPostImage(post) {
  let blob;
  if (post.recipe) {
    const canvas = await renderRecipe(post.recipe);
    blob = await canvasToBlob(canvas, 'image/png');
  } else if (post.imageUrl) {
    blob = await (await fetch(post.imageUrl)).blob();
  }
  if (!blob) throw new Error('Could not prepare the poster');
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: `posterboxd-${post.id}.${blob.type === 'image/png' ? 'png' : 'jpg'}` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
