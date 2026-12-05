export const CUSTOM_LOGO_SVG_DATA = `data:image/svg+xml;utf8,` + encodeURIComponent(`
  <svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
    <rect width="1024" height="1024" rx="220" fill="#1C1B1A"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M270 196H556C718 196 814 290 814 432C814 574 718 668 556 668H402V828C402 848 386 864 366 864H270C250 864 234 848 234 828V232C234 212 250 196 270 196ZM402 332V532H544C624 532 674 494 674 432C674 370 624 332 544 332H402ZM268 272H330V334H268V272ZM268 386H330V448H268V386ZM268 500H330V562H268V500ZM268 614H330V676H268V614ZM268 728H330V790H268V728Z" fill="#F4EFE6"/>
  </svg>
`);

export const APP_VERSION = 'v1.7.0';
export const RELEASE_DATE = '2026-12-05';
export const CURRENT_RELEASE_NOTES = Object.freeze([
  'Show on poster: switch the rating, director, cast, genre, runtime and format badge on or off, and pick an accent colour.',
  'Styles in a best-first order, a Random button, and each style keeps its own look. Marquee is retired.',
  'Choose each Contact Sheet frame, a punchline font for Verdict Tape, and cast photos in Spatial, Glass Stack and Split Spread.',
  'Better search: exact titles and films in your language first (try “Dude 2025”), and results you can close.',
  'Fixed on iPhone: blurred and tinted styles now look as they do on Android, and saving from Move no longer includes the guides.'
]);

// Ordered best-looking first (the style tray, swipe and arrows follow this order).
export const ARCHETYPE_NAMES = Object.freeze({
  floatingticket: '1 / 21 · Floating Vintage Ticket',
  editorial: '2 / 21 · Full-Bleed Editorial',
  receipt: '3 / 21 · Thermal Cinema Receipt',
  billboard: '4 / 21 · Press Billboard',
  brutalist: '5 / 21 · Brutalist Verdict Tape',
  glassplayer: '6 / 21 · Glass Media Player',
  spatial: '7 / 21 · Spatial Glass Window',
  criterion: '8 / 21 · Criterion Arthouse Split',
  archivepass: '9 / 21 · Instant-Photo Archive Pass',
  splitspread: '10 / 21 · Split-Tone Spread',
  classic: '11 / 21 · Classic Centered',
  contactsheet: '12 / 21 · 35mm Contact Sheet',
  polaroid: '13 / 21 · Polaroid Gallery Frame',
  swissgrid: '14 / 21 · Swiss Archival Grid',
  iosglass: '15 / 21 · Apple iOS Glass Card',
  glassstack: '16 / 21 · Glass Widget Stack',
  archivestub: '17 / 21 · 35mm Archive Stub',
  ticket: '18 / 21 · Full Cinema Ticket Stub',
  vippass: '19 / 21 · VIP Screening Pass',
  scoreboard: '20 / 21 · Big Score & One-Liner',
  retro: '21 / 21 · 70s Retro Grindhouse'
});

export const ARCHETYPE_KEYS = Object.keys(ARCHETYPE_NAMES);

