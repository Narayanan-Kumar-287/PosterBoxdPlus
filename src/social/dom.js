// Tiny DOM builder. User content is only ever set as text, never parsed as HTML.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  Object.entries(props || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else el.setAttribute(key, value === true ? '' : String(value));
  });
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return el;
}

export const icon = (name, extra = '') => h('i', { class: `fa-solid fa-${name} ${extra}`.trim(), 'aria-hidden': 'true' });

const AVATAR_COLORS = ['#00E054', '#40BCF4', '#FF8000', '#E9446A', '#A78BFA', '#F5C518', '#2DD4BF'];

export function avatar(user, size = 40) {
  const handle = user?.handle || '?';
  let hash = 0;
  for (const char of handle) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const letter = (user?.displayName || handle).trim().charAt(0).toUpperCase() || '?';
  return h('span', {
    class: 'pbx-avatar',
    style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:${AVATAR_COLORS[hash % AVATAR_COLORS.length]}`,
    'aria-hidden': 'true',
    text: letter
  });
}

export function timeAgo(timestamp) {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return 'just now';
  const units = [['y', 31536000], ['mo', 2592000], ['w', 604800], ['d', 86400], ['h', 3600], ['m', 60]];
  for (const [label, size] of units) if (seconds >= size) return `${Math.floor(seconds / size)}${label}`;
  return 'just now';
}

export function stars(rating) {
  if (rating === null || rating === undefined) return '';
  const full = Math.floor(rating);
  return '★'.repeat(full) + (rating - full >= 0.5 ? '½' : '');
}
