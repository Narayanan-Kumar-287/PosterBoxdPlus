// Fallback for CanvasRenderingContext2D.filter on browsers without it (iPhone Safari).
// Safari ignores `ctx.filter`, so blurred glass, dimmed backdrops and tinted art were drawn
// unfiltered on iPhone while Android (Chrome) looked right. When the property is missing this
// adds it and applies the filters PosterBoxd uses — blur, brightness, contrast, saturate,
// sepia and grayscale — to drawImage(), which is how every filter in the app is used.
//
// Blur: draw small, then scale back up with smoothing (GPU-fast, close to a Gaussian).
// Colour: per-pixel CSS filter formulas. Results are cached per image + filter + size.

const MAX_CACHE_ENTRIES = 24;

function parseFilter(value) {
  const ops = [];
  const pattern = /([a-z-]+)\(\s*([-\d.]+)\s*(px|%|deg)?\s*\)/gi;
  let match;
  while ((match = pattern.exec(String(value || '')))) {
    const name = match[1].toLowerCase();
    let amount = parseFloat(match[2]);
    if (!Number.isFinite(amount)) continue;
    if (match[3] === '%') amount /= 100;
    if (['blur', 'brightness', 'contrast', 'saturate', 'sepia', 'grayscale'].includes(name)) ops.push({ name, amount });
  }
  return ops;
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Applies colour filters in order, in place, using the CSS Filter Effects formulas. */
function applyColourOps(canvas, ops) {
  if (!ops.length) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = imageData.data;
  for (const { name, amount: a } of ops) {
    if (name === 'brightness') {
      for (let i = 0; i < px.length; i += 4) { px[i] *= a; px[i + 1] *= a; px[i + 2] *= a; }
    } else if (name === 'contrast') {
      const offset = 128 * (1 - a);
      for (let i = 0; i < px.length; i += 4) { px[i] = px[i] * a + offset; px[i + 1] = px[i + 1] * a + offset; px[i + 2] = px[i + 2] * a + offset; }
    } else {
      let m;
      if (name === 'saturate') {
        m = [0.213 + 0.787 * a, 0.715 - 0.715 * a, 0.072 - 0.072 * a,
          0.213 - 0.213 * a, 0.715 + 0.285 * a, 0.072 - 0.072 * a,
          0.213 - 0.213 * a, 0.715 - 0.715 * a, 0.072 + 0.928 * a];
      } else if (name === 'grayscale') {
        const g = 1 - Math.min(1, a);
        m = [0.2126 + 0.7874 * g, 0.7152 - 0.7152 * g, 0.0722 - 0.0722 * g,
          0.2126 - 0.2126 * g, 0.7152 + 0.2848 * g, 0.0722 - 0.0722 * g,
          0.2126 - 0.2126 * g, 0.7152 - 0.7152 * g, 0.0722 + 0.9278 * g];
      } else { // sepia
        const s = 1 - Math.min(1, a);
        m = [0.393 + 0.607 * s, 0.769 - 0.769 * s, 0.189 - 0.189 * s,
          0.349 - 0.349 * s, 0.686 + 0.314 * s, 0.168 - 0.168 * s,
          0.272 - 0.272 * s, 0.534 - 0.534 * s, 0.131 + 0.869 * s];
      }
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2];
        px[i] = m[0] * r + m[1] * g + m[2] * b;
        px[i + 1] = m[3] * r + m[4] * g + m[5] * b;
        px[i + 2] = m[6] * r + m[7] * g + m[8] * b;
      }
    }
  }
  ctx.putImageData(imageData, 0, 0); // Uint8ClampedArray clamps to 0–255
}

