// shots.js — deterministic screenshot setups: same seed, same frame, every time.
// Usage: game/index.html?shot=cover&seed=1  (cover | night | build | gather)
import { TILE } from './config.js';

const PRESETS = {
  // Day, chopping a pine beside a lit campfire and a shelter, one wolf at the treeline.
  cover: { timeOfDay: 0.22, day: 1, night: 1, rain: 0, inv: { wood: 6, stone: 4, fiber: 2, berry: 3 }, hp: 92, hunger: 78, hasTorch: false, hasSpear: true, campfire: { dx: 150, dy: 100 }, shelter: { dx: -250, dy: -70 }, wolfSpots: [{ dx: 330, dy: -30 }], near: 'tree' },
  // Night, campfire glow, torch lit, two wolves closing in, hunger low.
  night: { timeOfDay: 0.78, day: 2, night: 2, rain: 0, inv: { wood: 4, stone: 2, fiber: 3, berry: 1 }, hp: 74, hunger: 52, hasTorch: true, hasSpear: true, campfire: { dx: 150, dy: 100 }, shelter: { dx: -250, dy: -70 }, wolfSpots: [{ dx: -320, dy: 160 }, { dx: 270, dy: 150 }], near: 'tree' },
  // Dusk, shelter + campfire built, gathering berries, full pockets.
  build: { timeOfDay: 0.52, day: 3, night: 2, rain: 0, inv: { wood: 9, stone: 6, fiber: 5, berry: 6 }, hp: 100, hunger: 88, hasTorch: true, hasSpear: false, campfire: { dx: 160, dy: 120 }, shelter: { dx: -240, dy: 110 }, wolfSpots: [], near: 'bush' },
  // Morning, mining stone by the rocks, rain coming in.
  gather: { timeOfDay: 0.3, day: 1, night: 1, rain: 0.6, inv: { wood: 9, stone: 6, fiber: 4, berry: 2 }, hp: 100, hunger: 90, hasTorch: false, hasSpear: false, campfire: null, shelter: null, wolfSpots: [], near: 'rock' },
};

export function applyShot(game, name) {
  const p = PRESETS[name];
  if (!p) return false;
  const { world, player } = game;
  game.state = 'play';
  game.day = p.day;
  game.night = p.night;
  game.timeOfDay = p.timeOfDay;
  game.rain = p.rain;
  player.hp = p.hp;
  player.hunger = p.hunger;
  player.inv = { ...p.inv };
  player.hasTorch = p.hasTorch;
  player.hasSpear = p.hasSpear;

  // Put the player beside the chosen resource, with camp + shelter nearby.
  const res = world.resources.find((r) => r.kind === p.near) ??
    world.resources.find((r) => r.kind === 'tree');
  const anchorX = res ? res.x : world.spawn.x;
  const anchorY = res ? res.y : world.spawn.y;
  player.x = anchorX - 60;
  player.y = anchorY + 40;
  player.facing = 1;

  world.structures.length = 0;
  if (p.campfire) world.structures.push({ kind: 'campfire', x: player.x + p.campfire.dx, y: player.y + p.campfire.dy, lit: true });
  if (p.shelter) world.structures.push({ kind: 'shelter', x: player.x + p.shelter.dx, y: player.y + p.shelter.dy, lit: false });

  // Wolves placed at fixed offsets so the threat reads in the frame.
  game.wolves = [];
  for (let i = 0; i < p.wolfSpots.length; i++) {
    const s = p.wolfSpots[i];
    game.wolves.push({
      x: player.x + s.dx, y: player.y + s.dy, hp: 2,
      state: 'chase', tx: player.x, ty: player.y, wanderT: 0,
      attackCd: 0, kx: 0, ky: 0, flash: 0, phase: i * 1.7,
    });
  }

  // Mid-swing on the resource, so the cover shows the gather in action.
  player.swing = 0.2;
  player.swingCd = 0.2;
  game.cam.x = player.x - 640 + 40;
  game.cam.y = player.y - 360 + 20;
  game.clampCamera();
  game.shotReady = true;
  return true;
}
