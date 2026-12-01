// world.js — generates the island: terrain tiles, the lake, and every gatherable.
import { TILE, WORLD_W, WORLD_H, RESOURCE_DEFS } from './config.js';
import { mulberry32, randRange, randInt, hash2 } from './random.js';

export const T_GRASS = 0;
export const T_FOREST = 1;
export const T_WATER = 2;
export const T_ROCKGROUND = 3;

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const shade = new Float32Array(WORLD_W * WORLD_H);

  // Base grass with per-tile shade variation.
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      tiles[y * WORLD_W + x] = T_GRASS;
      shade[y * WORLD_W + x] = hash2(x, y, seed) * 0.5;
    }
  }

  // Forest clusters: a few blobs of denser ground where trees grow.
  const forests = [];
  for (let i = 0; i < 9; i++) {
    const cx = randInt(rng, 8, WORLD_W - 9);
    const cy = randInt(rng, 8, WORLD_H - 9);
    const r = randRange(rng, 6, 12);
    forests.push({ x: cx, y: cy, r });
    for (let y = Math.max(1, cy - r); y <= Math.min(WORLD_H - 2, cy + r); y++) {
      for (let x = Math.max(1, cx - r); x <= Math.min(WORLD_W - 2, cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d < r && rng() < 0.8) tiles[y * WORLD_W + x] = T_FOREST;
      }
    }
  }

  // One lake, off-centre, so water is a real obstacle.
  const lx = randInt(rng, 18, WORLD_W - 30);
  const ly = randInt(rng, 18, WORLD_H - 30);
  const lr = randRange(rng, 7, 10);
  for (let y = Math.max(1, ly - lr); y <= Math.min(WORLD_H - 2, ly + lr); y++) {
    for (let x = Math.max(1, lx - lr); x <= Math.min(WORLD_W - 2, lx + lr); x++) {
      if (Math.hypot(x - lx, y - ly) < lr) tiles[y * WORLD_W + x] = T_WATER;
    }
  }

  // Rocky ground patches.
  for (let i = 0; i < 6; i++) {
    const cx = randInt(rng, 6, WORLD_W - 7);
    const cy = randInt(rng, 6, WORLD_H - 7);
    const r = randRange(rng, 3, 6);
    for (let y = Math.max(1, cy - r); y <= Math.min(WORLD_H - 2, cy + r); y++) {
      for (let x = Math.max(1, cx - r); x <= Math.min(WORLD_W - 2, cx + r); x++) {
        if (Math.hypot(x - cx, y - cy) < r && tiles[y * WORLD_W + x] !== T_WATER) {
          tiles[y * WORLD_W + x] = T_ROCKGROUND;
        }
      }
    }
  }

  // A clear spawn meadow near the centre, so the player never starts in water.
  const spawn = { x: WORLD_W / 2, y: WORLD_H / 2 };
  for (let y = spawn.y - 3; y <= spawn.y + 3; y++) {
    for (let x = spawn.x - 3; x <= spawn.x + 3; x++) {
      tiles[y * WORLD_W + x] = T_GRASS;
    }
  }

  const at = (x, y) => tiles[y * WORLD_W + x];
  const walkableTile = (x, y) => {
    if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return false;
    return at(x, y) !== T_WATER;
  };

  // Scatter resources, never on water and never inside the spawn meadow.
  const resources = [];
  const scatter = (kind, count, tileOk) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = randInt(rng, 2, WORLD_W - 3);
      const y = randInt(rng, 2, WORLD_H - 3);
      if (Math.hypot(x - spawn.x, y - spawn.y) < 5) continue;
      if (!tileOk(at(x, y))) continue;
      if (resources.some((r) => r.tx === x && r.ty === y)) continue;
      resources.push({
        kind,
        tx: x,
        ty: y,
        x: (x + 0.5) * TILE,
        y: (y + 0.5) * TILE,
        hp: RESOURCE_DEFS[kind].hits,
        maxHp: RESOURCE_DEFS[kind].hits,
        sway: rng() * Math.PI * 2,
      });
      placed++;
    }
  };
  scatter('tree', 150, (t) => t === T_FOREST || t === T_GRASS);
  scatter('rock', 55, (t) => t === T_ROCKGROUND || t === T_GRASS);
  scatter('bush', 55, (t) => t === T_GRASS || t === T_FOREST);
  scatter('fiber', 45, (t) => t === T_GRASS);

  return {
    seed,
    tiles,
    shade,
    resources,
    structures: [], // {kind:'campfire'|'shelter'|'torch', x, y, lit}
    spawn: { x: (spawn.x + 0.5) * TILE, y: (spawn.y + 0.5) * TILE },
    walkableTile,
    at,
  };
}

// Circle-vs-tile collision: returns the position after sliding out of water.
export function collide(world, x, y, radius) {
  let nx = x;
  let ny = y;
  const minTx = Math.floor((x - radius) / TILE);
  const maxTx = Math.floor((x + radius) / TILE);
  const minTy = Math.floor((y - radius) / TILE);
  const maxTy = Math.floor((y + radius) / TILE);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (world.walkableTile(tx, ty)) continue;
      const cx = Math.max(tx * TILE, Math.min(nx, tx * TILE + TILE));
      const cy = Math.max(ty * TILE, Math.min(ny, ty * TILE + TILE));
      const dx = nx - cx;
      const dy = ny - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < radius * radius && d2 > 0.01) {
        const d = Math.sqrt(d2);
        nx = cx + (dx / d) * radius;
        ny = cy + (dy / d) * radius;
      }
    }
  }
  return { x: nx, y: ny };
}

export function nearestResource(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const r of world.resources) {
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}
