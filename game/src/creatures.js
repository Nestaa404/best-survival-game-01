// creatures.js — wolves: they prowl at night, chase the forager, and fear fire.
import { WOLF_SPEED, WOLF_CHASE_RADIUS, WOLF_ATTACK_DAMAGE, WOLF_ATTACK_COOLDOWN, MAX_WOLVES } from './config.js';
import { collide } from './world.js';
import { randRange } from './random.js';

export function createWolf(x, y) {
  return {
    x, y,
    hp: 2,
    state: 'wander', // wander | chase | attack | flee
    tx: x, ty: y, // wander target
    wanderT: 0,
    attackCd: 0,
    kx: 0, ky: 0, // knockback velocity
    flash: 0,
    phase: Math.random() * Math.PI * 2,
  };
}

// How many wolves the night should hold: more wolves on later nights.
export function wolvesForNight(night, rng) {
  return Math.min(MAX_WOLVES, 1 + Math.floor(night / 2) + (rng() < 0.5 ? 1 : 0));
}

export function spawnWolves(game, count) {
  const rng = game.rng;
  const spawned = [];
  for (let i = 0; i < count; i++) {
    const angle = randRange(rng, 0, Math.PI * 2);
    const dist = randRange(rng, 420, 620);
    let x = game.player.x + Math.cos(angle) * dist;
    let y = game.player.y + Math.sin(angle) * dist;
    x = Math.max(60, Math.min(game.worldWidth - 60, x));
    y = Math.max(60, Math.min(game.worldHeight - 60, y));
    const w = createWolf(x, y);
    game.wolves.push(w);
    spawned.push(w);
  }
  return spawned;
}

export function updateWolves(game, dt, sfx) {
  const { player, world } = game;
  const fire = world.structures.find((s) => s.kind === 'campfire');
  for (const w of game.wolves) {
    if (w.hp <= 0) continue;
    if (w.flash > 0) w.flash -= dt;
    if (w.attackCd > 0) w.attackCd -= dt;

    // Knockback decays.
    if (Math.abs(w.kx) > 1 || Math.abs(w.ky) > 1) {
      const hit = collide(world, w.x + w.kx * dt, w.y + w.ky * dt, 12);
      w.x = hit.x;
      w.y = hit.y;
      w.kx *= Math.pow(0.02, dt);
      w.ky *= Math.pow(0.02, dt);
      continue;
    }

    const dPlayer = Math.hypot(player.x - w.x, player.y - w.y);
    const dFire = fire ? Math.hypot(fire.x - w.x, fire.y - w.y) : Infinity;

    // Fire repels: a wolf inside the repel ring backs off and circles.
    if (fire && dFire < 205 && dPlayer > 120) {
      w.state = 'flee';
    } else if (dPlayer < WOLF_CHASE_RADIUS && game.isNight()) {
      w.state = 'chase';
    } else if (dPlayer < 130) {
      w.state = 'chase';
    } else {
      w.state = 'wander';
    }

    let mx = 0;
    let my = 0;
    if (w.state === 'chase') {
      mx = (player.x - w.x) / Math.max(1, dPlayer);
      my = (player.y - w.y) / Math.max(1, dPlayer);
    } else if (w.state === 'flee') {
      mx = (w.x - fire.x) / Math.max(1, dFire);
      my = (w.y - fire.y) / Math.max(1, dFire);
    } else {
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        w.wanderT = randRange(game.rng, 2, 5);
        const a = randRange(game.rng, 0, Math.PI * 2);
        w.tx = w.x + Math.cos(a) * 140;
        w.ty = w.y + Math.sin(a) * 140;
      }
      const d = Math.hypot(w.tx - w.x, w.ty - w.y);
      if (d > 12) {
        mx = (w.tx - w.x) / d;
        my = (w.ty - w.y) / d;
      }
    }

    const speed = w.state === 'chase' ? WOLF_SPEED : WOLF_SPEED * 0.45;
    const hit = collide(world, w.x + mx * speed * dt, w.y + my * speed * dt, 12);
    w.x = hit.x;
    w.y = hit.y;

    // Attack on contact.
    if (dPlayer < 30 && w.attackCd <= 0 && player.hp > 0) {
      w.attackCd = WOLF_ATTACK_COOLDOWN;
      player.hp = Math.max(0, player.hp - WOLF_ATTACK_DAMAGE);
      player.hurtFlash = 0.35;
      game.addFloat(player.x, player.y - 30, `-${WOLF_ATTACK_DAMAGE} HP`, '#ff6b6b');
      game.shake(6);
      sfx.hurt();
      if (player.hp <= 0) game.gameOver(false);
    }
  }
  // Remove the driven-off.
  game.wolves = game.wolves.filter((w) => w.hp > 0);
}

// At dawn the wolves melt back into the treeline.
export function clearWolves(game) {
  game.wolves = [];
}
