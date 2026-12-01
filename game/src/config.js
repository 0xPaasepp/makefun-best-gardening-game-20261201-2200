// SUNNY ROWS — every tuning number, colour and layout rect in one place.
// The garden is a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One season lasts this many days; the season ends after the last day is slept through. */
export const SEASON_DAYS = 10;

/** Coins earned from selling harvest this season to reach the season goal. */
export const SEASON_GOAL = 150;

export const START_COINS = 20;
export const START_SEEDS = 2;

/** The watering can's capacity, in plots watered per fill. */
export const CAN_CAPACITY = 10;

/** A plot's moisture runs 0..2; watering adds one, a night drinks one, rain fills it. */
export const MOISTURE_MAX = 2;
/** Nights in a row a planted crop goes unwatered before it withers. */
export const DRY_NIGHTS_TO_WITHER = 2;

/** How much growth a watered crop gains in one night (per crop's own pace, below). */
export const GROWTH = {
  /** A crop in its favourite season grows at its full pace. */
  favourite: 1.0,
  /** A crop out of season grows this much slower — still finishable if it is
   *  planted on day 1 and watered every night, which is the gamble. */
  offSeason: 0.6,
  /** An unwatered crop barely grows at all. */
  thirsty: 0.1,
  /** What aphids eat from a crop left with them overnight. */
  aphidBite: 0.5,
};

/** A night's chance an empty plot sprouts a weed, and a planted crop gains aphids. */
export const OVERNIGHT = { weedChance: 0.12, aphidChance: 0.15 };

/**
 * The five crops. `grow` is the growth a crop needs to be ready (one watered
 * night in its favourite season gives 1.0); `stages` is how many visible
 * growth stages it shows; `seasons` names the seasons it loves, in order
 * Spring, Summer, Autumn — this game plays one Spring season, so Tomatoes,
 * Sunflowers and Pumpkins are the slow-but-valuable out-of-season gamble,
 * while Lettuce and Carrots are the quick Spring earners.
 */
export const CROPS = [
  { id: 'lettuce', name: 'Lettuce', grow: 2, stages: 4, seedPrice: 3, sellPrice: 8, seasons: ['Spring'], leaf: '#7ed957', fruit: '#a8e063', shape: 'rosette' },
  { id: 'carrot', name: 'Carrot', grow: 3, stages: 4, seedPrice: 4, sellPrice: 12, seasons: ['Spring', 'Autumn'], leaf: '#4da34d', fruit: '#f59e42', shape: 'root' },
  { id: 'tomato', name: 'Tomato', grow: 4, stages: 4, seedPrice: 6, sellPrice: 20, seasons: ['Summer'], leaf: '#3f7d3a', fruit: '#e5534b', shape: 'vine' },
  { id: 'sunflower', name: 'Sunflower', grow: 3, stages: 4, seedPrice: 5, sellPrice: 15, seasons: ['Summer'], leaf: '#4d8a3f', fruit: '#f2c94c', shape: 'tall' },
  { id: 'pumpkin', name: 'Pumpkin', grow: 5, stages: 4, seedPrice: 8, sellPrice: 30, seasons: ['Autumn'], leaf: '#3f7d3a', fruit: '#ef7d1a', shape: 'mound' },
];

export const SEASONS = [
  { name: 'Spring', sky: '#bfe3a8', soil: '#8a6b48', soilWet: '#6b4f33' },
];

/** Weather a day can have; rain waters every plot for free. */
export const WEATHER = {
  sunny: { label: 'Sunny', glyph: '☀', waters: false },
  cloudy: { label: 'Cloudy', glyph: '☁', waters: false },
  rainy: { label: 'Rainy', glyph: '☂', waters: true },
};
export const WEATHER_KINDS = ['sunny', 'cloudy', 'rainy'];

/** The garden beds: 5 columns by 4 rows of plots. */
export const BEDS = { x: 296, y: 128, cols: 5, rows: 4, plotWidth: 176, plotHeight: 108, gapX: 12, gapY: 12 };

/** The left sidebar: seed packets above, harvest basket below. */
export const SIDEBAR = { x: 16, y: 128, width: 260 };
export const SEED_ROW = { height: 46, gap: 6 };
export const HARVEST_ROW = { height: 30, gap: 4 };

/** The top bar and the season calendar strip beneath it. */
export const TOPBAR = { height: 56 };
export const CALENDAR = { x: 16, y: 64, width: 1248, height: 52, labelWidth: 96 };

/** The bottom bar: the hand, the hints, the pond and the End Day button. */
export const BOTTOMBAR = { y: 612, height: 92 };
export const HAND = { x: 296, y: 624, width: 300, height: 68 };
export const POND = { x: 1050, y: 624, width: 96, height: 68 };
export const END_DAY = { x: 880, y: 624, width: 150, height: 68 };
export const SELL = { x: 16, y: 0, width: 260, height: 40 };

export const PALETTE = {
  backdrop: '#20301f',
  sky: '#bfe3a8',
  skyTop: '#a8d18d',
  grass: '#7cb85c',
  grassDark: '#69a84e',
  fence: '#a9805a',
  soil: '#8a6b48',
  soilWet: '#5f4527',
  soilDry: '#a0825c',
  bedEdge: '#6b4f33',
  panel: '#fff8e7',
  panelEdge: '#d8c49a',
  text: '#2e3d24',
  muted: '#7a6a52',
  gold: '#f2c94c',
  water: '#4fc3f7',
  waterDark: '#2b8fc7',
  danger: '#c0392b',
  ready: '#ffd94d',
  title: '#2e3d24',
  titleShadow: '#fff8e7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season is kept between visits (this browser only). */
export const BEST_KEY = 'sunny-rows.best';