// Which editor settings change each style. Measured: each setting was changed alone on every style
// and listed where it visibly changed the poster, so the editor only offers controls that do something.
// Keys: brightness, vignette, logo, palette, artsize, textsize, imagex, imagey (move the photo inside
// its frame), reviewlength, and show-<element> for the Details › Show on poster switches (rating,
// director, cast, genre, runtime, format; Big Score and Receipt keep their rating: it is the design),
// and art-poster / art-backdrop for the Artwork tabs (measured: swapping that image changes the poster). Film grain, footer, aspect ratio and Move apply to every style.
export const STYLE_SETTINGS = Object.freeze({
  floatingticket: ['brightness', 'artsize', 'textsize', 'logo', 'reviewlength', 'show-rating', 'show-director', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'art-backdrop', 'imagex', 'imagey'],
  classic: ['brightness', 'artsize', 'textsize', 'vignette', 'palette', 'reviewlength', 'show-rating', 'show-director', 'show-cast', 'show-runtime', 'show-format', 'art-poster', 'art-backdrop', 'imagex', 'imagey'],
  editorial: ['brightness', 'textsize', 'vignette', 'logo', 'palette', 'reviewlength', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'imagex', 'imagey'],
  polaroid: ['artsize', 'textsize', 'imagey', 'reviewlength', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'imagex'],
  criterion: ['artsize', 'textsize', 'imagex', 'reviewlength', 'show-rating', 'show-director', 'show-cast', 'show-runtime', 'show-format', 'art-backdrop', 'imagey'],
  ticket: ['artsize', 'textsize', 'imagex', 'vignette', 'palette', 'reviewlength', 'show-rating', 'show-director', 'show-genre', 'show-runtime', 'show-format', 'art-backdrop', 'imagey'],
  iosglass: ['brightness', 'artsize', 'textsize', 'vignette', 'palette', 'reviewlength', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'art-backdrop', 'imagex', 'imagey'],
  scoreboard: ['textsize', 'vignette', 'palette', 'reviewlength', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'art-backdrop', 'imagex', 'imagey'],
  retro: ['artsize', 'textsize', 'imagey', 'reviewlength', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'imagex'],
  vippass: ['artsize', 'textsize', 'imagex', 'vignette', 'palette', 'reviewlength', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-backdrop', 'imagey'],
  brutalist: ['punchfont', 'brightness', 'textsize', 'imagex', 'palette', 'show-rating', 'show-director', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'imagey'],
  contactsheet: ['frames', 'brightness', 'textsize', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-backdrop', 'imagex', 'imagey'],
  glassplayer: ['brightness', 'artsize', 'textsize', 'vignette', 'logo', 'palette', 'reviewlength', 'show-rating', 'show-director', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'imagex', 'imagey'],
  receipt: ['artsize', 'textsize', 'reviewlength', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-backdrop', 'imagex', 'imagey'],
  swissgrid: ['brightness', 'artsize', 'textsize', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-backdrop', 'imagex', 'imagey'],
  billboard: ['brightness', 'textsize', 'imagex', 'logo', 'show-rating', 'show-director', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'imagey'],
  archivestub: ['brightness', 'artsize', 'textsize', 'imagex', 'show-rating', 'show-director', 'show-runtime', 'show-format', 'art-backdrop', 'imagey'],
  spatial: ['brightness', 'artsize', 'textsize', 'imagey', 'logo', 'palette', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'art-backdrop', 'imagex'],
  glassstack: ['brightness', 'artsize', 'textsize', 'imagex', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'imagey'],
  splitspread: ['brightness', 'artsize', 'textsize', 'imagex', 'show-rating', 'show-director', 'show-cast', 'show-genre', 'show-runtime', 'show-format', 'art-poster', 'art-backdrop', 'imagey'],
  archivepass: ['brightness', 'artsize', 'textsize', 'imagex', 'show-rating', 'show-director', 'show-runtime', 'show-format', 'art-backdrop', 'imagey']
});

export function styleUsesSetting(archetype, setting) {
  if (setting === 'qr') return QR_CODE_ARCHETYPES.has(archetype);
  return (STYLE_SETTINGS[archetype] || []).includes(setting);
}

// Styles where the review QR code is part of the design (a ticket, pass, receipt, grid or card).
// Everywhere else it floated loose or collided with the layout, so it is not drawn.
export const QR_CODE_ARCHETYPES = new Set([
  'ticket', 'vippass', 'receipt', 'contactsheet', 'swissgrid', 'archivestub', 'spatial', 'glassstack', 'splitspread'
]);

export function styleShowsQrCode(archetype) {
  return QR_CODE_ARCHETYPES.has(archetype);
}

export const EXTENDED_REVIEW_ARCHETYPES = new Set(['polaroid', 'iosglass', 'vippass']);
export const DEFAULT_REVIEW_CHARACTER_LIMIT = 220;
// Imported reviews up to this length are used whole as the poster quote instead of being split.
export const WHOLE_REVIEW_AS_QUOTE_LIMIT = 280;
export const EXTENDED_REVIEW_CHARACTER_LIMIT = 500;
export const DEFAULT_DETAILED_REVIEW_CHARACTER_LIMIT = 500;
export const MIN_DETAILED_REVIEW_CHARACTER_LIMIT = 1;
export const MAX_DETAILED_REVIEW_CHARACTER_LIMIT = 10000;

export const DEFAULT_DETAILED_REVIEW_CHARACTER_LIMITS = Object.freeze({
  floatingticket: 350,
  classic: 350,
  editorial: 350,
  polaroid: 770,
  criterion: 450,
  ticket: 500,
  iosglass: 500,
  scoreboard: 500,
  retro: 500,
  vippass: 750,
  brutalist: 350,
  contactsheet: 350,
  glassplayer: 400,
  receipt: 450,
  swissgrid: 350,
  billboard: 350,
  archivestub: 350,
  spatial: 350,
  glassstack: 350,
  splitspread: 350,
  archivepass: 350,
  design12: 350
});

export const DEFAULT_DETAILED_REVIEW_CHARACTER_LIMITS_BY_NUMBER = Object.freeze([
  350, 350, 350, 770, 450, 500, 500, 500, 500, 280, 750, 350
]);

export function getDefaultDetailedReviewCharacterLimit(archetype) {
  return DEFAULT_DETAILED_REVIEW_CHARACTER_LIMITS[archetype] || DEFAULT_DETAILED_REVIEW_CHARACTER_LIMIT;
}

export function getReviewCharacterLimit(archetype) {
  return EXTENDED_REVIEW_ARCHETYPES.has(archetype)
    ? EXTENDED_REVIEW_CHARACTER_LIMIT
    : DEFAULT_REVIEW_CHARACTER_LIMIT;
}

export const STORY_SAFE_ZONE = Object.freeze({
  width: 1080,
  height: 1920,
  dangerTop: 155,
  dangerBottom: 155,
  safeHeight: 1610,
  safeTop: 155,
  safeBottom: 1765
});

// Verdict Tape punchline fonts (Details › Punchline font). `css(px)` is the canvas font string.
export const PUNCHLINE_FONTS = Object.freeze({
  anton: { label: 'Anton', css: (px) => `400 ${px}px "Anton", "Archivo Black", "Arial Black", sans-serif` },
  bebas: { label: 'Bebas', css: (px) => `400 ${Math.round(px * 1.08)}px "Bebas Neue", "Anton", sans-serif` },
  archivo: { label: 'Archivo', css: (px) => `400 ${Math.round(px * 0.82)}px "Archivo Black", "Arial Black", sans-serif` },
  marker: { label: 'Marker', css: (px) => `400 ${Math.round(px * 0.8)}px "Permanent Marker", "Anton", sans-serif` },
  syne: { label: 'Syne', css: (px) => `800 ${Math.round(px * 0.86)}px "Syne", sans-serif` },
  serif: { label: 'Serif', css: (px) => `italic 400 ${Math.round(px * 1.05)}px "Instrument Serif", Georgia, serif` }
});
export function punchlineFontCss(key, px) {
  return (PUNCHLINE_FONTS[key] || PUNCHLINE_FONTS.anton).css(px);
}
