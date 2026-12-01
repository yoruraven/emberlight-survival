// Emberlight: every tuning number and colour in one place. The world is one fixed
// 1280x720 field, top-down; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 80 s of daylight, 10 s of dusk, 55 s of night, 5 s of dawn. */
export const DAY_LENGTH = 80;
export const DUSK_LENGTH = 10;
export const NIGHT_LENGTH = 55;
export const DAWN_LENGTH = 5;
export const CYCLE_LENGTH = DAY_LENGTH + DUSK_LENGTH + NIGHT_LENGTH + DAWN_LENGTH;

/** The dawn of this day ends the game in a win when the beacon is still unbuilt. */
export const RESCUE_DAY = 6;

export const PLAYER = {
  radius: 16,
  speed: 235,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger drained per second; a berry restores 30. */
  hungerDrain: 100 / 260,
  /** Health lost per second while starving. */
  starveDamage: 2.5,
  /** Health regained per second while standing in campfire light. */
  campfireHeal: 3,
  /** How close the player must be to a node to work it. */
  gatherRange: 105,
  /** How long one chop / pick takes, in seconds. */
  gatherTime: 0.45,
  /** Lantern swing: wisps inside this radius of the click are knocked back. */
  swingRange: 150,
  swingDamage: 1,
  swingCooldown: 0.45,
};

export const NODE = {
  tree: { kind: 'tree', gives: 'wood', amount: 2, radius: 26, count: 18, regrow: 45 },
  rock: { kind: 'rock', gives: 'stone', amount: 2, radius: 24, count: 12, regrow: 60 },
  bush: { kind: 'bush', gives: 'berry', amount: 2, radius: 22, count: 10, regrow: 40 },
  grass: { kind: 'grass', gives: 'fiber', amount: 1, radius: 16, count: 22, regrow: 25 },
};

export const BUILD = {
  campfire: { kind: 'campfire', name: 'Campfire', key: '1', cost: { wood: 5, stone: 3 }, light: 190, radius: 26 },
  fence: { kind: 'fence', name: 'Palisade', key: '2', cost: { wood: 4 }, width: 64, height: 16 },
  snare: { kind: 'snare', name: 'Snare', key: '3', cost: { wood: 1, fiber: 2 }, radius: 22 },
  beacon: { kind: 'beacon', name: 'Beacon', key: '4', cost: { wood: 10, stone: 8, ember: 3 }, radius: 34 },
};

/** Wisps, the night threat: they drift toward the keeper and drain health on touch. */
export const WISP = {
  radius: 15,
  speed: 62,
  speedPerDay: 7,
  maxSpeed: 105,
  /** Seconds between spawns at night; the cap grows with the day. */
  spawnInterval: 4.5,
  spawnIntervalPerDay: -0.5,
  minSpawnInterval: 2.2,
  baseCap: 3,
  capPerDay: 2,
  maxCap: 12,
  touchDamage: 12,
  touchKnockback: 260,
  health: 2,
  /** Firelight hurts them this much per second inside a campfire's glow. */
  fireDamage: 1.2,
  /** How far firelight slows them: their speed is multiplied by this inside the glow. */
  fireSlow: 0.45,
};

export const EMBER_DROP_CHANCE = 1;

export const PALETTE = {
  grass: '#5d7d43',
  grassDark: '#4c6a36',
  grassLight: '#6d8f4f',
  dirt: '#8a6b46',
  dirtDark: '#755a39',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2f',
  treeLeafLight: '#3f8a3a',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#d94f5c',
  bushLeaf: '#2e5d2e',
  fiber: '#c9b458',
  playerCloak: '#7a5fd0',
  playerHood: '#5a3fa8',
  playerSkin: '#f2c89b',
  lanternGlow: '#ffb347',
  flame: '#ff9d2e',
  flameCore: '#ffe08a',
  wisp: '#b388ff',
  wispEye: '#efe6ff',
  night: '#0a0e28',
  hudPanel: 'rgba(16, 20, 34, 0.82)',
  hudBorder: '#3a4364',
  text: '#f2ead8',
  muted: '#a8a28e',
  health: '#e5534b',
  hunger: '#f2a03d',
  day: '#ffd76a',
  nightText: '#9db4ff',
  fence: '#7a5230',
  fenceDark: '#5d3d22',
  snare: '#d8c690',
  beaconStone: '#9a9aa2',
  beaconLight: '#ffd76a',
  title: '#ffd76a',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight.best';
