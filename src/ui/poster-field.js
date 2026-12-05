// Home background for everyone: this week's trending and in-theaters films (see main.js) float in
// depth around the search box, like a camera focused on it. Far posters are small and soft; mid-size
// and a few large ones are sharp; big blurred ones sit at the corners. None overlap at rest. The
// scene orbits with drag (with inertia), mouse, tilt and an idle sway, and every poster drifts freely.

// Composition (after the reference): a camera focused on the search box. A few big posters sit at
// the corners, close to the lens, half off screen and heavily blurred; sharp mid-size posters gather
// around the search box, tilted in 3D; small soft ones sit far behind. Sharp and far posters never
// overlap each other, the P, the search box or the nav; the blurred corner ones only avoid the P and
// the search box. Bokeh circles and dust float in between.
const TIERS = [
  { name: 'near', min: 150, max: 205, count: [4, 6], depth: 0.95, blur: [9, 13], opacity: 0.78, corners: true, z: [260, 340] },
  { name: 'mid', min: 52, max: 92, count: [18, 34], depth: 0.5, blur: [0, 0], opacity: 1, centred: true, z: [-90, 90] },
  { name: 'far', min: 26, max: 40, count: [14, 30], depth: 0.15, blur: [1.4, 2], opacity: 0.5, z: [-700, -450] }
];
const GAP = 8;
const PERSPECTIVE = 900;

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
  const search = { ...(rectOf('#view-home .home-search-block')?.toJSON?.() || {}) };
  if (!search.height) Object.assign(search, { left: 16, right: W - 16, top: H * 0.52, bottom: H * 0.52 + 60 });
  const navTop = rectOf('#mobile-bottom-nav')?.top ?? H - 90;
  const hint = rectOf('#view-home .home-field-hint');
  if (hint) search.bottom = Math.max(search.bottom, hint.bottom); // keep the hint line clear too
  return [
    expand(mark, 16),
    expand({ left: 0, right: W, top: search.top, bottom: search.bottom }, 14),
    { left: 0, right: W, top: navTop - 12, bottom: H + 999 }
  ];
}

function layout(W, H) {
  const rand = seeded(Math.floor(Math.random() * 2 ** 31)); // a new arrangement on every visit
  const scale = Math.min(1.35, Math.max(0.85, Math.min(W, H * 0.6) / 390));
  const [markArea, searchArea, navArea] = blockedAreas(W, H);
  const focusX = (searchArea.left + searchArea.right) / 2;
  const focusY = (searchArea.top + searchArea.bottom) / 2;
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5; // -1..1, most near 0
  const placed = [];
  const cards = [];
  const corners = [[0, 0.06], [1, 0.12], [0, 0.86], [1, 0.8], [0.5, 1.02], [0.5, -0.04]];
  TIERS.forEach((tier) => {
    const wanted = Math.round(tier.count[0] + (tier.count[1] - tier.count[0]) * Math.min(1, (W * H) / (1440 * 900)));
    const blocked = tier.corners ? [markArea, searchArea] : [markArea, searchArea, navArea];
    let made = 0;
    for (let attempt = 0; attempt < 1500 && made < wanted; attempt += 1) {
      let w = (tier.min + rand() * (tier.max - tier.min)) * scale;
      if (tier.corners) w = Math.min(w, W * 0.36); // phones: big, but not half the screen
      const h = w * 1.5;
      const rot = (rand() - 0.5) * (tier.corners ? 24 : 34);
      const rad = Math.abs(rot) * Math.PI / 180;
      const bw = w * Math.cos(rad) + h * Math.sin(rad);
      const bh = w * Math.sin(rad) + h * Math.cos(rad);
      let cx;
      let cy;
      if (tier.corners) {
        const [fx, fy] = corners[made % corners.length];
        cx = fx * W + (fx === 0 ? 1 : fx === 1 ? -1 : 0) * bw * (0.05 + rand() * 0.2) + (fx === 0.5 ? (rand() - 0.5) * W * 0.5 : 0);
        cy = fy * H + (rand() - 0.5) * H * 0.08;
      } else if (tier.centred) {
        cx = focusX + gauss() * W * 0.62;
        cy = focusY + gauss() * H * 0.62;
        if (cx - bw / 2 < 2 || cx + bw / 2 > W - 2 || cy - bh / 2 < 2 || cy + bh / 2 > H - 2) continue;
      } else {
        cx = bw / 2 + 4 + rand() * (W - bw - 8);
        cy = bh / 2 + 4 + rand() * (H - bh - 8);
      }
      const box = { left: cx - bw / 2, right: cx + bw / 2, top: cy - bh / 2, bottom: cy + bh / 2 };
      const padded = expand(box, GAP / 2);
      if (blocked.some((b) => hits(padded, b)) || placed.some((p) => hits(padded, p))) continue;
      // A blurred corner poster is mostly off screen and soft at its edges: let sharp ones come closer.
      placed.push(tier.corners ? expand(box, -Math.min(bw, bh) * 0.18) : padded);
      cards.push({
        x: (cx / W) * 100, y: (cy / H) * 100, width: Math.round(w), depth: tier.depth + (rand() - 0.5) * 0.1,
        z: tier.z[0] + rand() * (tier.z[1] - tier.z[0]),
        blur: tier.blur[0] + rand() * (tier.blur[1] - tier.blur[0]), opacity: tier.opacity, rot,
        tilt: (rand() - 0.5) * 50,
        tiltX: (rand() - 0.5) * 30,
        drift: 10 + rand() * 10,
        delay: -rand() * 20,
        dx: (rand() - 0.5) * 8,
        dy: -3 - rand() * 4
      });
      made += 1;
    }
  });
  return cards.sort((a, b) => a.depth - b.depth);
}

