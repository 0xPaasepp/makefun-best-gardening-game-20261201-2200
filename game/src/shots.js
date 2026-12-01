// The screenshot scenes behind ?shot=start|play|grow|end. Each one plays the
// real rules forward from a fresh garden for a fixed script of days, planting
// and watering with the same calls a player makes, so the frame is what a
// real season looks like and the same seed always gives the same frame.
import { CAN_CAPACITY, CROPS } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Crop ids, in CROPS order.
const LETTUCE = 0;
const CARROT = 1;
const TOMATO = 2;
const SUNFLOWER = 3;
const PUMPKIN = 4;

/** Clear a weed or a withered plant off a bed so it can be planted. */
function clearBed(garden, index) {
  const plot = garden.plots[index];
  if (plot.weed || plot.withered) garden.clickPlot(index);
}

/** Plant one seed in a bed, buying one first if the pocket is empty. */
function plantBed(garden, index, crop) {
  clearBed(garden, index);
  if (garden.state.seeds[crop] <= 0) garden.buySeed(crop);
  garden.state.tool = crop;
  garden.clickPlot(index);
  garden.state.tool = 'can';
}

/** Water every planted bed, refilling the can at the pond as needed. */
function waterAll(garden) {
  if (garden.state.canWater < CAN_CAPACITY) garden.refillCan();
  for (let index = 0; index < garden.plots.length; index += 1) {
    const plot = garden.plots[index];
    if (plot.crop >= 0 && !plot.withered && plot.moisture < 2) {
      if (garden.state.canWater <= 0) garden.refillCan();
      garden.water(index);
    }
  }
}

/** Pick every ready crop into the basket. */
function harvestReady(garden) {
  for (let index = 0; index < garden.plots.length; index += 1) {
    if (garden.isReady(garden.plots[index])) garden.harvestPlot(index);
  }
}

/** Run one day: the scripted morning work, then sleep to the next day. */
function doDay(garden, morning) {
  if (morning) morning();
  garden.endDay();
}

/** Days 1–3: the opening spread — a crop of every kind, watered nightly. */
function openingDays(garden) {
  doDay(garden, () => {
    plantBed(garden, 0, LETTUCE);
    plantBed(garden, 1, LETTUCE);
    plantBed(garden, 5, CARROT);
    plantBed(garden, 6, CARROT);
    plantBed(garden, 10, TOMATO);
    plantBed(garden, 15, SUNFLOWER);
    plantBed(garden, 2, PUMPKIN);
    waterAll(garden);
  });
  doDay(garden, () => {
    plantBed(garden, 3, LETTUCE);
    plantBed(garden, 7, CARROT);
    plantBed(garden, 11, TOMATO);
    plantBed(garden, 16, SUNFLOWER);
    plantBed(garden, 4, PUMPKIN);
    waterAll(garden);
  });
  doDay(garden, () => {
    waterAll(garden);
  });
}

/** Buy one seed of each crop the coins stretch to, so the packets show stock. */
function restock(garden) {
  for (let crop = 0; crop < CROPS.length; crop += 1) {
    if (garden.state.coins >= CROPS[crop].seedPrice) garden.buySeed(crop);
  }
}

/**
 * Set `garden` to the named scene (start, play, grow or end; any other name
 * is start) and return the screen to draw over it and the best season to show.
 */
export function stageShot(name, garden) {
  // Floating labels and the message toast age with the live loop, which shot
  // mode never runs: clear them so no stale label sits on the frame.
  function finish(screen) {
    garden.state.floaters = [];
    garden.state.message = '';
    garden.state.messageTime = 0;
    return { screen, best: garden.state.earned };
  }

  garden.reset();
  if (name !== 'play' && name !== 'grow' && name !== 'end') {
    openingDays(garden);
    // Keep a couple of cheap seeds in the pocket so the cover's packets are not all empty.
    if (garden.state.coins >= 3) garden.buySeed(LETTUCE);
    if (garden.state.coins >= 4) garden.buySeed(CARROT);
    return finish(SCREEN_TITLE);
  }

  openingDays(garden);
  // Day 4: pick the first lettuces, sell them, and plant the freed beds.
  doDay(garden, () => {
    harvestReady(garden);
    garden.sellHarvest();
    plantBed(garden, 8, LETTUCE);
    plantBed(garden, 12, CARROT);
    plantBed(garden, 13, TOMATO);
    waterAll(garden);
  });
  // Day 5: a fresh sunflower and pumpkin go in; the can is left half full.
  plantBed(garden, 17, SUNFLOWER);
  plantBed(garden, 9, PUMPKIN);
  waterAll(garden);
  garden.state.canWater = 5;
  restock(garden);
  if (name === 'play') return finish(SCREEN_PLAY);

  // Days 5–7: water nightly, pick what ripens, plant a late pumpkin.
  doDay(garden, () => {
    harvestReady(garden);
    waterAll(garden);
  });
  doDay(garden, () => {
    harvestReady(garden);
    plantBed(garden, 14, PUMPKIN);
    waterAll(garden);
  });
  doDay(garden, () => {
    harvestReady(garden);
    plantBed(garden, 18, SUNFLOWER);
    waterAll(garden);
  });
  // Day 8: a lush late-season garden — tomatoes ready, pumpkins big.
  waterAll(garden);
  garden.state.canWater = 7;
  restock(garden);
  if (name === 'grow') return finish(SCREEN_PLAY);

  // Days 8–10: pick, sell, sleep through the last day; the season ends.
  doDay(garden, () => {
    harvestReady(garden);
    garden.sellHarvest();
    waterAll(garden);
  });
  doDay(garden, () => {
    harvestReady(garden);
    waterAll(garden);
  });
  garden.endDay();
  return finish(garden.state.over ? SCREEN_OVER : SCREEN_PLAY);
}
