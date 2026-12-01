// SUNNY ROWS' rules and state, with no drawing and no browser in it: the beds,
// the crops in them, water and soil that carry between days, the season's
// weather, the seed and harvest inventories, and the coins. Actions return
// what happened as bit flags, so the caller can react (and play sounds)
// without the garden knowing about screens. Nothing here allocates after
// createGarden returns, except the short-lived floating labels.
import {
  BEDS, BOTTOMBAR, CALENDAR, CAN_CAPACITY, CROPS, DRY_NIGHTS_TO_WITHER,
  END_DAY, GROWTH, HAND, HARVEST_ROW, MOISTURE_MAX, OVERNIGHT, POND,
  SEASON_DAYS, SEASON_GOAL, SEED_ROW, SELL, SIDEBAR, START_COINS,
  START_SEEDS, WEATHER_KINDS,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_OVER = 32;
export const EVENT_DENIED = 64;
export const EVENT_CLEAR = 128;

/** A plot holds one crop: -1 for bare soil. */
function blankPlot() {
  return { crop: -1, progress: 0, moisture: 0, dryNights: 0, weed: false, aphids: false, withered: false };
}

export function createGarden(random) {
  const plots = [];
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) plots.push(blankPlot());

  const state = {
    day: 1,
    weather: [],
    coins: START_COINS,
    earned: 0,
    seeds: CROPS.map(() => START_SEEDS),
    harvest: CROPS.map(() => 0),
    canWater: CAN_CAPACITY,
    tool: 'can',
    over: false,
    message: '',
    messageTime: 0,
    floaters: [],
    stats: { planted: 0, watered: 0, harvested: 0, sold: 0, weedsPulled: 0, aphidsShooed: 0 },
    time: 0,
  };

  function deny(message) {
    state.message = message;
    state.messageTime = 2.5;
    return EVENT_DENIED;
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.4 });
  }

  function reset() {
    for (const plot of plots) Object.assign(plot, blankPlot());
    state.day = 1;
    state.weather = [];
    for (let day = 0; day < SEASON_DAYS; day += 1) {
      const roll = random();
      state.weather.push(roll < 0.5 ? 'sunny' : roll < 0.8 ? 'cloudy' : 'rainy');
    }
    state.coins = START_COINS;
    state.earned = 0;
    state.seeds = CROPS.map(() => START_SEEDS);
    state.harvest = CROPS.map(() => 0);
    state.canWater = CAN_CAPACITY;
    state.tool = 'can';
    state.over = false;
    state.message = '';
    state.messageTime = 0;
    state.floaters = [];
    state.stats = { planted: 0, watered: 0, harvested: 0, sold: 0, weedsPulled: 0, aphidsShooed: 0 };
    state.time = 0;
    if (state.weather[0] === 'rainy') for (const plot of plots) plot.moisture = MOISTURE_MAX;
  }

  /** 0..4: seed, sprout, growing, mature, ready; -1 for bare soil, 5 for withered. */
  function stageOf(plot) {
    if (plot.crop < 0) return -1;
    if (plot.withered) return 5;
    const crop = CROPS[plot.crop];
    if (plot.progress >= crop.grow) return 4;
    return Math.min(3, Math.floor((plot.progress / crop.grow) * 4));
  }

  function isReady(plot) {
    return plot.crop >= 0 && !plot.withered && plot.progress >= CROPS[plot.crop].grow;
  }

  function isFavourite(cropIndex) {
    return CROPS[cropIndex].seasons.includes('Spring');
  }

  function plant(plotIndex, cropIndex) {
    const plot = plots[plotIndex];
    if (plot.crop >= 0 || plot.weed || plot.withered) return deny('That bed is not clear.');
    if (state.seeds[cropIndex] <= 0) return deny(`Out of ${CROPS[cropIndex].name} seeds — buy more.`);
    state.seeds[cropIndex] -= 1;
    plot.crop = cropIndex;
    plot.progress = 0;
    plot.moisture = 0;
    plot.dryNights = 0;
    state.stats.planted += 1;
    const rect = plotRect(plotIndex);
    floater(rect.x + rect.width / 2, rect.y + 18, CROPS[cropIndex].name, '#fff8e7');
    return EVENT_PLANT;
  }

  function water(plotIndex) {
    const plot = plots[plotIndex];
    if (plot.crop < 0 || plot.withered) return deny('Nothing to water there.');
    if (state.canWater <= 0) return deny('The can is empty — refill at the pond.');
    if (plot.moisture >= MOISTURE_MAX) return deny('That soil is soaked already.');
    state.canWater -= 1;
    plot.moisture += 1;
    plot.dryNights = 0;
    state.stats.watered += 1;
    const rect = plotRect(plotIndex);
    floater(rect.x + rect.width / 2, rect.y + 18, '+water', '#4fc3f7');
    return EVENT_WATER;
  }

  function harvestPlot(plotIndex) {
    const plot = plots[plotIndex];
    if (!isReady(plot)) return 0;
    const crop = CROPS[plot.crop];
    state.harvest[plot.crop] += 1;
    state.stats.harvested += 1;
    const rect = plotRect(plotIndex);
    floater(rect.x + rect.width / 2, rect.y + 18, `+1 ${crop.name}`, '#ffd94d');
    Object.assign(plot, blankPlot());
    return EVENT_HARVEST;
  }

  function buySeed(cropIndex) {
    const crop = CROPS[cropIndex];
    if (state.coins < crop.seedPrice) return deny(`Need ${crop.seedPrice} coins for ${crop.name} seeds.`);
    state.coins -= crop.seedPrice;
    state.seeds[cropIndex] += 1;
    return EVENT_PLANT;
  }

  function sellHarvest() {
    let total = 0;
    for (let index = 0; index < CROPS.length; index += 1) total += state.harvest[index] * CROPS[index].sellPrice;
    if (total <= 0) return deny('The basket is empty — harvest something first.');
    state.coins += total;
    state.earned += total;
    state.stats.sold += total;
    state.harvest = CROPS.map(() => 0);
    state.message = `Sold the harvest for ${total} coins.`;
    state.messageTime = 2.5;
    return EVENT_SELL;
  }

  function refillCan() {
    if (state.canWater >= CAN_CAPACITY) return deny('The can is already full.');
    state.canWater = CAN_CAPACITY;
    return EVENT_WATER;
  }

  /**
   * Sleep through the night: watered crops grow (favourite-season crops at
   * full pace, out-of-season ones slowly), dry crops stall and wither after
   * two dry nights, aphids eat, weeds sprout, and the next day's weather
   * arrives — rain soaks every bed for free. Returns EVENT_DAY, or
   * EVENT_DAY | EVENT_OVER when the season ends.
   */
  function endDay() {
    if (state.over) return 0;
    let events = EVENT_DAY;
    for (const plot of plots) {
      if (plot.crop < 0 || plot.withered) continue;
      const watered = plot.moisture > 0;
      const rate = watered
        ? isFavourite(plot.crop) ? GROWTH.favourite : GROWTH.offSeason
        : GROWTH.thirsty;
      plot.progress = Math.min(CROPS[plot.crop].grow, plot.progress + rate);
      if (plot.aphids) plot.progress = Math.max(0, plot.progress - GROWTH.aphidBite);
      plot.moisture = Math.max(0, plot.moisture - 1);
      plot.dryNights = watered ? 0 : plot.dryNights + 1;
      if (plot.dryNights >= DRY_NIGHTS_TO_WITHER) plot.withered = true;
    }
    // Overnight weeds on bare beds.
    for (const plot of plots) {
      if (plot.crop < 0 && !plot.weed && random() < OVERNIGHT.weedChance) plot.weed = true;
    }
    // Overnight aphids on one growing crop.
    const growing = plots.filter((plot) => plot.crop >= 0 && !plot.withered && stageOf(plot) >= 1 && !plot.aphids);
    if (growing.length > 0 && random() < OVERNIGHT.aphidChance) {
      growing[Math.floor(random() * growing.length)].aphids = true;
    }
    state.day += 1;
    if (state.day > SEASON_DAYS) {
      state.over = true;
      events |= EVENT_OVER;
    } else if (state.weather[state.day - 1] === 'rainy') {
      for (const plot of plots) plot.moisture = MOISTURE_MAX;
    }
    return events;
  }

  /** Click a plot: clear, pull, shoo or harvest first, else use the hand's tool. */
  function clickPlot(plotIndex) {
    const plot = plots[plotIndex];
    if (plot.withered) {
      Object.assign(plot, blankPlot());
      return EVENT_CLEAR;
    }
    if (plot.weed) {
      plot.weed = false;
      state.stats.weedsPulled += 1;
      return EVENT_CLEAR;
    }
    if (plot.aphids) {
      plot.aphids = false;
      state.stats.aphidsShooed += 1;
      const rect = plotRect(plotIndex);
      floater(rect.x + rect.width / 2, rect.y + 18, 'Shooed!', '#fff8e7');
      return EVENT_CLEAR;
    }
    if (isReady(plot)) return harvestPlot(plotIndex);
    if (state.tool === 'can') return water(plotIndex);
    return plant(plotIndex, state.tool);
  }

  /** One fixed step: ages floating labels and the message; the garden itself moves by days, not frames. */
  function step(dt) {
    state.time += dt;
    if (state.messageTime > 0) {
      state.messageTime -= dt;
      if (state.messageTime <= 0) state.message = '';
    }
    for (let index = state.floaters.length - 1; index >= 0; index -= 1) {
      state.floaters[index].life -= dt;
      state.floaters[index].y -= 22 * dt;
      if (state.floaters[index].life <= 0) state.floaters.splice(index, 1);
    }
  }

  reset();
  return {
    state, plots, reset, step, stageOf, isReady, isFavourite,
    plant, water, harvestPlot, buySeed, sellHarvest, refillCan, endDay, clickPlot,
  };
}

