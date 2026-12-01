// The painter: one canvas, scaled to the window, drawing the world top-down —
// grass and decor, nodes, structures, wisps, the keeper and their lantern light —
// then the night darkness with holes of warm light, then the HUD and the screens.
import { BUILD, CYCLE_LENGTH, FIELD, NODE, PALETTE, FONT, PLAYER, WISP } from './config.js';
import { costText } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const RESOURCE_LABEL = { wood: 'Wood', stone: 'Stone', berry: 'Berry', fiber: 'Fiber', ember: 'Ember' };
const RESOURCE_COLOR = { wood: '#a9803e', stone: '#b9b9c0', berry: '#d94f5c', fiber: '#c9b458', ember: '#ff9d2e' };

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function bar(ctx, x, y, width, height, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  if (fraction > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(6, (width - 4) * fraction), height - 4, (height - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width + 8, y + height / 2);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale * window.devicePixelRatio);
    canvas.height = Math.round(FIELD.height * scale * window.devicePixelRatio);
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  function drawGround(state) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Soft patches of darker and lighter grass.
    for (const patch of state.patches) {
      ctx.fillStyle = patch.dark ? 'rgba(60, 90, 40, 0.35)' : 'rgba(130, 165, 90, 0.30)';
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Patches of lighter and darker grass, placed once per decor seed.
    for (const decor of state.decor) {
      ctx.fillStyle = decor.kind === 'flower'
        ? ['#e8a2b4', '#f2d06b', '#c9a2e8', '#f2f2f2'][decor.hue]
        : '#7d7d84';
      ctx.beginPath();
      if (decor.kind === 'flower') {
        ctx.arc(decor.x, decor.y, 3.5, 0, Math.PI * 2);
      } else {
        ctx.ellipse(decor.x, decor.y, 5, 3.5, decor.hue, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    // A worn dirt path across the hollow.
    ctx.strokeStyle = PALETTE.dirt;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(60, 640);
    ctx.bezierCurveTo(320, 560, 560, 660, 820, 580);
    ctx.bezierCurveTo(1020, 520, 1140, 620, 1240, 560);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.dirtDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(60, 640);
    ctx.bezierCurveTo(320, 560, 560, 660, 820, 580);
    ctx.bezierCurveTo(1020, 520, 1140, 620, 1240, 560);
    ctx.stroke();
  }

  function drawNode(node, time) {
    if (!node.alive) return;
    const sway = Math.sin(time * 1.4 + node.sway) * 2;
    if (node.kind === 'tree') {
      ctx.fillStyle = PALETTE.treeTrunk;
      ctx.fillRect(node.x - 5, node.y - 4, 10, 18);
      ctx.fillStyle = PALETTE.treeLeaf;
      ctx.beginPath();
      ctx.arc(node.x + sway, node.y - 22, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.treeLeafLight;
      ctx.beginPath();
      ctx.arc(node.x + sway - 8, node.y - 30, 16, 0, Math.PI * 2);
      ctx.arc(node.x + sway + 10, node.y - 28, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'rock') {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(node.x - 24, node.y + 12);
      ctx.lineTo(node.x - 14, node.y - 16);
      ctx.lineTo(node.x + 10, node.y - 20);
      ctx.lineTo(node.x + 24, node.y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(node.x - 18, node.y + 8);
      ctx.lineTo(node.x - 10, node.y - 12);
      ctx.lineTo(node.x + 8, node.y - 14);
      ctx.lineTo(node.x + 18, node.y + 6);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === 'bush') {
      ctx.fillStyle = PALETTE.bushLeaf;
      ctx.beginPath();
      ctx.arc(node.x - 10, node.y, 14, 0, Math.PI * 2);
      ctx.arc(node.x + 10, node.y - 4, 14, 0, Math.PI * 2);
      ctx.arc(node.x, node.y - 12, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.berry;
      for (const [ox, oy] of [[-10, -4], [6, -12], [12, 2], [-2, -16]]) {
        ctx.beginPath();
        ctx.arc(node.x + ox, node.y + oy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = PALETTE.fiber;
      ctx.lineWidth = 2.5;
      for (const [ox, tilt] of [[-8, -0.4], [0, 0], [8, 0.4]]) {
        ctx.beginPath();
        ctx.moveTo(node.x + ox, node.y + 8);
        ctx.quadraticCurveTo(node.x + ox + tilt * 14, node.y - 6, node.x + ox + tilt * 20, node.y - 14);
        ctx.stroke();
      }
    }
  }

  function drawStructure(structure, time) {
    if (structure.kind === 'campfire') {
      ctx.fillStyle = '#6e6e75';
      for (const [ox, oy] of [[-16, 8], [16, 8], [0, -12], [-8, -10], [10, -8]]) {
        ctx.beginPath();
        ctx.arc(structure.x + ox, structure.y + oy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      const flicker = 1 + Math.sin(time * 9 + structure.x) * 0.12;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(structure.x - 12, structure.y + 6);
      ctx.quadraticCurveTo(structure.x - 6, structure.y - 26 * flicker, structure.x, structure.y - 10);
      ctx.quadraticCurveTo(structure.x + 6, structure.y - 26 * flicker, structure.x + 12, structure.y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.flameCore;
      ctx.beginPath();
      ctx.moveTo(structure.x - 6, structure.y + 6);
      ctx.quadraticCurveTo(structure.x - 3, structure.y - 14 * flicker, structure.x, structure.y - 5);
      ctx.quadraticCurveTo(structure.x + 3, structure.y - 14 * flicker, structure.x + 6, structure.y + 6);
      ctx.closePath();
      ctx.fill();
    } else if (structure.kind === 'fence') {
      ctx.fillStyle = PALETTE.fenceDark;
      ctx.fillRect(structure.x - BUILD.fence.width / 2 - 3, structure.y - BUILD.fence.height / 2 - 8, 8, BUILD.fence.height + 16);
      ctx.fillRect(structure.x + BUILD.fence.width / 2 - 5, structure.y - BUILD.fence.height / 2 - 8, 8, BUILD.fence.height + 16);
      ctx.fillStyle = PALETTE.fence;
      ctx.fillRect(structure.x - BUILD.fence.width / 2, structure.y - BUILD.fence.height / 2, BUILD.fence.width, 7);
      ctx.fillRect(structure.x - BUILD.fence.width / 2, structure.y + BUILD.fence.height / 2 - 7, BUILD.fence.width, 7);
    } else if (structure.kind === 'snare') {
      ctx.strokeStyle = PALETTE.snare;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(structure.x, structure.y, 18, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (!structure.armed) {
        ctx.strokeStyle = '#8a6b46';
        ctx.beginPath();
        ctx.moveTo(structure.x - 18, structure.y);
        ctx.lineTo(structure.x + 18, structure.y);
        ctx.stroke();
      }
    } else if (structure.kind === 'beacon') {
      ctx.fillStyle = PALETTE.beaconStone;
      ctx.beginPath();
      ctx.moveTo(structure.x - 26, structure.y + 20);
      ctx.lineTo(structure.x - 18, structure.y - 26);
      ctx.lineTo(structure.x + 18, structure.y - 26);
      ctx.lineTo(structure.x + 26, structure.y + 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7c7c84';
      ctx.fillRect(structure.x - 22, structure.y - 32, 44, 8);
      if (structure.lit) {
        const flicker = 1 + Math.sin(time * 7) * 0.15;
        ctx.fillStyle = PALETTE.flame;
        ctx.beginPath();
        ctx.moveTo(structure.x - 16, structure.y - 30);
        ctx.quadraticCurveTo(structure.x - 8, structure.y - 62 * flicker, structure.x, structure.y - 38);
        ctx.quadraticCurveTo(structure.x + 8, structure.y - 62 * flicker, structure.x + 16, structure.y - 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.flameCore;
        ctx.beginPath();
        ctx.arc(structure.x, structure.y - 36, 7 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawWisp(wisp) {
    const bob = Math.sin(wisp.phase) * 4;
    ctx.fillStyle = PALETTE.wisp;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(wisp.x, wisp.y + bob - 8, 13, Math.PI, 0);
    ctx.lineTo(wisp.x + 13, wisp.y + bob + 8);
    ctx.lineTo(wisp.x + 6, wisp.y + bob + 2);
    ctx.lineTo(wisp.x, wisp.y + bob + 10);
    ctx.lineTo(wisp.x - 6, wisp.y + bob + 2);
    ctx.lineTo(wisp.x - 13, wisp.y + bob + 8);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.wispEye;
    ctx.beginPath();
    ctx.arc(wisp.x - 5, wisp.y + bob - 10, 2.5, 0, Math.PI * 2);
    ctx.arc(wisp.x + 5, wisp.y + bob - 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1245';
    ctx.beginPath();
    ctx.arc(wisp.x - 5, wisp.y + bob - 10, 1.2, 0, Math.PI * 2);
    ctx.arc(wisp.x + 5, wisp.y + bob - 10, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(state) {
    const player = state.player;
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 18);
    ctx.quadraticCurveTo(player.x + 15, player.y - 4, player.x + 13, player.y + 14);
    ctx.lineTo(player.x - 13, player.y + 14);
    ctx.quadraticCurveTo(player.x - 15, player.y - 4, player.x, player.y - 18);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(player.x + player.face * 3, player.y - 11, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Lantern in the facing hand, with its warm glow.
    const lanternX = player.x + player.face * 16;
    const lanternY = player.y + 2;
    const glow = ctx.createRadialGradient(lanternX, lanternY, 4, lanternX, lanternY, 60);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2c14';
    ctx.fillRect(lanternX - 4, lanternY - 8, 8, 12);
    ctx.fillStyle = PALETTE.lanternGlow;
    ctx.fillRect(lanternX - 2.5, lanternY - 5, 5, 7);
    // Chopping progress ring over the node being worked.
    if (state.chop) {
      const node = state.chop.node;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(node.x, node.y - node.radius - 8, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.chop.progress);
      ctx.stroke();
    }
    // Lantern swing arc.
    if (state.swing) {
      ctx.strokeStyle = 'rgba(255, 200, 110, 0.9)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(state.swing.x, state.swing.y, 46, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawNight(state) {
    const darkness = 1 - state.light;
    if (darkness <= 0.02) return;
    ctx.fillStyle = `rgba(8, 10, 34, ${0.62 * darkness})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Holes of warm light: the keeper's lantern and every lit structure.
    ctx.globalCompositeOperation = 'lighter';
    const lights = [{ x: state.player.x, y: state.player.y, radius: 130, strength: 0.5 }];
    for (const structure of state.structures) {
      if (structure.kind === 'campfire') lights.push({ x: structure.x, y: structure.y, radius: BUILD.campfire.light, strength: 0.55 });
      if (structure.kind === 'beacon' && structure.lit) lights.push({ x: structure.x, y: structure.y, radius: 260, strength: 0.6 });
    }
    for (const light of lights) {
      const gradient = ctx.createRadialGradient(light.x, light.y, 8, light.x, light.y, light.radius);
      gradient.addColorStop(0, `rgba(255, 170, 80, ${light.strength * darkness})`);
      gradient.addColorStop(1, 'rgba(255, 170, 80, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(light.x, light.y, light.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawGhost(state, buildSelected, mouse) {
    if (!buildSelected || !mouse.inside) return;
    const spec = BUILD[buildSelected];
    const affordable = Object.entries(spec.cost).every(([r, a]) => (state.inventory[r] ?? 0) >= a);
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = affordable ? '#ffffff' : '#ff6b5e';
    if (buildSelected === 'fence') {
      ctx.fillRect(mouse.x - BUILD.fence.width / 2, mouse.y - BUILD.fence.height / 2, BUILD.fence.width, BUILD.fence.height);
    } else {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, spec.radius ?? 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = affordable ? PALETTE.text : PALETTE.danger;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${spec.name} — ${costText(spec.cost)}`, mouse.x, mouse.y - (spec.radius ?? 26) - 10);
  }

  function drawHud(state, buildSelected) {
    const player = state.player;
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, 0, 0, FIELD.width, 52, 0);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.beginPath();
    ctx.moveTo(0, 52.5);
    ctx.lineTo(FIELD.width, 52.5);
    ctx.stroke();

    // Day and phase.
    ctx.fillStyle = state.phase === 'night' || state.phase === 'dusk' ? PALETTE.nightText : PALETTE.day;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const phaseWord = { day: 'Day', dusk: 'Dusk', night: 'Night', dawn: 'Dawn' }[state.phase];
    ctx.fillText(`Day ${state.day} · ${phaseWord}`, 16, 27);
    // Sun/moon dial: a dot travelling an arc across the day.
    const cycleFraction = (state.time % CYCLE_LENGTH) / CYCLE_LENGTH;
    const dialX = 170 + cycleFraction * 130;
    const dialY = 40 - Math.sin(cycleFraction * Math.PI) * 18;
    ctx.strokeStyle = PALETTE.muted;
    ctx.beginPath();
    ctx.arc(235, 40, 18, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = state.phase === 'night' ? '#cfd8ff' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(dialX, dialY, 8, 0, Math.PI * 2);
    ctx.fill();

    // Health and hunger.
    bar(ctx, 340, 12, 170, 13, player.hp / PLAYER.maxHealth, PALETTE.health, `♥ ${Math.ceil(player.hp)}`);
    bar(ctx, 340, 31, 170, 13, player.hunger / PLAYER.maxHunger, PALETTE.hunger, `🍖 ${Math.ceil(player.hunger)}`);

    // Inventory.
    let x = 640;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'left';
    for (const resource of ['wood', 'stone', 'berry', 'fiber', 'ember']) {
      ctx.fillStyle = RESOURCE_COLOR[resource];
      ctx.beginPath();
      ctx.arc(x + 8, 26, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${state.inventory[resource]}`, x + 20, 27);
      x += 62;
    }

    // Objective.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    const beacon = state.structures.find((s) => s.kind === 'beacon');
    const objective = beacon
      ? 'Beacon lit — rescue is coming!'
      : state.inventory.ember > 0
        ? `Beacon: ${costText(BUILD.beacon.cost)}`
        : 'Build the Beacon to win — snare wisps for embers';
    ctx.fillText(objective, FIELD.width - 16, 27);

    // Build hotbar.
    const hotbarY = FIELD.height - 46;
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(ctx, FIELD.width / 2 - 250, hotbarY - 8, 500, 40, 10);
    ctx.fill();
    let hx = FIELD.width / 2 - 238;
    for (const [kind, spec] of Object.entries(BUILD)) {
      const affordable = Object.entries(spec.cost).every(([r, a]) => (state.inventory[r] ?? 0) >= a);
      const selected = buildSelected === kind;
      ctx.fillStyle = selected ? '#3a4364' : 'rgba(255,255,255,0.06)';
      roundRect(ctx, hx, hotbarY - 2, 116, 28, 6);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = PALETTE.day;
        ctx.lineWidth = 2;
        roundRect(ctx, hx, hotbarY - 2, 116, 28, 6);
        ctx.stroke();
      }
      ctx.fillStyle = affordable ? PALETTE.text : PALETTE.muted;
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${spec.key} ${spec.name}`, hx + 8, hotbarY + 12);
      hx += 122;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WASD move · click gather / swing lantern · F eat berry · P pause', FIELD.width / 2, FIELD.height - 8);

    // Toast message.
    if (state.messageTimer > 0 && state.message) {
      ctx.fillStyle = 'rgba(16, 20, 34, 0.85)';
      const width = ctx.measureText(state.message).width + 28;
      roundRect(ctx, FIELD.width / 2 - width / 2, 64, width, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, 80);
    }
  }

  function drawScreen(state, screen, best) {
    ctx.fillStyle = 'rgba(8, 10, 26, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = PALETTE.title;
      ctx.font = `700 64px ${FONT}`;
      ctx.fillText('EMBERLIGHT', FIELD.width / 2, 190);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 22px ${FONT}`;
      ctx.fillText('Survive five nights in the Hollow. Keep the lantern lit.', FIELD.width / 2, 240);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 17px ${FONT}`;
      ctx.fillText('Gather wood, stone, berries and fiber by day. At night the wisps come —', FIELD.width / 2, 300);
      ctx.fillText('stay in the firelight, snare them for embers, and raise the Beacon to win.', FIELD.width / 2, 328);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 17px ${FONT}`;
      ctx.fillText('WASD / arrows — move      Click — gather · swing lantern', FIELD.width / 2, 390);
      ctx.fillText('1–4 — build campfire · palisade · snare · beacon      F — eat berry', FIELD.width / 2, 418);
      ctx.fillStyle = PALETTE.day;
      ctx.font = `700 22px ${FONT}`;
      ctx.fillText('Press Space or click to begin', FIELD.width / 2, 480);
      if (best > 0) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `400 15px ${FONT}`;
        ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 520);
      }
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 44px ${FONT}`;
      ctx.fillText('Paused', FIELD.width / 2, 330);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 18px ${FONT}`;
      ctx.fillText('Press P or Space to keep playing', FIELD.width / 2, 380);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = PALETTE.danger;
      ctx.font = `700 52px ${FONT}`;
      ctx.fillText('The Hollow keeps you', FIELD.width / 2, 300);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 20px ${FONT}`;
      ctx.fillText(`You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} · gathered ${state.gathered} · built ${state.built} · score ${state.score}`, FIELD.width / 2, 360);
      ctx.fillStyle = PALETTE.day;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText('Press Space to try again', FIELD.width / 2, 420);
    } else if (screen === SCREEN_WIN) {
      ctx.fillStyle = PALETTE.title;
      ctx.font = `700 52px ${FONT}`;
      ctx.fillText(state.winReason === 'beacon' ? 'The Beacon is lit!' : 'Rescue has come!', FIELD.width / 2, 290);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 20px ${FONT}`;
      ctx.fillText(
        state.winReason === 'beacon'
          ? 'Its light cuts the dark — the Hollow lets you go.'
          : 'You outlasted the Hollow until dawn.',
        FIELD.width / 2, 340,
      );
      ctx.fillText(`Days survived: ${state.day} · gathered ${state.gathered} · wisps dispelled ${state.wispsDispelled} · score ${state.score}`, FIELD.width / 2, 380);
      ctx.fillStyle = PALETTE.day;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText('Press Space to play again', FIELD.width / 2, 440);
    }
  }

  function draw(state, screen, best, buildSelected = null, mouse = null) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawGround(state);
    for (const node of state.nodes) drawNode(node, state.time);
    for (const structure of state.structures) drawStructure(structure, state.time);
    for (const pickup of state.pickups) {
      ctx.fillStyle = RESOURCE_COLOR[pickup.resource] ?? '#ffffff';
      const bob = Math.sin(state.time * 4 + pickup.x) * 3;
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y + bob, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `700 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(pickup.resource === 'ember' ? 'E' : '?', pickup.x, pickup.y + bob + 3.5);
    }
    for (const wisp of state.wisps) drawWisp(wisp);
    drawPlayer(state);
    drawNight(state);
    if (screen === SCREEN_PLAY) drawGhost(state, buildSelected, mouse);
    drawHud(state, buildSelected);
    if (screen !== SCREEN_PLAY) drawScreen(state, screen, best);
  }

  return { draw };
}
