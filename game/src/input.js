// Keyboard and pointer input. Held keys give a movement vector; one-shot presses
// (eat, pause, confirm, build selection) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.
// Mouse clicks arrive with logical field coordinates; the loop decides what the
// click means (gather, swing, or place a selected blueprint).
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const EAT = new Set(['KeyF']);
const BUILD_KEYS = new Map([
  ['Digit1', 'campfire'],
  ['Digit2', 'fence'],
  ['Digit3', 'snare'],
  ['Digit4', 'beacon'],
]);

export function createInput(canvas) {
  const keys = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let buildSelected = null;
  let mouse = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };
  let click = null;
  let pointerDown = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (BUILD_KEYS.has(event.code)) {
      const kind = BUILD_KEYS.get(event.code);
      buildSelected = buildSelected === kind ? null : kind;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
    else if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    mouse = { ...toLogical(event), inside: true };
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 2) {
      buildSelected = null;
      return;
    }
    pointerDown = true;
    click = toLogical(event);
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Movement vector, each component in [-1, 1]. */
    move() {
      return {
        x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
      };
    },
    /** One-shot action flags, cleared on read. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click's logical position, cleared on read (null when none). */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Whether the primary pointer button is currently held down. */
    isPointerDown() {
      return pointerDown;
    },
    mouse() {
      return mouse;
    },
    buildSelected() {
      return buildSelected;
    },
    clearBuild() {
      buildSelected = null;
    },
  };
}