/** Soft out-of-focus circles and specks of dust, scattered over the field. */
function bokeh(W, H) {
  const rand = Math.random;
  let html = '';
  for (let i = 0; i < 16; i += 1) {
    const size = Math.round(18 + rand() ** 2 * 110);
    const alpha = (0.035 + rand() * 0.07).toFixed(3);
    html += `<span class="pf-bokeh" style="left:${(rand() * 100).toFixed(1)}%;top:${(rand() * 100).toFixed(1)}%;width:${size}px;height:${size}px;--a:${alpha};--dur:${(14 + rand() * 12).toFixed(1)}s;--delay:${(-rand() * 20).toFixed(1)}s;--dx:${((rand() - 0.5) * 30).toFixed(0)}px;--dy:${(-10 - rand() * 30).toFixed(0)}px"></span>`;
  }
  return `<div class="pf-bokeh-layer">${html}</div>`;
}

// Floating dust: 64 specks drifting slowly upward on a canvas (as in the reference), drawn only
// while Home is on screen.
let dustStop = null;
function startDust(canvas) {
  if (dustStop) dustStop();
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let w = 0;
  let h = 0;
  const size = () => {
    const nw = canvas.clientWidth || window.innerWidth;
    const nh = canvas.clientHeight || window.innerHeight;
    if (nw === w && nh === h) return; // the keyboard does not change the field's size
    w = nw; h = nh; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  const specks = Array.from({ length: 64 }, () => ({
    x: Math.random() * w, y: Math.random() * h, r: Math.random() * 2.4 + 0.5,
    vx: (Math.random() - 0.5) * 0.18, vy: -Math.random() * 0.22 - 0.04, a: Math.random() * 0.45 + 0.08
  }));
  let raf = 0;
  const draw = () => {
    raf = 0;
    if (document.body.dataset.view !== 'home' || document.hidden) return;
    ctx.clearRect(0, 0, w, h);
    specks.forEach((p) => {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -10) p.y = h + 10;
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(220, 232, 255, ${p.a})`;
      ctx.fill();
    });
    raf = requestAnimationFrame(draw);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const observer = new MutationObserver(go);
  observer.observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  document.addEventListener('visibilitychange', go);
  window.addEventListener('resize', size);
  go();
  dustStop = () => { cancelAnimationFrame(raf); observer.disconnect(); document.removeEventListener('visibilitychange', go); window.removeEventListener('resize', size); };
}

// ---------- Christmas: 1 December to 6 January (or ?xmas=1 / ?xmas=0) ----------
export function isChristmasSeason(date = new Date()) {
  const forced = new URLSearchParams(location.search).get('xmas');
  if (forced === '1') return true;
  if (forced === '0') return false;
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}

// Falling snow in front of the posters: soft flakes of three sizes (big ones nearer, faster and
// softer), each swaying as it falls. Frame-rate independent; runs only while Home is on screen.
let snowStop = null;
function startSnow(canvas) {
  if (snowStop) snowStop();
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let w = 0;
  let h = 0;
  const size = () => {
    const nw = canvas.clientWidth || window.innerWidth;
    const nh = canvas.clientHeight || window.innerHeight;
    if (nw === w && nh === h) return;
    w = nw; h = nh; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  const count = Math.round(Math.min(140, Math.max(60, (w * h) / 9000)));
  const flake = (top = false) => {
    const depth = Math.random() ** 1.6;                // most flakes far and small
    return {
      x: Math.random() * w, y: top ? -10 - Math.random() * 40 : Math.random() * h,
      r: 0.7 + depth * 3.2, fall: 18 + depth * 55, sway: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2, speed: 0.6 + Math.random() * 1.2, a: 0.35 + depth * 0.5
    };
  };
  const flakes = Array.from({ length: count }, () => flake());
  let raf = 0;
  let last = 0;
  const draw = (now) => {
    raf = 0;
    if (document.body.dataset.view !== 'home' || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    ctx.clearRect(0, 0, w, h);
    flakes.forEach((f, i) => {
      f.phase += f.speed * dt;
      f.y += f.fall * dt;
      const x = f.x + Math.sin(f.phase) * f.sway;
      if (f.y > h + 10) flakes[i] = flake(true);
      const glow = ctx.createRadialGradient(x, f.y, 0, x, f.y, f.r * 1.8);
      glow.addColorStop(0, `rgba(255, 255, 255, ${f.a})`);
      glow.addColorStop(0.55, `rgba(240, 246, 255, ${f.a * 0.55})`);
      glow.addColorStop(1, 'rgba(240, 246, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, f.y, f.r * 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
    raf = requestAnimationFrame(draw);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const observer = new MutationObserver(go);
  observer.observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  document.addEventListener('visibilitychange', go);
  window.addEventListener('resize', size);
  go();
  snowStop = () => { cancelAnimationFrame(raf); observer.disconnect(); document.removeEventListener('visibilitychange', go); window.removeEventListener('resize', size); };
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
let drifters = [];

function placeDrifter(d) {
  d.el.style.transform = `translate(-50%, -50%) translate3d(${d.mx.toFixed(1)}px, ${d.my.toFixed(1)}px, ${d.z.toFixed(0)}px) rotateY(${d.tilt.toFixed(1)}deg) rotateX(${d.tiltX.toFixed(1)}deg) rotate(${(d.rot + d.spin).toFixed(1)}deg)`;
}

/** Moves every poster along its path by dt seconds; called from the camera loop (Home only). */
let fieldW = 0;
let fieldH = 0;
function stepDrifters(dt) {
  const W = fieldW || window.innerWidth;
  const H = fieldH || window.innerHeight;
  drifters.forEach((d) => {
    // A gentle wander: the heading turns a little all the time, so paths curve instead of running straight.
    const angle = d.turn * dt;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    [d.vx, d.vy] = [d.vx * cos - d.vy * sin, d.vx * sin + d.vy * cos];
    d.mx += d.vx * dt * d.k;
    d.my += d.vy * dt * d.k;
    d.spin += d.spinRate * dt;
    // Where it appears on screen (perspective from the centre), and wrap past the edges.
    const margin = d.w / d.k + 40;
    const sx = W / 2 + (d.baseX + d.mx - W / 2) / d.k;
    const sy = H / 2 + (d.baseY + d.my - H / 2) / d.k;
    if (sx < -margin) d.mx += (W + margin * 2) * d.k;
    else if (sx > W + margin) d.mx -= (W + margin * 2) * d.k;
    if (sy < -margin) d.my += (H + margin * 2) * d.k;
    else if (sy > H + margin) d.my -= (H + margin * 2) * d.k;
    placeDrifter(d);
  });
}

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
  let laidOutWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    // The on-screen keyboard only changes the height: leave the posters alone. A rotation (or a
    // desktop window resize) changes the width: lay them out again for the new shape.
    if (Math.abs(window.innerWidth - laidOutWidth) < 2) return;
    laidOutWidth = window.innerWidth;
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
  const seenUrls = new Set();
  const posters = (entries || []).filter((entry) => entry.posterUrl && !seenUrls.has(entry.posterUrl) && seenUrls.add(entry.posterUrl));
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
  // The field is 100lvh tall, which the on-screen keyboard does not change.
  fieldW = host.clientWidth || window.innerWidth;
  fieldH = host.clientHeight || window.innerHeight;
  const cards = layout(fieldW, fieldH);
  drifters = [];
  const layer = document.createElement('div');
  layer.className = 'pf-layer';
  const images = [];
  cards.forEach((card, index) => {
    const { opacity } = card;
    // Depth of field from the distance to the focal plane (z = 0, where the search box is): sharp
    // within ±60px, softer further back, very soft close to the lens.
    const blur = card.z > 60 ? (card.z - 60) * 0.038 : card.z < -60 ? (-card.z - 60) * 0.0055 : 0;
    // Posters turn a little toward the centre, so the field reads as one space around the search.
    const tilt = -((card.x - 50) / 50) * 20 + card.tilt * 0.3;
    const tiltX = ((card.y - 50) / 50) * 16 + card.tiltX * 0.3;
    // Real 3D: each poster sits at a depth z in a scene with perspective PERSPECTIVE, seen from the
    // screen centre. Its position and size are pre-shrunk by (P - z) / P so it projects exactly onto
    // the packed layout above; turning the scene then moves near and far posters against each other.
    const z = card.z;
    const k = (PERSPECTIVE - z) / PERSPECTIVE;
    const left = 50 + (card.x - 50) * k;
    const top = 50 + (card.y - 50) * k;
    const width = card.width * k;
    const el = document.createElement('div');
    el.className = 'pf-card';
    el.style.cssText = [
      `left:${left.toFixed(2)}%`, `top:${top.toFixed(2)}%`, `width:${width.toFixed(1)}px`, `--z:${z.toFixed(0)}px`,
      `--rot:${card.rot.toFixed(1)}deg`, `--tilt:${tilt.toFixed(1)}deg`, `--tiltx:${tiltX.toFixed(1)}deg`,
      `transition-delay:${Math.min(900, index * 28)}ms`,
      `--dx:${card.dx.toFixed(1)}px`, `--dy:${card.dy.toFixed(1)}px`,
      `--depth:${card.depth.toFixed(3)}`,
      `--dur:${card.drift.toFixed(1)}s`, `--delay:${card.delay.toFixed(1)}s`,
      `--o:${opacity.toFixed(2)}`,
      blur > 0.3 ? `filter:blur(${blur.toFixed(1)}px)` : '',
      `z-index:${Math.round(card.depth * 100)}`
    ].filter(Boolean).join(';');
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    const entry = posters[index % posters.length];
    img.src = entry.posterUrl;
    img.addEventListener('load', () => el.classList.add('is-in'), { once: true });
    el.appendChild(img);
    // Black tint so posters sink into the dark. Purely decorative: no title, no tap.
    el.insertAdjacentHTML('beforeend', '<span class="pf-tint"></span>');
    layer.appendChild(el);
    images.push(img);
    // Free drift: each poster wanders on its own slow path (near ones faster, like parallax), turns
    // slowly, and wraps round to the other side when it floats off screen.
    const speed = (6 + Math.random() * 10) * (0.5 + (card.depth || 0.5));
    const heading = Math.random() * Math.PI * 2;
    drifters.push({
      el, z, k, tilt, tiltX, rot: card.rot, baseX: (left / 100) * fieldW, baseY: (top / 100) * fieldH,
      w: width, mx: 0, my: 0, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
      turn: (Math.random() - 0.5) * 0.25, spin: 0, spinRate: (Math.random() - 0.5) * 3
    });
    placeDrifter(drifters[drifters.length - 1]);
  });
  const christmas = isChristmasSeason();
  host.innerHTML = `<canvas class="pf-dust"></canvas><div class="pf-vignette"></div>${christmas ? '<canvas class="pf-snow"></canvas>' : ''}<div class="pf-grain"></div>`;
  startDust(host.querySelector('.pf-dust'));
  if (christmas) startSnow(host.querySelector('.pf-snow'));
  host.appendChild(layer);
  host.classList.add('is-on');
  document.body.classList.add('has-poster-field');
  bindParallax(host, layer);
  // The sharp middle layer is what the eye sees first; wait for those (a few seconds at most).
  return whenImagesLoad(images.filter((_, i) => Math.abs(cards[i].z) <= 90), 10, 3000);
}

// Camera (learned from a 3D poster explorer): drag the field to orbit it, and it keeps gliding
// after you let go (inertia), easing on a spring; the mouse steers it on hover; tilting an Android
// phone steers it too; after a few idle seconds it sways gently by itself. The posters are purely
// decorative (no tap, no captions). The loop runs only while Home is on screen.
let cameraBound = false;
let cameraLayer = null;
function bindParallax(host, layer) {
  cameraLayer = layer;
  if (cameraBound) return;
  cameraBound = true;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0 };
  // Gyro: tilt relative to how the phone is being held (the neutral pose re-centres slowly), added
  // on top of the drag position, so both work together.
  const gyro = { x: 0, y: 0, ref: null, at: 0 };
  const drag = { on: false, id: null, sx: 0, sy: 0, bx: 0, by: 0, lx: 0, ly: 0, lt: 0, moved: false, t0: 0 };
  let lastInput = performance.now();
  let raf = 0;
  const clamp = (v) => Math.max(-1.4, Math.min(1.4, v));
  const onHome = () => document.body.dataset.view === 'home' && host.classList.contains('is-on') && !document.hidden;

  let lastFrame = 0;
  const frame = (now) => {
    if (!onHome()) { raf = 0; lastFrame = 0; return; }
    stepDrifters(lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0);
    lastFrame = now;
    if (!drag.on && (Math.abs(cam.vx) > 0.0004 || Math.abs(cam.vy) > 0.0004)) {
      cam.tx = clamp(cam.tx + cam.vx);
      cam.ty = clamp(cam.ty + cam.vy);
      cam.vx *= 0.92;
      cam.vy *= 0.92;
    }
    if (!drag.on && !reduced && now - lastInput > 3000 && now - gyro.at > 1500) {
      cam.tx += (Math.sin(now * 0.00045) * 0.22 - cam.tx) * 0.012;
      cam.ty += (Math.cos(now * 0.00038) * 0.16 - cam.ty) * 0.012;
    }
    const gyroOn = now - gyro.at < 1500;
    cam.x += (clamp(cam.tx + (gyroOn ? gyro.x : 0)) - cam.x) * 0.09;
    cam.y += (clamp(cam.ty + (gyroOn ? gyro.y : 0)) - cam.y) * 0.09;
    if (cameraLayer) {
      cameraLayer.style.transform = `translate3d(${(-cam.x * 30).toFixed(2)}px, ${(-cam.y * 22).toFixed(2)}px, 0) rotateX(${(-cam.y * 8).toFixed(2)}deg) rotateY(${(cam.x * 10).toFixed(2)}deg)`;
    }
    raf = requestAnimationFrame(frame);
  };
  const run = () => { if (!raf && onHome() && !reduced) raf = requestAnimationFrame(frame); };
  new MutationObserver(run).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  document.addEventListener('visibilitychange', run);
  run();

  host.addEventListener('pointerdown', (event) => {
    if (drag.on) return;
    lastInput = performance.now();
    Object.assign(drag, { on: true, id: event.pointerId, sx: event.clientX, sy: event.clientY, bx: cam.tx, by: cam.ty, lx: event.clientX, ly: event.clientY, lt: performance.now(), moved: false, t0: performance.now() });
    cam.vx = 0;
    cam.vy = 0;
    run();
  });
  window.addEventListener('pointermove', (event) => {
    if (!onHome()) return;
    if (drag.on && event.pointerId === drag.id) {
      const now = performance.now();
      const dt = Math.max(8, now - drag.lt);
      cam.tx = clamp(drag.bx + (event.clientX - drag.sx) / (window.innerWidth * 0.36));
      cam.ty = clamp(drag.by + (event.clientY - drag.sy) / (window.innerHeight * 0.36));
      cam.vx = ((event.clientX - drag.lx) / dt) * 0.03;
      cam.vy = ((event.clientY - drag.ly) / dt) * 0.03;
      Object.assign(drag, { lx: event.clientX, ly: event.clientY, lt: now });
      lastInput = now;
    } else if (!drag.on && event.pointerType === 'mouse') {
      cam.tx = clamp((event.clientX / window.innerWidth) * 2 - 1);
      cam.ty = clamp((event.clientY / window.innerHeight) * 2 - 1);
      lastInput = performance.now();
      run();
    }
  }, { passive: true });
  const release = (event) => {
    if (!drag.on || event.pointerId !== drag.id) return;
    drag.on = false;
  };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  window.addEventListener('deviceorientation', (event) => {
    if (event.gamma == null || event.beta == null || !onHome() || reduced) return;
    // Screen-relative axes, so it also feels right in landscape.
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0) % 360;
    let lr = event.gamma;
    let fb = event.beta;
    if (angle === 90) { lr = event.beta; fb = -event.gamma; } else if (angle === 270 || angle === -90) { lr = -event.beta; fb = event.gamma; } else if (angle === 180) { lr = -event.gamma; fb = -event.beta; }
    if (!gyro.ref) gyro.ref = { lr, fb };
    gyro.ref.lr += (lr - gyro.ref.lr) * 0.004; // the neutral pose follows slowly
    gyro.ref.fb += (fb - gyro.ref.fb) * 0.004;
    gyro.x = Math.max(-1, Math.min(1, (lr - gyro.ref.lr) / 22));
    gyro.y = Math.max(-1, Math.min(1, (fb - gyro.ref.fb) / 22));
    gyro.at = performance.now();
    run();
  }, { passive: true });
  // iPhone and iPad ask before sharing motion: ask once, on the first touch on Home (Safari only
  // allows the prompt from a tap). A "Don't allow" is remembered, so it never nags.
  const askMotion = () => {
    const request = window.DeviceOrientationEvent?.requestPermission;
    if (typeof request !== 'function') return;
    let asked = false;
    try { asked = localStorage.getItem('posterboxd_motion_asked') === '1'; } catch { /* private mode */ }
    if (asked) return;
    try { localStorage.setItem('posterboxd_motion_asked', '1'); } catch { /* private mode */ }
    request.call(window.DeviceOrientationEvent).catch(() => {});
  };
  // touchend and click count as a user gesture in Safari (pointerdown does not reliably).
  host.addEventListener('touchend', askMotion, { once: true });
  host.addEventListener('click', askMotion, { once: true });
}
