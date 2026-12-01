// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the world's layout. ?shot=day|night|build|dawn|title (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.buildSelected ?? null, scene.mouse ?? null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastPhase = world.state.phase;
  let eatQueued = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    world.reset();
    lastPhase = 'day';
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before dark.');
  }

  function endGame(won) {
    if (won) {
      screen = SCREEN_WIN;
      sound.win();
      announce(`You won. Score ${world.state.score}.`);
    } else {
      screen = SCREEN_OVER;
      sound.lose();
      announce(`Game over. Score ${world.state.score}. Best ${best}.`);
    }
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_EAT) eatQueued = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const move = input.move();
    const click = input.takeClick();
    const buildSelected = input.buildSelected();
    const worldInput = {
      moveX: move.x,
      moveY: move.y,
      gather: false,
      swingAt: null,
      place: null,
      eat: false,
    };
    if (eatQueued) {
      worldInput.eat = true;
      eatQueued = false;
    }
    if (click) {
      sound.unlock();
      if (buildSelected) {
        worldInput.place = { kind: buildSelected, x: click.x, y: click.y };
        input.clearBuild();
      } else {
        // A click away from any node swings the lantern at the wisps.
        const target = world.nearestNode(world.state.player.x, world.state.player.y, 105);
        const nearNode = target && Math.hypot(target.x - click.x, target.y - click.y) < target.radius + 30;
        if (!nearNode) worldInput.swingAt = click;
      }
    }
    // Holding the mouse button on a node keeps working it until it is gathered.
    if (input.isPointerDown() && input.mouse().inside) {
      const mouse = input.mouse();
      const target = world.nearestNode(world.state.player.x, world.state.player.y, 105);
      if (target && Math.hypot(target.x - mouse.x, target.y - mouse.y) < target.radius + 30) {
        worldInput.gather = true;
      }
    }
    const events = world.step(STEP, worldInput);
    if (events & EVENT_HIT) {
      sound.hurt();
      announce(`A wisp struck you. Health ${Math.ceil(world.state.player.hp)}.`);
    }
    if (events & EVENT_PICKUP) sound.pickup();
    if (events & EVENT_CRAFT) sound.craft();
    if (world.state.phase !== lastPhase) {
      if (world.state.phase === 'dawn') sound.dawn();
      lastPhase = world.state.phase;
    }
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, input.buildSelected(), input.mouse());
  }

  // Leaving the tab pauses a running game rather than letting wisps hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberlight. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
