// Emberlight's world: one keeper, a hollow full of things to gather, structures to
// build, and wisps that come out at night. Everything the game is lives here; the
// renderer only paints this state and the input only feeds it moves.
import {
  BUILD,
  CYCLE_LENGTH,
  DAWN_LENGTH,
  DAY_LENGTH,
  DUSK_LENGTH,
  FIELD,
  NIGHT_LENGTH,
  NODE,
  PLAYER,
  RESCUE_DAY,
  WISP,
} from './config.js';
import { randomInt } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_PICKUP = 8;
export const EVENT_CRAFT = 16;

const SPAWN_MARGIN = 40;
const PICKUP_RADIUS = 30;
const PICKUP_LIFE = 20;

/** Cost of a build as a readable line, for the HUD: "5 wood · 3 stone". */
export function costText(cost) {
  return Object.entries(cost)
    .map(([resource, amount]) => `${amount} ${resource}`)
    .join(' · ');
}

/** Whether the inventory can pay this cost. */
export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([resource, amount]) => (inventory[resource] ?? 0) >= amount);
}

function payCost(inventory, cost) {
  for (const [resource, amount] of Object.entries(cost)) inventory[resource] -= amount;
}

function scatterNodes(random) {
  const nodes = [];
  for (const [kind, spec] of Object.entries(NODE)) {
    for (let i = 0; i < spec.count; i += 1) {
      nodes.push({
        kind,
        gives: spec.gives,
        amount: spec.amount,
        radius: spec.radius,
        x: 60 + random() * (FIELD.width - 120),
        y: 90 + random() * (FIELD.height - 150),
        alive: true,
        regrow: 0,
        sway: random() * Math.PI * 2,
      });
    }
  }
  return nodes;
}

function scatterDecor(random) {
  const decor = [];
  for (let i = 0; i < 46; i += 1) {
    decor.push({
      kind: random() < 0.5 ? 'flower' : 'pebble',
      x: 20 + random() * (FIELD.width - 40),
      y: 60 + random() * (FIELD.height - 80),
      hue: randomInt(random, 4),
    });
  }
  return decor;
}

/** Soft patches of darker and lighter grass so the ground is not one flat colour. */
function scatterPatches(random) {
  const patches = [];
  for (let i = 0; i < 42; i += 1) {
    patches.push({
      x: 20 + random() * (FIELD.width - 40),
      y: 60 + random() * (FIELD.height - 80),
      rx: 40 + random() * 60,
      ry: 24 + random() * 36,
      dark: random() < 0.5,
    });
  }
  return patches;
}

