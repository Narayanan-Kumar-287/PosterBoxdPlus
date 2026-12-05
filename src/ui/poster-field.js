// Home hero: a field of film posters floating in depth behind the logo and search, like a camera
// focused on the search box. Far posters are small and soft, near ones large and very blurred, the
// middle layer is sharp. Each drifts slowly; the whole field shifts with the pointer or the page
// scroll by depth (parallax). Posters come from the same now-playing request as the In Theaters row
// (served from the session cache), plus this week's trending films for variety.
import { tmdbFetch, detectBrowserRegion } from '../services/tmdb.js';

const IMG = 'https://image.tmdb.org/t/p/';
const COUNT_PHONE = 18;
const COUNT_WIDE = 28;

// Small seeded random, so the layout is the same on every visit (no jumping around between loads).
function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function layout(count, isWide) {
  const rand = seeded(20261205);
  const cards = [];
  let guard = 0;
  while (cards.length < count && guard++ < 600) {
    const depth = rand(); // 0 = far, 1 = near
    const x = rand() * 100;
    const y = rand() * 100;
    // Keep the band behind the logo and search clear of sharp posters, so they stay readable.
    // Only far, soft posters may sit behind the logo and search; sharp and near ones keep to the sides.
    const inBand = y > 8 && y < 78 && x > 16 && x < 84;
    if (inBand && depth > 0.3) continue;
    // Near (big, very blurred) posters only at the edges, and only a few of them.
    if (depth > 0.82 && (x > 12 && x < 88)) continue;
    // Avoid stacking two posters of the same layer on top of each other.
    if (cards.some((c) => Math.abs(c.depth - depth) < 0.25 && Math.hypot(c.x - x, (c.y - y) * (isWide ? 0.6 : 1.4)) < 11)) continue;
    cards.push({
      x, y, depth,
      rot: (rand() - 0.5) * 34,
      tilt: (rand() - 0.5) * 40,
      drift: 9 + rand() * 9,
      delay: -rand() * 18,
      dx: (rand() - 0.5) * 22,
      dy: -8 - rand() * 18
    });
  }
  return cards.sort((a, b) => a.depth - b.depth);
}

function cardStyle(card, isWide) {
  const base = isWide ? 1.25 : 1;
  const width = Math.round((30 + card.depth * card.depth * 118) * base);
  let blur = 0;
  let opacity = 0.95;
  if (card.depth < 0.3) { blur = 2.2 - card.depth * 5; opacity = 0.45 + card.depth; }
  else if (card.depth > 0.82) { blur = 6 + (card.depth - 0.82) * 40; opacity = 0.8; }
  return { width, blur: Math.max(0, blur), opacity };
}

export async function startPosterField(host) {
  if (!host || host.dataset.started) return;
  host.dataset.started = '1';
  const isWide = window.matchMedia('(min-width: 768px)').matches;
  const region = detectBrowserRegion();

  let posters = [];
  try {
    const [nowPlaying, trending] = await Promise.all([
      tmdbFetch('/movie/now_playing', { region: region.code, page: 1 }).catch(() => null),
      tmdbFetch('/trending/movie/week').catch(() => null)
    ]);
    const seen = new Set();
    [...(nowPlaying?.results || []), ...(trending?.results || [])].forEach((movie) => {
      if (movie?.poster_path && !seen.has(movie.poster_path)) { seen.add(movie.poster_path); posters.push(movie.poster_path); }
    });
  } catch { posters = []; }
  if (posters.length < 6) return; // offline or no data: the plain black hero is fine

  const cards = layout(isWide ? COUNT_WIDE : COUNT_PHONE, isWide);
  const layer = document.createElement('div');
  layer.className = 'pf-layer';
  cards.forEach((card, index) => {
    const { width, blur, opacity } = cardStyle(card, isWide);
    const size = width > 120 ? 'w342' : (width > 70 ? 'w185' : 'w92');
    const el = document.createElement('div');
    el.className = 'pf-card';
    el.style.cssText = [
      `left:${card.x.toFixed(2)}%`, `top:${card.y.toFixed(2)}%`, `width:${width}px`,
      `--rot:${card.rot.toFixed(1)}deg`, `--tilt:${card.tilt.toFixed(1)}deg`,
      `--dx:${card.dx.toFixed(1)}px`, `--dy:${card.dy.toFixed(1)}px`,
      `--depth:${card.depth.toFixed(3)}`,
      `--dur:${card.drift.toFixed(1)}s`, `--delay:${card.delay.toFixed(1)}s`,
      `--o:${opacity.toFixed(2)}`,
      blur ? `filter:blur(${blur.toFixed(1)}px)` : '',
      `z-index:${Math.round(card.depth * 100)}`
    ].filter(Boolean).join(';');
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.src = `${IMG}${size}${posters[index % posters.length]}`;
    img.addEventListener('load', () => el.classList.add('is-in'), { once: true });
    el.appendChild(img);
    layer.appendChild(el);
  });
  host.replaceChildren(layer);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Parallax: near posters move more than far ones. Pointer on desktop, scroll on phones.
  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let raf = 0;
  const tick = () => {
    curX += (targetX - curX) * 0.08;
    curY += (targetY - curY) * 0.08;
    layer.style.setProperty('--px', curX.toFixed(3));
    layer.style.setProperty('--py', curY.toFixed(3));
    raf = (Math.abs(targetX - curX) > 0.001 || Math.abs(targetY - curY) > 0.001) ? requestAnimationFrame(tick) : 0;
  };
  const nudge = () => { if (!raf) raf = requestAnimationFrame(tick); };
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || host.offsetParent === null) return;
    targetX = event.clientX / window.innerWidth - 0.5;
    targetY = event.clientY / window.innerHeight - 0.5;
    nudge();
  }, { passive: true });
  window.addEventListener('scroll', () => {
    if (host.offsetParent === null) return;
    targetY = Math.min(1.5, window.scrollY / 400);
    nudge();
  }, { passive: true });
}
