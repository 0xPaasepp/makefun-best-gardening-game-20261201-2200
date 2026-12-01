// Boot and the one loop: clicks and keys are read every frame, the garden
// advances by days (its floating labels age in fixed 1/60 s steps), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and season over.
//
// ?seed=N fixes the weather and the overnight weeds. ?shot=start|play|grow|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, SEASON_GOAL, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createGarden, endDayRect, EVENT_CLEAR, EVENT_DAY, EVENT_DENIED,
  EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SELL, EVENT_WATER,
  handRect, inRect, plotAt, pondRect, seedBuyRect, seedPacketRect,
  sellRect,
} from './garden.js';
import { createAudio } from './audio.js';
import {
  ACTION_CAN, ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE,
  ACTION_REFILL, ACTION_SELL, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best season then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden, scene.screen, scene.best, { x: -100, y: -100, inside: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each day.
  function announce(message) {
    status.textContent = message;
  }

  function playSound(events) {
    if (events & EVENT_OVER) audio.over();
    else if (events & EVENT_DAY) audio.day();
    else if (events & EVENT_SELL) audio.coin();
    else if (events & EVENT_HARVEST) audio.harvest();
    else if (events & EVENT_WATER) audio.water();
    else if (events & EVENT_PLANT) audio.plant();
    else if (events & EVENT_CLEAR) audio.plant();
    else if (events & EVENT_DENIED) audio.denied();
  }

  function startSeason() {
    garden.reset();
    screen = SCREEN_PLAY;
    announce(`Spring, day 1 of 10. Earn ${SEASON_GOAL} coins to beat the season.`);
  }

  function endSeason() {
    screen = SCREEN_OVER;
    if (garden.state.earned > best) {
      best = garden.state.earned;
      saveBest(best);
    }
    announce(`Season over. Earned ${garden.state.earned} coins. Best ${best}.`);
  }

  function sleepDay() {
    const events = garden.endDay();
    playSound(events);
    if (events & EVENT_OVER) endSeason();
    else announce(`Day ${garden.state.day} of 10. ${garden.state.weather[garden.state.day - 1] === 'rainy' ? 'Rain soaked every bed.' : ''}`);
  }

  function handleClick(click) {
    // The seed packets: the + button buys, the rest of the packet picks the seed.
    for (let index = 0; index < CROPS.length; index += 1) {
      if (inRect(seedBuyRect(index), click.x, click.y)) {
        playSound(garden.buySeed(index));
        return;
      }
      if (inRect(seedPacketRect(index), click.x, click.y)) {
        garden.state.tool = index;
        audio.plant();
        return;
      }
    }
    if (inRect(sellRect(), click.x, click.y)) {
      playSound(garden.sellHarvest());
      return;
    }
    if (inRect(endDayRect(), click.x, click.y)) {
      sleepDay();
      return;
    }
    if (inRect(pondRect(), click.x, click.y)) {
      playSound(garden.refillCan());
      return;
    }
    if (inRect(handRect(), click.x, click.y)) {
      garden.state.tool = 'can';
      audio.plant();
      return;
    }
    const plot = plotAt(click.x, click.y);
    if (plot >= 0) playSound(garden.clickPlot(plot));
  }

  function handleActions() {
    const actions = input.takeActions();
    const picked = input.takeSeedPicked();
    if (picked >= 0 && screen === SCREEN_PLAY) garden.state.tool = picked;
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startSeason();
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startSeason();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACTION_END_DAY) sleepDay();
      else if (actions & ACTION_SELL) playSound(garden.sellHarvest());
      else if (actions & ACTION_REFILL) playSound(garden.refillCan());
      else if (actions & ACTION_CAN) garden.state.tool = 'can';
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) {
      for (const click of input.takeClicks()) handleClick(click);
    } else {
      // A click starts a season from the title and season-over screens.
      const clicks = input.takeClicks();
      if (clicks.length > 0 && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startSeason();
    }
  }

  // R plants a new season from the season-over screen.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && !event.repeat && screen === SCREEN_OVER) startSeason();
  });

  function step() {
    garden.step(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(garden, screen, best, input.pointer);
  }

  // Leaving the tab pauses a running season rather than letting a day sit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunny Rows. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
