// main.js — the game itself: state machine, loop, clock, and the rules that bind it.
import { VIEW_W, VIEW_H, TILE, WORLD_W, WORLD_H, DAY_LENGTH, DAY_FRACTION, NIGHTS_TO_WIN, CAMPFIRE_LIGHT_RADIUS, RECIPES } from './config.js';
import { generateWorld } from './world.js';
import { createPlayer, updatePlayer, nearShelter } from './player.js';
import { updateWolves, spawnWolves, wolvesForNight, clearWolves } from './creatures.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') ?? '1', 10) || 1;
const shot = params.get('shot');

const rng = mulberry32(seed * 7919 + 13);
const world = generateWorld(seed);
const player = createPlayer(world.spawn);
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const sfx = createAudio();

const game = {
  world,
  player,
  rng,
  wolves: [],
  particles: [],
  floats: [],
  toasts: [],
  state: 'title', // title | play | over
  time: 0, // wall-clock seconds since load (drives animation)
  timeOfDay: 0.12, // 0..1 across the day; < DAY_FRACTION is daylight
  day: 1,
  night: 1,
  rain: 0,
  won: false,
  shakeT: 0,
  shotReady: false,
  cam: { x: 0, y: 0 },
  worldWidth: WORLD_W * TILE,
  worldHeight: WORLD_H * TILE,

  isNight() {
    return this.timeOfDay >= DAY_FRACTION;
  },
  clampCamera() {
    this.cam.x = Math.max(0, Math.min(this.worldWidth - VIEW_W, this.cam.x));
    this.cam.y = Math.max(0, Math.min(this.worldHeight - VIEW_H, this.cam.y));
  },
  addParticles(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 120,
        vy: -40 - Math.random() * 80,
        life: 0.5, maxLife: 0.5, color,
      });
    }
  },
  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  },
  toast(text) {
    this.toasts.push({ text, life: 2.2, maxLife: 2.2 });
    if (this.toasts.length > 3) this.toasts.shift();
  },
  shake(amount) {
    this.shakeT = amount;
  },
  sleepUntilDawn() {
    this.addFloat(player.x, player.y - 30, 'Slept through the night', '#9fe870');
    player.hunger = Math.max(0, player.hunger - 30);
    player.hp = Math.min(100, player.hp + 45);
    this.timeOfDay = 0.06;
    this.day += 1;
    this.night += 1;
    clearWolves(this);
    this.rain = 0;
    sfx.dawn();
    if (this.night > NIGHTS_TO_WIN) this.gameOver(true);
  },
  gameOver(won) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.won = won;
    if (won) sfx.win();
    else sfx.lose();
  },
};

function reset() {
  const w = generateWorld(seed);
  game.world = w;
  const p = createPlayer(w.spawn);
  Object.assign(player, p);
  game.wolves = [];
  game.particles = [];
  game.floats = [];
  game.toasts = [];
  game.state = 'play';
  game.timeOfDay = 0.12;
  game.day = 1;
  game.night = 1;
  game.rain = 0;
  game.won = false;
}

// Weather: rain comes and goes in slow bands.
function updateWeather(dt) {
  if (game.state !== 'play') return;
  game.rainTarget = game.rainTarget ?? 0;
  game.rainTimer = (game.rainTimer ?? 0) - dt;
  if (game.rainTimer <= 0) {
    game.rainTimer = 25 + rng() * 30;
    game.rainTarget = rng() < 0.3 ? 0.7 : 0;
  }
  game.rain += (game.rainTarget - game.rain) * Math.min(1, dt * 0.5);
}

let lastNight = false;
let lastDay = 1;

function update(dt) {
  game.time += dt;
  if (game.shakeT > 0) game.shakeT = Math.max(0, game.shakeT - dt * 22);
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floats) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  game.floats = game.floats.filter((f) => f.life > 0);
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  if (game.state === 'title') {
    if (input.anyKey) {
      input.anyKey = false;
      sfx.unlock();
      game.state = 'play';
      game.toast('Gather by day — build before dark. Survive 5 nights!');
    }
    return;
  }
  if (game.state === 'over') {
    if (input.anyKey) {
      input.anyKey = false;
      reset();
    }
    return;
  }

  // The clock: day rolls into night, night into a new day.
  // Any key pressed during play must not leak onto the end screen (it would
  // restart the game the instant it ends).
  input.anyKey = false;
  const wasNight = game.isNight();
  game.timeOfDay += dt / DAY_LENGTH;
  if (game.timeOfDay >= 1) {
    game.timeOfDay -= 1;
    game.day += 1;
    game.night += 1;
    clearWolves(game);
    sfx.dawn();
    game.toast(`Day ${game.day} — the forest wakes`);
    if (game.night > NIGHTS_TO_WIN) {
      game.gameOver(true);
      return;
    }
  }
  const nowNight = game.isNight();
  if (nowNight && !wasNight) {
    // Dusk: the wolves come out.
    const count = wolvesForNight(game.night, rng);
    spawnWolves(game, count);
    sfx.dusk();
    sfx.growl();
    game.toast(`Night ${game.night} — wolves are hunting!`);
  }

  updateWeather(dt);
  sfx.ambient(dt, nowNight, game.rain > 0.3);

  // Mouse position in world coordinates, for gathering.
  input.mouseWorldX = input.mouseX + game.cam.x;
  input.mouseWorldY = input.mouseY + game.cam.y;

  updatePlayer(player, dt, input, game.world, game, sfx);
  updateWolves(game, dt, sfx);

  // Camera follows the player.
  game.cam.x = player.x - VIEW_W / 2;
  game.cam.y = player.y - VIEW_H / 2;
  game.clampCamera();
}

// Mute toggle (M) — listened globally so it works on the title screen too.
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    const muted = sfx.toggleMute();
    game.toast(muted ? 'Sound off' : 'Sound on');
  }
  if (e.code === 'KeyR' && game.state === 'over') {
    input.anyKey = true;
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  renderer.render(game);
  requestAnimationFrame(frame);
}

if (shot) {
  applyShot(game, shot);
  // Freeze the clock for the screenshot so the frame is identical every run.
  game.shotReady = true;
  const frozen = game.timeOfDay;
  update = function (dt) {
    game.time += dt;
    game.timeOfDay = frozen;
  };
}

window.__rimba = game;
requestAnimationFrame(frame);
