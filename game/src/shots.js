// The screenshot scenes behind ?shot=day|night|build|dawn. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest node, work it, keep the fire between the keeper and
// the wisps), so the frame is what a short game really looks like and the same seed
// always gives the same frame. The build and dawn scenes set the inventory and the
// structures first — the same state a player reaches by playing — then let the
// simulation run a few seconds so the light, the wisps and the flames are alive.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const DAY_SECONDS = 20;
const NIGHT_SECONDS = 30;
const SETTLE_SECONDS = 2;

/** Steer toward the nearest living node and work it when close. */
function autopilotGather(world) {
  const state = world.state;
  const player = state.player;
  const target = world.nearestNode(player.x, player.y, 10000);
  if (!target) return { moveX: 0, moveY: 0, gather: false };
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 70) return { moveX: 0, moveY: 0, gather: true };
  return { moveX: dx / distance, moveY: dy / distance, gather: false };
}

function runSteps(world, seconds, inputFn) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = world.step(STEP, inputFn(world));
    if (events & 2) break; // EVENT_OVER
    if (events & 4) break; // EVENT_WIN
  }
}

/** Clear nodes around a point so a staged structure always has room to stand. */
function clearAround(world, x, y, radius) {
  for (const node of world.state.nodes) {
    if (Math.hypot(node.x - x, node.y - y) < radius) node.alive = false;
  }
}

/**
 * Set `world` to the named scene (day, night, build or dawn; any other name is day)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'night') {
    // Gather through the day, then jump to night with a campfire lit and wisps near.
    runSteps(world, DAY_SECONDS, autopilotGather);
    state.inventory.wood += 8;
    state.inventory.stone += 6;
    clearAround(world, state.player.x + 90, state.player.y + 40, 90);
    world.placeStructure('campfire', state.player.x + 90, state.player.y + 40);
    state.time = 80 + 10 + 6; // six seconds into the first night
    runSteps(world, NIGHT_SECONDS, (w) => {
      const keeper = w.state.player;
      const fire = w.state.structures.find((s) => s.kind === 'campfire');
      if (!fire) return { moveX: 0, moveY: 0, gather: false };
      const dx = fire.x - keeper.x;
      const dy = fire.y - keeper.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 70) return { moveX: 0, moveY: 0, gather: false };
      return { moveX: dx / distance, moveY: dy / distance, gather: false };
    });
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'build') {
    // A late-game camp: fire, palisade and snare up, beacon about to rise.
    state.inventory.wood = 16;
    state.inventory.stone = 10;
    state.inventory.fiber = 4;
    state.inventory.ember = 3;
    state.player.x = 640;
    state.player.y = 400;
    clearAround(world, 520, 330, 90);
    clearAround(world, 640, 300, 90);
    clearAround(world, 760, 300, 90);
    clearAround(world, 580, 480, 90);
    world.placeStructure('campfire', 520, 330);
    world.placeStructure('fence', 640, 300);
    world.placeStructure('fence', 760, 300);
    world.placeStructure('snare', 580, 480);
    state.time = 30;
    // Restock after building, so the Beacon ghost shows as affordable.
    state.inventory.wood = 12;
    state.inventory.stone = 10;
    state.messageTimer = 0;
    runSteps(world, SETTLE_SECONDS, () => ({ moveX: 0, moveY: 0, gather: false }));
    // The keeper is about to raise the Beacon: show its placement ghost.
    return { screen: SCREEN_PLAY, best: state.score, buildSelected: 'beacon', mouse: { x: 700, y: 470, inside: true } };
  }
  if (name === 'dawn') {
    // The beacon burns at dawn on day two: the win screen over a living world.
    state.inventory.wood = 12;
    state.inventory.stone = 8;
    state.inventory.ember = 0;
    state.day = 2;
    state.time = 150 + 2; // just past the first dawn
    state.phase = 'dawn';
    state.light = 0.6;
    state.player.x = 600;
    state.player.y = 420;
    clearAround(world, 500, 340, 90);
    clearAround(world, 700, 320, 90);
    world.placeStructure('campfire', 500, 340);
    world.placeStructure('fence', 700, 320);
    const beacon = { kind: 'beacon', x: 660, y: 480, lit: true };
    state.structures.push(beacon);
    state.won = true;
    state.winReason = 'beacon';
    state.score = 480;
    state.gathered = 34;
    state.wispsDispelled = 5;
    state.messageTimer = 0;
    runSteps(world, 1, () => ({ moveX: 0, moveY: 0, gather: false }));
    state.won = true;
    return { screen: SCREEN_WIN, best: 480 };
  }
  if (name === 'title') {
    runSteps(world, 8, autopilotGather);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // Default: a day scene, mid-gather, the hollow in full light. After the autopilot
  // has gathered a while, frame the keeper beside a tree near the centre, mid-chop.
  runSteps(world, DAY_SECONDS, autopilotGather);
  const centre = world.nearestNode(640, 380, 10000);
  if (centre) {
    state.player.x = centre.x - 70;
    state.player.y = centre.y + 20;
    state.chop = { node: centre, progress: 0.6 };
  }
  return { screen: SCREEN_PLAY, best: state.score };
}