/** Draws `image`'s source rect into a canvas of `width`×`height` (destination size in canvas pixels) with the filter applied. */
function renderFiltered(image, sx, sy, sw, sh, width, height, ops, nativeDrawImage) {
  const blur = ops.filter((op) => op.name === 'blur').reduce((sum, op) => sum + Math.max(0, op.amount), 0);
  const colourOps = ops.filter((op) => op.name !== 'blur');
  // Work below full size: blur hides detail anyway, and it keeps the colour pass cheap.
  const factor = blur > 0 ? Math.max(1, blur / 2.2) : Math.max(1, Math.max(width, height) / 1400);
  let canvas = makeCanvas(width / factor, height / factor);
  let ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (blur > 0) {
    // Step down by halves first so the small copy averages the whole image (no aliasing).
    let source = image, srcX = sx, srcY = sy, srcW = sw, srcH = sh;
    while (srcW / 2 > canvas.width * 1.5 && srcH / 2 > canvas.height * 1.5) {
      const half = makeCanvas(srcW / 2, srcH / 2);
      const hctx = half.getContext('2d');
      hctx.imageSmoothingQuality = 'high';
      nativeDrawImage.call(hctx, source, srcX, srcY, srcW, srcH, 0, 0, half.width, half.height);
      source = half; srcX = 0; srcY = 0; srcW = half.width; srcH = half.height;
    }
    nativeDrawImage.call(ctx, source, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);
    // Two smoothing passes (down/up by 2) soften the box look of a single resample.
    for (let pass = 0; pass < 2; pass += 1) {
      const tiny = makeCanvas(canvas.width / 2, canvas.height / 2);
      const tctx = tiny.getContext('2d');
      tctx.imageSmoothingQuality = 'high';
      nativeDrawImage.call(tctx, canvas, 0, 0, tiny.width, tiny.height);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      nativeDrawImage.call(ctx, tiny, 0, 0, canvas.width, canvas.height);
    }
  } else {
    nativeDrawImage.call(ctx, image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  }
  applyColourOps(canvas, colourOps);
  return canvas;
}

export function canvasSupportsFilter() {
  return typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
}

/** Installs the fallback when `ctx.filter` is missing. Returns true if it was installed. */
export function installCanvasFilterFallback() {
  if (typeof CanvasRenderingContext2D === 'undefined' || canvasSupportsFilter()) return false;
  const proto = CanvasRenderingContext2D.prototype;
  const nativeDrawImage = proto.drawImage;
  const nativeSave = proto.save;
  const nativeRestore = proto.restore;
  const current = new WeakMap(); // context -> filter string
  const stacks = new WeakMap();  // context -> saved filters (save/restore carry the filter, as natively)
  const cache = new WeakMap();   // image -> Map(key -> canvas)

  Object.defineProperty(proto, 'filter', {
    configurable: true,
    get() { return current.get(this) || 'none'; },
    set(value) { current.set(this, String(value || 'none').trim() || 'none'); }
  });
  proto.save = function save() {
    if (!stacks.has(this)) stacks.set(this, []);
    stacks.get(this).push(current.get(this) || 'none');
    return nativeSave.call(this);
  };
  proto.restore = function restore() {
    const stack = stacks.get(this);
    if (stack && stack.length) current.set(this, stack.pop());
    return nativeRestore.call(this);
  };
  proto.drawImage = function drawImage(image, ...args) {
    const filter = current.get(this);
    const ops = filter && filter !== 'none' ? parseFilter(filter) : [];
    if (!ops.length) return nativeDrawImage.call(this, image, ...args);

    const iw = image.naturalWidth || image.videoWidth || image.width;
    const ih = image.naturalHeight || image.videoHeight || image.height;
    let sx = 0, sy = 0, sw = iw, sh = ih, dx, dy, dw, dh;
    if (args.length >= 8) [sx, sy, sw, sh, dx, dy, dw, dh] = args;
    else if (args.length >= 4) [dx, dy, dw, dh] = args;
    else { [dx, dy] = args; dw = iw; dh = ih; }
    if (!iw || !ih || !dw || !dh) return undefined;

    // Size the filtered copy to the destination's size in canvas pixels (blur radii are in those units).
    const transform = this.getTransform ? this.getTransform() : { a: 1, d: 1 };
    const scaleX = Math.hypot(transform.a, transform.b || 0) || 1;
    const scaleY = Math.hypot(transform.c || 0, transform.d) || 1;
    const width = Math.min(4096, Math.abs(dw * scaleX));
    const height = Math.min(4096, Math.abs(dh * scaleY));
    const scaledOps = ops.map((op) => (op.name === 'blur' ? { ...op, amount: op.amount * Math.sqrt(scaleX * scaleY) } : op));

    // Only images are cached: a canvas source can be redrawn between calls.
    const cacheable = typeof HTMLImageElement !== 'undefined' && image instanceof HTMLImageElement;
    const key = `${filter}|${sx},${sy},${sw},${sh}|${Math.round(width)}x${Math.round(height)}`;
    let filtered = cacheable ? cache.get(image)?.get(key) : null;
    if (!filtered) {
      filtered = renderFiltered(image, sx, sy, sw, sh, width, height, scaledOps, nativeDrawImage);
      if (cacheable) {
        if (!cache.has(image)) cache.set(image, new Map());
        const perImage = cache.get(image);
        perImage.set(key, filtered);
        if (perImage.size > MAX_CACHE_ENTRIES) perImage.delete(perImage.keys().next().value);
      }
    }
    return nativeDrawImage.call(this, filtered, 0, 0, filtered.width, filtered.height, dx, dy, dw, dh);
  };
  return true;
}