// ---- hit-testing: the same rects the renderer draws ----

export function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.plotWidth + BEDS.gapX),
    y: BEDS.y + row * (BEDS.plotHeight + BEDS.gapY),
    width: BEDS.plotWidth,
    height: BEDS.plotHeight,
  };
}

export function plotAt(x, y) {
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    const rect = plotRect(index);
    if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) return index;
  }
  return -1;
}

export function seedPacketRect(index) {
  return {
    x: SIDEBAR.x,
    y: SIDEBAR.y + 26 + index * (SEED_ROW.height + SEED_ROW.gap),
    width: SIDEBAR.width,
    height: SEED_ROW.height,
  };
}

export function seedPacketAt(x, y) {
  for (let index = 0; index < CROPS.length; index += 1) {
    const rect = seedPacketRect(index);
    if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) return index;
  }
  return -1;
}

export function seedBuyRect(index) {
  const rect = seedPacketRect(index);
  return { x: rect.x + rect.width - 44, y: rect.y + 8, width: 36, height: 30 };
}

export function harvestRowsTop() {
  return SIDEBAR.y + 26 + CROPS.length * (SEED_ROW.height + SEED_ROW.gap) + 30;
}

export function sellRect() {
  return { x: SELL.x, y: harvestRowsTop() + CROPS.length * (HARVEST_ROW.height + HARVEST_ROW.gap) + 8, width: SELL.width, height: SELL.height };
}

export function endDayRect() {
  return { x: END_DAY.x, y: END_DAY.y, width: END_DAY.width, height: END_DAY.height };
}

export function pondRect() {
  return { x: POND.x, y: POND.y, width: POND.width, height: POND.height };
}

export function handRect() {
  return { x: HAND.x, y: HAND.y, width: HAND.width, height: HAND.height };
}

export function calendarRect(dayIndex) {
  const cellWidth = (CALENDAR.width - CALENDAR.labelWidth - (SEASON_DAYS - 1) * 6) / SEASON_DAYS;
  return {
    x: CALENDAR.x + CALENDAR.labelWidth + dayIndex * (cellWidth + 6),
    y: CALENDAR.y,
    width: cellWidth,
    height: CALENDAR.height,
  };
}

export function inRect(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

export { BOTTOMBAR };
