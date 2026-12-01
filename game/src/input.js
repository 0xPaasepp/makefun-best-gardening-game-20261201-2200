// Keyboard and pointer input. Held keys are read each frame; one-shot presses
// (start, end day, pause, sell, refill) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted
// twice. Clicks are queued with their logical-field coordinates, and the
// pointer's position is tracked for hover highlights and the watering can
// that follows the cursor.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_REFILL = 16;
export const ACTION_CAN = 32;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY_KEYS = new Set(['KeyE']);
const SELL_KEYS = new Set(['KeyS']);
const REFILL_KEYS = new Set(['KeyF']);
const CAN_KEYS = new Set(['KeyW', 'Digit0']);
const SEED_KEYS = new Map([
  ['Digit1', 0],
  ['Digit2', 1],
  ['Digit3', 2],
  ['Digit4', 3],
  ['Digit5', 4],
]);

export function createInput(canvas, toLogical) {
  let actions = 0;
  let seedPicked = -1;
  const clicks = [];
  const pointer = { x: -100, y: -100, inside: false };

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (SELL_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (REFILL_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_REFILL;
    } else if (CAN_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CAN;
    } else if (SEED_KEYS.has(event.code)) {
      if (!event.repeat) seedPicked = SEED_KEYS.get(event.code);
    } else {
      return;
    }
    event.preventDefault();
  });

  function track(event) {
    const logical = toLogical(event.clientX, event.clientY);
    pointer.x = logical.x;
    pointer.y = logical.y;
    pointer.inside = true;
  }
  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerdown', (event) => {
    track(event);
    clicks.push({ x: pointer.x, y: pointer.y });
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });

  return {
    /** The pointer's logical-field position, for hover and the hand. */
    pointer,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The index of a seed picked with keys 1-5 since the last call, or -1. */
    takeSeedPicked() {
      const picked = seedPicked;
      seedPicked = -1;
      return picked;
    },
    /** The clicks since the last call, in logical-field coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
