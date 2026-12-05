// Home background, shown once a Letterboxd profile is set (For you › Recents): the posters from the
// user's diary float in depth over a slowly moving star field, like a camera focused on the search
// box. Far posters are small and soft; mid-size and a few large ones are sharp. None overlap.
// Each drifts slowly; the field shifts with the pointer (desktop) by depth. With no profile, Home
// stays plain black.

// Packing: posters are placed biggest first and never overlap each other, the P, the search box or
// the nav (with a small gap, so drifting never makes them touch). Three sizes: a few large sharp
// "feature" posters, sharp mid-size ones, and small softly blurred far ones.
const TIERS = [
  { name: 'feature', min: 76, max: 98, count: [3, 6], depth: 0.85, blur: 0, opacity: 1 },
  { name: 'mid', min: 50, max: 74, count: [18, 34], depth: 0.5, blur: 0, opacity: 0.95 },
  { name: 'far', min: 28, max: 42, count: [24, 44], depth: 0.15, blur: 1.2, opacity: 0.55 }
];
const GAP = 8;

function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const expand = (r, by) => ({ left: r.left - by, top: r.top - by, right: r.right + by, bottom: r.bottom + by });
const hits = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Areas no poster may cover: the P, the search box, and everything from the nav down. */
function blockedAreas(W, H) {
  const rectOf = (selector) => {
    const r = document.querySelector(selector)?.getBoundingClientRect();
    return r && r.height > 0 ? r : null;
  };
  const mark = rectOf('#view-home .home-mark') || { left: W / 2 - 55, right: W / 2 + 55, top: H * 0.33, bottom: H * 0.48 };
  const search = rectOf('#view-home .home-search-block') || { left: 16, right: W - 16, top: H * 0.52, bottom: H * 0.52 + 60 };
  const navTop = rectOf('#mobile-bottom-nav')?.top ?? H - 90;
  return [
    expand(mark, 16),
    expand({ left: 0, right: W, top: search.top, bottom: search.bottom }, 14),
    { left: 0, right: W, top: navTop - 12, bottom: H + 999 }
  ];
}

function layout(W, H) {
  const rand = seeded(Math.floor(Math.random() * 2 ** 31)); // a new arrangement on every visit
  const scale = Math.min(1.35, Math.max(0.85, Math.min(W, H * 0.6) / 390));
  const blocked = blockedAreas(W, H);
  const placed = [];
  const cards = [];
  TIERS.forEach((tier) => {
    const wanted = Math.round(tier.count[0] + (tier.count[1] - tier.count[0]) * Math.min(1, (W * H) / (1440 * 900)));
    let made = 0;
    for (let attempt = 0; attempt < 1500 && made < wanted; attempt += 1) {
      const w = (tier.min + rand() * (tier.max - tier.min)) * scale;
      const h = w * 1.5;
      const rot = (rand() - 0.5) * 30;
      const rad = Math.abs(rot) * Math.PI / 180;
      const bw = w * Math.cos(rad) + h * Math.sin(rad);
      const bh = w * Math.sin(rad) + h * Math.cos(rad);
      const cx = bw / 2 + 4 + rand() * (W - bw - 8);
      const cy = bh / 2 + 4 + rand() * (H - bh - 8);
      const box = { left: cx - bw / 2, right: cx + bw / 2, top: cy - bh / 2, bottom: cy + bh / 2 };
      const padded = expand(box, GAP / 2);
      if (blocked.some((b) => hits(padded, b)) || placed.some((p) => hits(padded, p))) continue;
      placed.push(expand(box, GAP / 2));
      cards.push({
        x: (cx / W) * 100, y: (cy / H) * 100, width: Math.round(w), depth: tier.depth + (rand() - 0.5) * 0.1,
        blur: tier.blur, opacity: tier.opacity, rot,
        tilt: (rand() - 0.5) * 30,
        drift: 9 + rand() * 9,
        delay: -rand() * 18,
        dx: (rand() - 0.5) * 8,
        dy: -3 - rand() * 4
      });
      made += 1;
    }
  });
  return cards.sort((a, b) => a.depth - b.depth);
}

const STARS = '<div class="pf-stars pf-stars--far"></div><div class="pf-stars pf-stars--mid"></div><div class="pf-stars pf-stars--near"></div>';

/** Resolves once the first posters have loaded (or after `timeoutMs`), so the splash can wait for it. */
function whenImagesLoad(images, count, timeoutMs) {
  const first = images.slice(0, count);
  return Promise.race([
    Promise.all(first.map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; })))),
    new Promise((r) => setTimeout(r, timeoutMs))
  ]);
}