export function createWorld(random) {
  const state = {
    time: 0,
    day: 1,
    phase: 'day',
    /** 1 in full daylight, 0.22 at the darkest hour. */
    light: 1,
    player: { x: FIELD.width / 2, y: FIELD.height / 2, hp: PLAYER.maxHealth, hunger: PLAYER.maxHunger, face: 1 },
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, ember: 0 },
    nodes: [],
    decor: [],
    patches: [],
    structures: [],
    wisps: [],
    pickups: [],
    score: 0,
    gathered: 0,
    built: 0,
    wispsDispelled: 0,
    swingCooldown: 0,
    swing: null,
    chop: null,
    spawnTimer: 0,
    won: false,
    over: false,
    winReason: '',
    message: '',
    messageTimer: 0,
  };

  function reset() {
    state.time = 0;
    state.day = 1;
    state.phase = 'day';
    state.light = 1;
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height / 2;
    state.player.hp = PLAYER.maxHealth;
    state.player.hunger = PLAYER.maxHunger;
    state.player.face = 1;
    state.inventory = { wood: 0, stone: 0, berry: 0, fiber: 0, ember: 0 };
    state.nodes = scatterNodes(random);
    state.decor = scatterDecor(random);
    state.patches = scatterPatches(random);
    state.structures = [];
    state.wisps = [];
    state.pickups = [];
    state.score = 0;
    state.gathered = 0;
    state.built = 0;
    state.wispsDispelled = 0;
    state.swingCooldown = 0;
    state.swing = null;
    state.chop = null;
    state.spawnTimer = 0;
    state.won = false;
    state.over = false;
    state.winReason = '';
    state.message = 'Gather wood and stone before dark.';
    state.messageTimer = 5;
  }

  function say(text, seconds = 4) {
    state.message = text;
    state.messageTimer = seconds;
  }

  /** Daylight factor for a moment inside the cycle: 1 by day, 0.22 at night. */
  function lightAt(cycleTime) {
    if (cycleTime < DAY_LENGTH) return 1;
    if (cycleTime < DAY_LENGTH + DUSK_LENGTH) {
      const t = (cycleTime - DAY_LENGTH) / DUSK_LENGTH;
      return 1 - t * 0.78;
    }
    if (cycleTime < DAY_LENGTH + DUSK_LENGTH + NIGHT_LENGTH) return 0.22;
    const t = (cycleTime - DAY_LENGTH - DUSK_LENGTH - NIGHT_LENGTH) / DAWN_LENGTH;
    return 0.22 + t * 0.78;
  }

  function phaseAt(cycleTime) {
    if (cycleTime < DAY_LENGTH) return 'day';
    if (cycleTime < DAY_LENGTH + DUSK_LENGTH) return 'dusk';
    if (cycleTime < DAY_LENGTH + DUSK_LENGTH + NIGHT_LENGTH) return 'night';
    return 'dawn';
  }

  function nearestNode(x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (const node of state.nodes) {
      if (!node.alive) continue;
      const dx = node.x - x;
      const dy = node.y - y;
      const distance = Math.hypot(dx, dy);
      if (distance < bestDistance) {
        best = node;
        bestDistance = distance;
      }
    }
    return best;
  }

  function fireAt(x, y) {
    for (const structure of state.structures) {
      if (structure.kind !== 'campfire') continue;
      if (Math.hypot(structure.x - x, structure.y - y) < BUILD.campfire.light) return structure;
    }
    return null;
  }

  function spawnWisp() {
    const side = randomInt(random, 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = SPAWN_MARGIN + random() * (FIELD.width - 2 * SPAWN_MARGIN); y = SPAWN_MARGIN; }
    else if (side === 1) { x = SPAWN_MARGIN + random() * (FIELD.width - 2 * SPAWN_MARGIN); y = FIELD.height - SPAWN_MARGIN; }
    else if (side === 2) { x = SPAWN_MARGIN; y = SPAWN_MARGIN + random() * (FIELD.height - 2 * SPAWN_MARGIN); }
    else { x = FIELD.width - SPAWN_MARGIN; y = SPAWN_MARGIN + random() * (FIELD.height - 2 * SPAWN_MARGIN); }
    state.wisps.push({
      x, y,
      hp: WISP.health,
      speed: Math.min(WISP.speed + (state.day - 1) * WISP.speedPerDay, WISP.maxSpeed),
      touchCooldown: 0,
      retreat: 0,
      phase: random() * Math.PI * 2,
    });
  }

  function dropPickup(x, y, resource, amount) {
    state.pickups.push({ x, y, resource, amount, life: PICKUP_LIFE });
  }

  function placeStructure(kind, x, y) {
    const spec = BUILD[kind];
    if (!spec || !canAfford(state.inventory, spec.cost)) return false;
    if (x < 50 || x > FIELD.width - 50 || y < 80 || y > FIELD.height - 40) return false;
    for (const node of state.nodes) {
      if (node.alive && Math.hypot(node.x - x, node.y - y) < node.radius + 30) return false;
    }
    for (const structure of state.structures) {
      if (Math.hypot(structure.x - x, structure.y - y) < 56) return false;
    }
    payCost(state.inventory, spec.cost);
    const structure = { kind, x, y, lit: kind === 'campfire' || kind === 'beacon' };
    if (kind === 'snare') structure.armed = true;
    if (kind === 'beacon') structure.builtAt = state.time;
    state.structures.push(structure);
    state.built += 1;
    state.score += 25;
    if (kind === 'beacon') {
      state.won = true;
      state.winReason = 'beacon';
      return 'win';
    }
    return true;
  }

  function step(dt, input) {
    if (state.won || state.over) return 0;
    let events = 0;
    state.time += dt;
    state.day = Math.floor(state.time / CYCLE_LENGTH) + 1;
    const cycleTime = state.time % CYCLE_LENGTH;
    state.phase = phaseAt(cycleTime);
    state.light = lightAt(cycleTime);
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.swingCooldown > 0) state.swingCooldown -= dt;
    if (state.swing && (state.swing.t -= dt) <= 0) state.swing = null;

    const player = state.player;

    // Rescue arrives at the dawn of the rescue day, if the keeper is still alive.
    if (state.day >= RESCUE_DAY && state.phase === 'dawn' && !state.won) {
      state.won = true;
      state.winReason = 'rescue';
      return EVENT_WIN;
    }

    // Movement, kept inside the field and out of nodes and fences.
    const mx = input.moveX ?? 0;
    const my = input.moveY ?? 0;
    const length = Math.hypot(mx, my);
    if (length > 0.01) {
      const nx = player.x + (mx / Math.max(1, length)) * PLAYER.speed * dt;
      const ny = player.y + (my / Math.max(1, length)) * PLAYER.speed * dt;
      player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, nx));
      player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(56 + PLAYER.radius, ny));
      if (Math.abs(mx) > 0.1) player.face = mx > 0 ? 1 : -1;
      for (const node of state.nodes) {
        if (!node.alive) continue;
        const dx = player.x - node.x;
        const dy = player.y - node.y;
        const distance = Math.hypot(dx, dy);
        const min = node.radius + PLAYER.radius - 4;
        if (distance > 0.01 && distance < min) {
          player.x = node.x + (dx / distance) * min;
          player.y = node.y + (dy / distance) * min;
        }
      }
      for (const structure of state.structures) {
        if (structure.kind !== 'fence') continue;
        const dx = player.x - structure.x;
        const dy = player.y - structure.y;
        if (Math.abs(dx) < BUILD.fence.width / 2 + PLAYER.radius && Math.abs(dy) < BUILD.fence.height / 2 + PLAYER.radius) {
          player.y = structure.y + (dy >= 0 ? 1 : -1) * (BUILD.fence.height / 2 + PLAYER.radius);
        }
      }
    }

    // Hunger and starvation.
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
    if (player.hunger <= 0) {
      player.hp -= PLAYER.starveDamage * dt;
      if (player.hp <= 30 && Math.random() < dt * 0.5) say('You are starving — eat berries (F).');
    }
    if (input.eat && state.inventory.berry > 0 && player.hunger < PLAYER.maxHunger) {
      state.inventory.berry -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 30);
      player.hp = Math.min(PLAYER.maxHealth, player.hp + 4);
      events |= EVENT_PICKUP;
    }

    // Gathering: hold the action on the nearest node in reach.
    const target = nearestNode(player.x, player.y, PLAYER.gatherRange);
    if (input.gather && target) {
      if (!state.chop || state.chop.node !== target) state.chop = { node: target, progress: 0 };
      state.chop.progress += dt / PLAYER.gatherTime;
      if (state.chop.progress >= 1) {
        state.inventory[target.gives] += target.amount;
        state.gathered += target.amount;
        state.score += 2;
        target.alive = false;
        target.regrow = NODE[target.kind].regrow;
        state.chop = null;
        events |= EVENT_PICKUP;
      }
    } else {
      state.chop = null;
    }

    // Lantern swing: a click with no build selected repels nearby wisps.
    if (input.swingAt && state.swingCooldown <= 0) {
      state.swingCooldown = PLAYER.swingCooldown;
      state.swing = { x: input.swingAt.x, y: input.swingAt.y, t: 0.25 };
      for (const wisp of state.wisps) {
        const distance = Math.hypot(wisp.x - input.swingAt.x, wisp.y - input.swingAt.y);
        if (distance < PLAYER.swingRange) {
          wisp.hp -= PLAYER.swingDamage;
          const dx = wisp.x - input.swingAt.x;
          const dy = wisp.y - input.swingAt.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          wisp.x += (dx / d) * 90;
          wisp.y += (dy / d) * 90;
          wisp.retreat = 0.8;
        }
      }
    }

    // Building: a click with a blueprint selected places it.
    if (input.place) {
      const placed = placeStructure(input.place.kind, input.place.x, input.place.y);
      if (placed === 'win') {
        events |= EVENT_WIN;
        return events;
      }
      if (placed === true) {
        events |= EVENT_CRAFT;
        say(`${BUILD[input.place.kind].name} built.`);
      } else if (placed === false && state.messageTimer <= 0) {
        say('Cannot build there — check the cost and the ground.');
      }
    }

    // Regrowing nodes.
    for (const node of state.nodes) {
      if (!node.alive) {
        node.regrow -= dt;
        if (node.regrow <= 0) node.alive = true;
      }
    }

    // Campfire warmth heals the keeper standing in its glow.
    if (fireAt(player.x, player.y)) {
      player.hp = Math.min(PLAYER.maxHealth, player.hp + PLAYER.campfireHeal * dt);
    }

    // Night spawns wisps; the first night warns the player.
    if (state.phase === 'night' || state.phase === 'dusk') {
      const cap = Math.min(WISP.baseCap + (state.day - 1) * WISP.capPerDay, WISP.maxCap);
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.wisps.length < cap) {
        spawnWisp();
        state.spawnTimer = Math.max(WISP.minSpawnInterval, WISP.spawnInterval + (state.day - 1) * WISP.spawnIntervalPerDay);
        if (state.wisps.length === 1 && state.day === 1) say('Night falls — wisps hunt in the dark. Keep to the firelight!');
      }
    }
    if (state.phase === 'dawn' && state.day > 1 && state.wisps.length > 0) {
      state.wisps.length = 0;
      say(`Dawn of day ${state.day}. The wisps are gone — for now.`);
    }

    // Wisps drift toward the keeper, slowed and hurt by firelight, stopped by fences.
    for (let i = state.wisps.length - 1; i >= 0; i -= 1) {
      const wisp = state.wisps[i];
      wisp.phase += dt * 3;
      if (wisp.touchCooldown > 0) wisp.touchCooldown -= dt;
      if (wisp.retreat > 0) wisp.retreat -= dt;
      const fire = fireAt(wisp.x, wisp.y);
      if (fire) wisp.hp -= WISP.fireDamage * dt;
      let speed = wisp.speed * (fire ? WISP.fireSlow : 1);
      if (wisp.retreat > 0) speed = -wisp.speed * 1.6;
      const dx = player.x - wisp.x;
      const dy = player.y - wisp.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      let nx = wisp.x + (dx / distance) * speed * dt;
      let ny = wisp.y + (dy / distance) * speed * dt;
      for (const structure of state.structures) {
        if (structure.kind !== 'fence') continue;
        if (Math.abs(nx - structure.x) < BUILD.fence.width / 2 + WISP.radius && Math.abs(ny - structure.y) < BUILD.fence.height / 2 + WISP.radius) {
          ny = wisp.y;
          nx = wisp.x + (dx / distance) * speed * dt * 0.3;
        }
      }
      wisp.x = Math.min(FIELD.width - WISP.radius, Math.max(WISP.radius, nx));
      wisp.y = Math.min(FIELD.height - WISP.radius, Math.max(56 + WISP.radius, ny));

      // A snare catches a wisp that drifts into it and leaves an ember behind.
      for (const structure of state.structures) {
        if (structure.kind !== 'snare' || !structure.armed) continue;
        if (Math.hypot(wisp.x - structure.x, wisp.y - structure.y) < BUILD.snare.radius + WISP.radius) {
          structure.armed = false;
          wisp.hp = 0;
          dropPickup(structure.x, structure.y, 'ember', 1);
          say('A snare caught a wisp — an ember!');
          break;
        }
      }

      // Touching the keeper hurts, then the wisp backs off a moment.
      if (distance < WISP.radius + PLAYER.radius && wisp.touchCooldown <= 0) {
        player.hp -= WISP.touchDamage;
        wisp.touchCooldown = 1.2;
        wisp.retreat = 0.6;
        events |= EVENT_HIT;
      }
      if (wisp.hp <= 0) {
        state.wisps.splice(i, 1);
        state.wispsDispelled += 1;
        state.score += 5;
      }
    }

    // Pickups: walk over them to collect.
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = state.pickups[i];
      pickup.life -= dt;
      if (pickup.life <= 0) {
        state.pickups.splice(i, 1);
        continue;
      }
      if (Math.hypot(player.x - pickup.x, player.y - pickup.y) < PICKUP_RADIUS + PLAYER.radius) {
        state.inventory[pickup.resource] += pickup.amount;
        state.pickups.splice(i, 1);
        events |= EVENT_PICKUP;
      }
    }

    if (player.hp <= 0) {
      player.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    say,
    nearestNode,
    canAfford,
    costText,
    placeStructure,
    fireAt,
  };
}
