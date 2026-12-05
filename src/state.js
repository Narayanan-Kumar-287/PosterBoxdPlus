import {
  DEFAULT_DETAILED_REVIEW_CHARACTER_LIMIT,
  getDefaultDetailedReviewCharacterLimit,
  MAX_DETAILED_REVIEW_CHARACTER_LIMIT,
  MIN_DETAILED_REVIEW_CHARACTER_LIMIT
} from './constants.js';

function getStoredValue(key, fallback = '') {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch (error) {
    return fallback;
  }
}

function getStoredJson(key, fallback) {
  try {
    return JSON.parse(window.localStorage.getItem(key) || JSON.stringify(fallback));
  } catch (error) {
    return fallback;
  }
}

export const state = {
  currentView: 'home',
  hasSelectedMedia: false,
  archetype: 'floatingticket', // first style in ARCHETYPE_NAMES
  aspectRatio: '9:16',
  mediaType: 'movie',
  tmdbId: null,
  title: '',
  year: '',
  director: '',
  writer: '',
  dop: '',
  music: '',
  cast: '',
  genre: '',
  runtime: '',
  spine: '',
  episodeTitle: '',
  seasonNumber: '',
  episodeNumber: '',
  _baseTvDetails: null,
  _currentSeasonData: null,
  _currentSeasonAssets: null,
  rating: 0,
  isLiked: false,
  medium: 'THEATER',
  watchedAt: '',
  review: '',
  detailedReview: '',
  detailedReviewCharacterLimits: getStoredJson('posterboxd_detailed_review_limits_v2', {}),
  detailedReviewCharacterLimit: Math.min(
    MAX_DETAILED_REVIEW_CHARACTER_LIMIT,
    Math.max(
      MIN_DETAILED_REVIEW_CHARACTER_LIMIT,
      Number(getStoredJson('posterboxd_detailed_review_limits_v2', {})?.floatingticket) || getDefaultDetailedReviewCharacterLimit('floatingticket') || DEFAULT_DETAILED_REVIEW_CHARACTER_LIMIT
    )
  ),
  showDetailedReview: true,
  username: getStoredValue('posterboxd_username'),
  watchedDate: new Date().toISOString().split('T')[0],
  tags: '',
  posters: [],
  backdrops: [],
  logos: [],
  selectedPosterIndex: 0,
  selectedBackdropIndex: 0,
  selectedLogoIndex: 0,
  useLogoImage: true,
  posterImg: null,
  backdropImg: null,
  logoImg: null,
  palette: ['#1C1B1A', '#2D2B28', '#8C857B', '#C9C2B5', '#F4EFE6'],
  tintBackdropWithPalette: true,
  gradientOverlay: true,
  filmGrain: true,
  showQrCode: false,
  footerItems: {
    username: true,
    posterboxd: true,
    letterboxd: true,
    venue: true
  },
  isFromLetterboxd: false,
  // Details › Show on poster: { rating, director, cast, genre, runtime, format } — false hides it.
  posterElements: {},
  // Colour › Accent: null = colours sampled from the artwork, or a '#RRGGBB' chosen by the user.
  accentColor: null,
  punchlineFont: 'anton', // Verdict Tape
  frameStills: [], // Contact Sheet: [, frame 2 URL, frame 3 URL] chosen in Artwork; empty = automatic
  // Cast and crew headshots by name (TMDB profile images), for styles that list people.
  peoplePhotoUrls: {},
  isRatingLocked: false,
  letterboxdUrl: '',
  backdropBrightness: 55,
  backdropBlur: 14,
  posterScale: 1.0,
  posterOffsetX: 0,
  posterOffsetY: 0,
  posterRadius: 20,
  fontScale: 1.0,
  sectionSpacing: 1.0,
  footerScale: 1.0,
  isInteractiveEdit: false,
  showSafeZoneGuide: false,
  selectedElementId: null,
  elementTransformsByArchetype: getStoredJson('posterboxd_transforms_v3', {}),
  hitBoxes: []
};

export function resetMediaState() {
  state.tmdbId = null;
  state.title = '';
  state.year = '';
  state.director = '';
  state.writer = '';
  state.dop = '';
  state.music = '';
  state.cast = '';
  state.genre = '';
  state.runtime = '';
  state.spine = '';
  state.episodeTitle = '';
  state.seasonNumber = '';
  state.episodeNumber = '';
  state._baseTvDetails = null;
  state._currentSeasonData = null;
  state._currentSeasonAssets = null;
  state.review = '';
  state.detailedReview = '';
  state.posters = [];
  state.backdrops = [];
  state.logos = [];
  state.selectedPosterIndex = 0;
  state.selectedBackdropIndex = 0;
  state.selectedLogoIndex = 0;
  state.posterImg = null;
  state.backdropImg = null;
  state.logoImg = null;
  state.palette = ['#1C1B1A', '#2D2B28', '#8C857B', '#C9C2B5', '#F4EFE6'];
  state.posterOffsetX = 0;
  state.posterOffsetY = 0;
  state.peoplePhotoUrls = {};
  state.accentColor = null; // a new film starts with colours from its own artwork
  state.frameStills = []; // Contact Sheet frames 2 and 3 picked by hand (URLs), per film
}

export { getStoredValue };