/**
 * Builds (or clears) the field from Letterboxd diary entries. Returns a promise that settles when
 * the visible posters have loaded, for the startup splash.
 */
let lastEntries = null;
let watching = false;
function watchForHome(host) {
  if (watching) return;
  watching = true;
  // Laid out against Home's real P and search box, so a change made elsewhere (For you) is laid out
  // when Home is next shown; a resize or rotation lays it out again.
  let pending = false;
  new MutationObserver(() => {
    if (pending && document.body.dataset.view === 'home') { pending = false; renderPosterField(host, lastEntries); }
  }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.body.dataset.view === 'home') renderPosterField(host, lastEntries); else pending = true;
    }, 300);
  });
  watchForHome.defer = () => { pending = true; };
}

export function renderPosterField(host, entries) {
  if (!host) return Promise.resolve();
  lastEntries = entries;
  watchForHome(host);
  const view = document.body.dataset.view;
  if (view && view !== 'home' && (entries || []).some((entry) => entry.posterUrl)) {
    watchForHome.defer();
    return Promise.resolve();
  }
  const posters = [...new Set((entries || []).map((entry) => entry.posterUrl).filter(Boolean))];
  for (let i = posters.length - 1; i > 0; i -= 1) { // and a new order of posters
    const j = Math.floor(Math.random() * (i + 1));
    [posters[i], posters[j]] = [posters[j], posters[i]];
  }
  if (posters.length < 1) {
    host.replaceChildren();
    host.classList.remove('is-on');
    document.body.classList.remove('has-poster-field');
    return Promise.resolve();
  }
  const cards = layout(window.innerWidth, window.innerHeight);
  const layer = document.createElement('div');
  layer.className = 'pf-layer';
  const images = [];
  cards.forEach((card, index) => {
    const { width, blur, opacity } = card;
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
    img.src = posters[index % posters.length];
    img.addEventListener('load', () => el.classList.add('is-in'), { once: true });
    el.appendChild(img);
    layer.appendChild(el);
    images.push(img);
  });
  host.innerHTML = STARS;
  host.appendChild(layer);
  host.classList.add('is-on');
  document.body.classList.add('has-poster-field');
  bindParallax(host, layer);
  // The sharp middle layer is what the eye sees first; wait for those (a few seconds at most).
  return whenImagesLoad(images.filter((_, i) => !cards[i].blur), 10, 3000);
}

// The field reacts to the pointer, a finger moving on Home, and (on Android) tilting the phone:
// near posters move more than far ones. A minute after the last input it settles back.
let parallaxBound = false;
let parallaxLayer = null;
function bindParallax(host, layer) {
  parallaxLayer = layer;
  if (parallaxBound || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  parallaxBound = true;
  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let raf = 0;
  let settleTimer = 0;
  const visible = () => document.body.dataset.view === 'home' && host.classList.contains('is-on');
  const tick = () => {
    curX += (targetX - curX) * 0.07;
    curY += (targetY - curY) * 0.07;
    parallaxLayer?.style.setProperty('--px', curX.toFixed(3));
    parallaxLayer?.style.setProperty('--py', curY.toFixed(3));
    raf = (Math.abs(targetX - curX) > 0.001 || Math.abs(targetY - curY) > 0.001) ? requestAnimationFrame(tick) : 0;
  };
  const aim = (x, y) => {
    if (!visible()) return;
    targetX = Math.max(-1, Math.min(1, x));
    targetY = Math.max(-1, Math.min(1, y));
    if (!raf) raf = requestAnimationFrame(tick);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => aim(0, 0), 60000);
  };
  const fromPoint = (clientX, clientY) => aim((clientX / window.innerWidth - 0.5) * 2, (clientY / window.innerHeight - 0.5) * 2);
  window.addEventListener('pointermove', (event) => fromPoint(event.clientX, event.clientY), { passive: true });
  window.addEventListener('pointerdown', (event) => fromPoint(event.clientX, event.clientY), { passive: true });
  window.addEventListener('touchmove', (event) => {
    const touch = event.touches[0];
    if (touch) fromPoint(touch.clientX, touch.clientY);
  }, { passive: true });
  // Tilt (Android and desktop browsers fire this without asking; iOS needs a permission prompt, so
  // it relies on touch there).
  window.addEventListener('deviceorientation', (event) => {
    if (event.gamma == null || event.beta == null) return;
    aim(event.gamma / 30, (event.beta - 45) / 30);
  }, { passive: true });
}
