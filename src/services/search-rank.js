// Search ranking (pure, so it can be unit-tested).
// TMDB returns each list (movies, TV) in its own relevance order. Merging them by worldwide
// popularity and keeping 6 buried exact matches from smaller film industries (searching "Dude"
// missed the 2025 Tamil film under bigger titles with the same name). Results are now ranked by
// exact or starting title match, TMDB's own order, films in the visitor's region's languages, a
// "Title 2025" year, and only then popularity; up to 10 are shown.
export const REGION_LANGUAGES = {
  IN: ['ta', 'hi', 'te', 'ml', 'kn', 'bn', 'mr', 'pa'], LK: ['si', 'ta'], PK: ['ur', 'pa'], BD: ['bn'],
  KR: ['ko'], JP: ['ja'], CN: ['zh', 'cn'], TW: ['zh'], HK: ['cn', 'zh'], TH: ['th'], ID: ['id'], PH: ['tl'],
  FR: ['fr'], ES: ['es'], MX: ['es'], AR: ['es'], BR: ['pt'], PT: ['pt'], DE: ['de'], IT: ['it'], TR: ['tr'], RU: ['ru'],
  NG: ['yo', 'ha', 'ig'], EG: ['ar'], SA: ['ar'], AE: ['ar', 'hi', 'ml'], IR: ['fa']
};
export const normalise = (value) => String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** "Dude 2025" or "Dude (2025)" -> { text: 'Dude', year: '2025' }; a year from 1900 to next year only. */
export function splitQueryYear(query) {
  const trimmed = String(query).trim();
  const match = trimmed.match(/^(.*\S)\s+\(?(\d{4})\)?$/);
  const year = match ? Number(match[2]) : 0;
  return year >= 1900 && year <= new Date().getFullYear() + 1 ? { text: match[1], year: match[2] } : { text: trimmed, year: '' };
}

export function rankSearchResults(movies, shows, query, { year = '', languages = [], typed = '' } = {}) {
  const q = normalise(query);
  const full = normalise(typed); // the whole query as typed, for titles that end in a number
  const score = (item, index) => {
    const titles = [item.title, item.name, item.original_title, item.original_name].map(normalise);
    const itemYear = (item.release_date || item.first_air_date || '').slice(0, 4);
    let points = 3 / (index + 1);                                   // TMDB's relevance order
    if (full && titles.includes(full)) points += 6;                 // "Wonder Woman 1984" typed in full
    if (titles.includes(q)) points += 4;                             // exact title
    else if (titles.some((t) => t.startsWith(`${q} `))) points += 1.5;
    if (year && itemYear === year) points += 4;
    if (languages.includes(item.original_language)) points += 1.5;   // the visitor's film industries
    if (item.poster_path) points += 0.5;
    points += Math.log10((item.popularity || 0) + 1) * 0.6;          // popularity only breaks ties
    return points;
  };
  return [
    ...(movies || []).map((m, i) => ({ ...m, media_type: 'movie', _score: score(m, i) })),
    ...(shows || []).map((t, i) => ({ ...t, media_type: 'tv', _score: score(t, i) }))
  ].sort((a, b) => b._score - a._score);
}

