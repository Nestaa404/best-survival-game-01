// player.js — the forager: movement, gathering, eating, crafting, health and hunger.
import {
  PLAYER_SPEED, PLAYER_RADIUS, REACH, GATHER_SWING_TIME, SWING_COOLDOWN,
  HUNGER_DRAIN_PER_SEC, HUNGER_DAMAGE_PER_SEC, CAMPFIRE_HEAL_PER_SEC,
  BERRY_HUNGER, SLEEP_HUNGER_COST, SLEEP_HEAL, RECIPES,
} from './config.js';
import { collide, nearestResource } from './world.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    facing: 1, // -1 left, 1 right
    hp: 100,
    hunger: 100,
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0 },
    hasTorch: false,
    hasSpear: false,
    swing: 0, // swing animation timer
    swingCd: 0,
    hurtFlash: 0,
    moving: false,
    steps: 0,
  };
}

export function canCraft(player, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (player.inv[k] ?? 0) >= v);
}

export function craft(player, recipe) {
  if (!canCraft(player, recipe)) return { ok: false, reason: 'Not enough resources' };
  for (const [k, v] of Object.entries(recipe.cost)) player.inv[k] -= v;
  if (recipe.id === 'torch') player.hasTorch = true;
  if (recipe.id === 'spear') player.hasSpear = true;
  return { ok: true };
}

export function eatBerry(player) {
  if ((player.inv.berry ?? 0) <= 0) return false;
  player.inv.berry -= 1;
  player.hunger = Math.min(100, player.hunger + BERRY_HUNGER);
  return true;
}

// Nearest campfire within radius, for warmth and wolf-repelling.
export function nearCampfire(world, x, y, radius) {
  return world.structures.find((s) => s.kind === 'campfire' && Math.hypot(s.x - x, s.y - y) < radius) ?? null;
}

export function nearShelter(world, x, y, radius) {
  return world.structures.find((s) => s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) < radius) ?? null;
}

export function updatePlayer(player, dt, input, world, game, sfx) {
  // Movement (WASD or arrows).
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    player.facing = mx !== 0 ? Math.sign(mx) : player.facing;
    player.moving = true;
    player.steps += dt * 10;
  } else {
    player.moving = false;
  }
  const nx = player.x + mx * PLAYER_SPEED * dt;
  const ny = player.y + my * PLAYER_SPEED * dt;
  const hit = collide(world, nx, ny, PLAYER_RADIUS);
  player.x = hit.x;
  player.y = hit.y;

  // Hunger drains; starving drains health. Campfire warmth heals.
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN_PER_SEC * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - HUNGER_DAMAGE_PER_SEC * dt);
  }
  const fire = nearCampfire(world, player.x, player.y, 150);
  if (fire && player.hp > 0) {
    player.hp = Math.min(100, player.hp + CAMPFIRE_HEAL_PER_SEC * dt);
  }

  if (player.swing > 0) player.swing -= dt;
  if (player.swingCd > 0) player.swingCd -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;

  // Swing: gather a resource, or strike a wolf, in reach toward the mouse.
  if (input.clicked && player.swingCd <= 0) {
    player.swing = GATHER_SWING_TIME;
    player.swingCd = SWING_COOLDOWN;
    const tx = input.mouseWorldX;
    const ty = input.mouseWorldY;
    const wolf = game.wolves.find(
      (w) => w.hp > 0 && Math.hypot(w.x - player.x, w.y - player.y) < REACH + 14,
    );
    if (wolf) {
      const dmg = player.hasSpear ? 2 : 1;
      wolf.hp -= dmg;
      wolf.flash = 0.15;
      wolf.kx = ((wolf.x - player.x) / Math.max(1, Math.hypot(wolf.x - player.x, wolf.y - player.y))) * 160;
      wolf.ky = ((wolf.y - player.y) / Math.max(1, Math.hypot(wolf.x - player.x, wolf.y - player.y))) * 160;
      game.addFloat(wolf.x, wolf.y - 20, player.hasSpear ? 'Spear hit!' : 'Hit!', '#ffd34d');
      sfx.hit();
      if (wolf.hp <= 0) {
        game.addFloat(wolf.x, wolf.y - 34, 'Wolf driven off!', '#9fe870');
        sfx.wolfDown();
      }
    } else {
      const res = nearestResource(world, tx, ty, REACH + 26);
      const dRes = res ? Math.hypot(res.x - player.x, res.y - player.y) : Infinity;
      if (res && dRes < REACH + 40) {
        res.hp -= 1;
        sfx.chop(res.kind);
        game.addParticles(res.x, res.y - 10, 6, res.kind === 'tree' ? '#7ec850' : '#e8d27a');
        if (res.hp <= 0) {
          const def = { tree: { wood: 3 }, rock: { stone: 2 }, bush: { berry: 2 }, fiber: { fiber: 2 } }[res.kind];
          for (const [k, v] of Object.entries(def)) {
            player.inv[k] = (player.inv[k] ?? 0) + v;
            game.addFloat(res.x, res.y - 24, `+${v} ${k}`, '#ffffff');
          }
          sfx.pickup();
          world.resources.splice(world.resources.indexOf(res), 1);
        }
      } else {
        sfx.swing();
      }
    }
    input.clicked = false;
  }

  // Eat a berry with key 5 or E.
  if (input.eatPressed) {
    input.eatPressed = false;
    if (eatBerry(player)) {
      game.addFloat(player.x, player.y - 30, `+${BERRY_HUNGER} hunger`, '#ff9d9d');
      sfx.eat();
    }
  }

  // Craft with keys 1-4.
  if (input.craftKey) {
    const recipe = RECIPES.find((r) => r.key === input.craftKey);
    input.craftKey = null;
    if (recipe) {
      if (recipe.kind === 'item' && ((recipe.id === 'torch' && player.hasTorch) || (recipe.id === 'spear' && player.hasSpear))) {
        game.toast(`Already have a ${recipe.name}`);
      } else if (!canCraft(player, recipe)) {
        game.toast(`Need ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(', ')}`);
        sfx.deny();
      } else {
        const res = craft(player, recipe);
        if (res.ok) {
          if (recipe.kind === 'place') {
            const px = player.x + player.facing * 44;
            const py = player.y + 26;
            world.structures.push({ kind: recipe.id, x: px, y: py, lit: recipe.id === 'campfire' });
            game.addFloat(px, py - 30, `${recipe.name} built!`, '#9fe870');
          } else {
            game.addFloat(player.x, player.y - 30, `${recipe.name} crafted!`, '#9fe870');
          }
          sfx.craft();
        }
      }
    }
  }

  // Sleep in the shelter at night with key 6 (or S when near it at night).
  if (input.sleepPressed) {
    input.sleepPressed = false;
    const shelter = nearShelter(world, player.x, player.y, 70);
    if (shelter && game.isNight()) {
      game.sleepUntilDawn();
    } else if (shelter) {
      game.toast('Sleep only works at night');
    }
  }

  if (player.hp <= 0) game.gameOver(false);
}
