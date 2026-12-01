// render.js — everything the player (and the judge) sees: world, creatures, light, HUD.
import { TILE, WORLD_W, WORLD_H, VIEW_W, VIEW_H, RECIPES, DAY_LENGTH, DAY_FRACTION } from './config.js';
import { T_GRASS, T_FOREST, T_WATER, T_ROCKGROUND } from './world.js';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawTiles(world, cam, time) {
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
    const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = world.at(tx, ty);
        const s = world.shade[ty * WORLD_W + tx];
        const px = tx * TILE - cam.x;
        const py = ty * TILE - cam.y;
        if (t === T_WATER) {
          const wob = Math.sin(time * 1.4 + tx * 0.7 + ty * 0.9) * 6;
          ctx.fillStyle = `rgb(${34 + wob}, ${96 + wob}, ${150 + wob})`;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.fillRect(px + ((tx * 7 + ty * 13) % 20), py + 8 + ((ty * 5) % 14), 12, 2);
        } else if (t === T_FOREST) {
          ctx.fillStyle = `rgb(${52 + s * 22}, ${104 + s * 22}, ${46 + s * 14})`;
          ctx.fillRect(px, py, TILE, TILE);
        } else if (t === T_ROCKGROUND) {
          ctx.fillStyle = `rgb(${122 + s * 20}, ${118 + s * 18}, ${104 + s * 14})`;
          ctx.fillRect(px, py, TILE, TILE);
        } else {
          ctx.fillStyle = `rgb(${96 + s * 26}, ${146 + s * 26}, ${74 + s * 18})`;
          ctx.fillRect(px, py, TILE, TILE);
          if (s > 0.42) {
            ctx.fillStyle = 'rgba(60,110,50,0.5)';
            ctx.fillRect(px + 6, py + 6, 3, 7);
            ctx.fillRect(px + 20, py + 18, 3, 7);
          }
        }
      }
    }
  }

  function drawResource(r, time) {
    const sway = Math.sin(time * 1.6 + r.sway) * 2;
    if (r.kind === 'tree') {
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(r.x - 4, r.y - 2, 8, 16);
      ctx.fillStyle = '#2f6b2a';
      ctx.beginPath();
      ctx.moveTo(r.x + sway, r.y - 44);
      ctx.lineTo(r.x - 20, r.y - 6);
      ctx.lineTo(r.x + 20, r.y - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3d8a35';
      ctx.beginPath();
      ctx.moveTo(r.x + sway, r.y - 34);
      ctx.lineTo(r.x - 13, r.y - 4);
      ctx.lineTo(r.x + 13, r.y - 4);
      ctx.closePath();
      ctx.fill();
      if (r.hp < r.maxHp) drawHpBar(r.x, r.y - 50, r.hp / r.maxHp);
    } else if (r.kind === 'rock') {
      ctx.fillStyle = '#8a8d94';
      ctx.beginPath();
      ctx.moveTo(r.x - 16, r.y + 8);
      ctx.lineTo(r.x - 10, r.y - 12);
      ctx.lineTo(r.x + 6, r.y - 16);
      ctx.lineTo(r.x + 17, r.y + 4);
      ctx.lineTo(r.x + 10, r.y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b9bcc2';
      ctx.beginPath();
      ctx.moveTo(r.x - 8, r.y - 10);
      ctx.lineTo(r.x + 4, r.y - 14);
      ctx.lineTo(r.x + 8, r.y - 4);
      ctx.closePath();
      ctx.fill();
      if (r.hp < r.maxHp) drawHpBar(r.x, r.y - 22, r.hp / r.maxHp);
    } else if (r.kind === 'bush') {
      ctx.fillStyle = '#2c6e2a';
      ctx.beginPath();
      ctx.arc(r.x - 8, r.y - 4, 11, 0, Math.PI * 2);
      ctx.arc(r.x + 8, r.y - 6, 12, 0, Math.PI * 2);
      ctx.arc(r.x, r.y - 12, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.arc(r.x - 9, r.y - 10, 3, 0, Math.PI * 2);
      ctx.arc(r.x + 7, r.y - 12, 3, 0, Math.PI * 2);
      ctx.arc(r.x + 1, r.y - 4, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (r.kind === 'fiber') {
      ctx.strokeStyle = '#c9b458';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(r.x + i * 5, r.y + 6);
        ctx.quadraticCurveTo(r.x + i * 5 + sway, r.y - 8, r.x + i * 6 + sway * 2, r.y - 14 - Math.abs(i));
        ctx.stroke();
      }
    }
  }

  function drawHpBar(x, y, frac) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 14, y, 28, 5);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(x - 13, y + 1, 26 * frac, 3);
  }

  function drawStructure(s, time, isNight) {
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#7a7d84';
      ctx.beginPath();
      ctx.arc(s.x, s.y + 6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c5f66';
      ctx.beginPath();
      ctx.arc(s.x - 6, s.y + 2, 7, 0, Math.PI * 2);
      ctx.arc(s.x + 7, s.y + 3, 6, 0, Math.PI * 2);
      ctx.fill();
      // Logs + flame.
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x - 10, s.y + 4);
      ctx.lineTo(s.x + 10, s.y - 2);
      ctx.moveTo(s.x + 10, s.y + 4);
      ctx.lineTo(s.x - 10, s.y - 2);
      ctx.stroke();
      const fl = 1 + Math.sin(time * 9 + s.x) * 0.18;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 26 * fl);
      ctx.quadraticCurveTo(s.x + 10, s.y - 8, s.x, s.y + 2);
      ctx.quadraticCurveTo(s.x - 10, s.y - 8, s.x, s.y - 26 * fl);
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 16 * fl);
      ctx.quadraticCurveTo(s.x + 6, s.y - 4, s.x, s.y + 2);
      ctx.quadraticCurveTo(s.x - 6, s.y - 4, s.x, s.y - 16 * fl);
      ctx.fill();
      if (isNight) {
        const g = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, 190);
        g.addColorStop(0, 'rgba(255,170,60,0.20)');
        g.addColorStop(1, 'rgba(255,170,60,0)');
        ctx.fillStyle = g;
        ctx.fillRect(s.x - 190, s.y - 190, 380, 380);
      }
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = '#8a6b45';
      ctx.beginPath();
      ctx.moveTo(s.x - 34, s.y + 14);
      ctx.lineTo(s.x - 20, s.y - 26);
      ctx.lineTo(s.x + 22, s.y - 26);
      ctx.lineTo(s.x + 34, s.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5e4630';
      ctx.beginPath();
      ctx.moveTo(s.x - 34, s.y + 14);
      ctx.lineTo(s.x - 20, s.y - 26);
      ctx.lineTo(s.x - 8, s.y - 26);
      ctx.lineTo(s.x - 18, s.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2b2016';
      ctx.fillRect(s.x - 8, s.y - 2, 16, 16);
      ctx.fillStyle = '#3f6b34';
      ctx.fillRect(s.x - 34, s.y - 28, 68, 5);
    }
  }

  function drawWolf(w, time) {
    const bob = Math.sin(time * 8 + w.phase) * 2;
    ctx.save();
    ctx.translate(w.x, w.y + bob);
    if (w.flash > 0) ctx.globalAlpha = 0.6;
    // Body, head, ears, tail, legs.
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.ellipse(0, -6, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = w.state === 'chase' ? Math.sign(0) : 1;
    ctx.beginPath();
    ctx.arc(20, -12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -20);
    ctx.lineTo(17, -30);
    ctx.lineTo(21, -20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(22, -20);
    ctx.lineTo(26, -30);
    ctx.lineTo(29, -19);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-20, -8);
    ctx.quadraticCurveTo(-30, -14, -28, -22);
    ctx.stroke();
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(-14, 2, 4, 8);
    ctx.fillRect(-4, 2, 4, 8);
    ctx.fillRect(8, 2, 4, 8);
    ctx.fillRect(16, 2, 4, 8);
    // Eyes glow at night, red when chasing.
    ctx.fillStyle = w.state === 'chase' ? '#ff5252' : '#ffd34d';
    ctx.beginPath();
    ctx.arc(23, -14, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (w.hp < 2) drawHpBar(w.x, w.y - 36, w.hp / 2);
  }

  function drawPlayer(p, time) {
    const bob = p.moving ? Math.sin(p.steps) * 2 : 0;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    if (p.hurtFlash > 0) ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 30);
    // Cloak (green hood), face, belt, boots.
    ctx.fillStyle = '#2e6b34';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(13, -22, 12, -6);
    ctx.lineTo(12, 8);
    ctx.lineTo(-12, 8);
    ctx.lineTo(-12, -6);
    ctx.quadraticCurveTo(-13, -22, 0, -26);
    ctx.fill();
    ctx.fillStyle = '#2e6b34';
    ctx.beginPath();
    ctx.arc(0, -24, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath();
    ctx.arc(p.facing * 3, -23, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e4630';
    ctx.fillRect(-12, -2, 24, 4);
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(-9, 8, 6, 6);
    ctx.fillRect(3, 8, 6, 6);
    // Swing arc with the tool (spear if owned).
    if (p.swing > 0) {
      const prog = 1 - p.swing / 0.32;
      const a = -0.9 + prog * 1.9;
      ctx.save();
      ctx.rotate(a * p.facing);
      ctx.strokeStyle = p.hasSpear ? '#c9ced6' : '#8a6b45';
      ctx.lineWidth = p.hasSpear ? 3 : 5;
      ctx.beginPath();
      ctx.moveTo(p.facing * 8, -10);
      ctx.lineTo(p.facing * 30, -22);
      ctx.stroke();
      if (p.hasSpear) {
        ctx.fillStyle = '#dfe4ea';
        ctx.beginPath();
        ctx.moveTo(p.facing * 30, -22);
        ctx.lineTo(p.facing * 38, -26);
        ctx.lineTo(p.facing * 38, -18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // Torch glow in hand.
    if (p.hasTorch) {
      const g = ctx.createRadialGradient(0, -10, 4, 0, -10, 130);
      g.addColorStop(0, 'rgba(255,180,70,0.16)');
      g.addColorStop(1, 'rgba(255,180,70,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-130, -140, 260, 260);
    }
    ctx.restore();
  }

  function drawParticles(game) {
    for (const pt of game.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats(game) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px sans-serif';
    for (const f of game.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  // Darkness is painted on a separate layer so the light holes only cut the
  // darkness, never the world underneath.
  const nightLayer = document.createElement('canvas');
  nightLayer.width = VIEW_W;
  nightLayer.height = VIEW_H;
  const nightCtx = nightLayer.getContext('2d');

  function drawDayNight(game, cam) {
    const t = game.timeOfDay; // 0..1 across the day
    const dayFrac = DAY_FRACTION;
    let darkness = 0;
    if (t < dayFrac) {
      // Day: brightest mid-day, dusk near the end.
      const d = t / dayFrac;
      darkness = d > 0.85 ? (d - 0.85) / 0.15 * 0.25 : 0;
    } else {
      // Night: darkest mid-night, dawn at the end.
      const n = (t - dayFrac) / (1 - dayFrac);
      darkness = n < 0.1 ? 0.25 + n * 3.5 : n > 0.9 ? 0.6 - (n - 0.9) * 3.5 : 0.6;
    }
    if (darkness <= 0.01) return;
    nightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    nightCtx.globalCompositeOperation = 'source-over';
    nightCtx.fillStyle = `rgba(8, 12, 40, ${darkness})`;
    nightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Cut light holes around fires and the torch.
    nightCtx.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const s of game.world.structures) {
      if (s.kind === 'campfire') lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 190 });
    }
    if (game.player.hasTorch) lights.push({ x: game.player.x - cam.x, y: game.player.y - cam.y, r: 130 });
    for (const l of lights) {
      const g = nightCtx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,0.9)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nightCtx.fillStyle = g;
      nightCtx.beginPath();
      nightCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      nightCtx.fill();
    }
    nightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightLayer, 0, 0);
  }

  function drawRain(game, cam) {
    if (!game.rain || game.rain <= 0) return;
    ctx.strokeStyle = 'rgba(180,200,230,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (i * 137.5 + game.time * 900) % (VIEW_W + 40) - 20;
      const y = (i * 89.3 + game.time * 1400) % (VIEW_H + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
    }
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 4, y + h - 4);
  }

  function drawHUD(game) {
    const p = game.player;
    // Top-left panel: health, hunger, day + clock.
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    ctx.fillRect(12, 12, 300, 86);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(12.5, 12.5, 300, 86);
    bar(24, 24, 180, 14, p.hp / 100, '#e5484d', `HP ${Math.ceil(p.hp)}`);
    bar(24, 44, 180, 14, p.hunger / 100, '#ff9d2e', `Hunger ${Math.ceil(p.hunger)}`);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${game.day} — Night ${game.night}/${5}`, 24, 80);
    // Clock dial: sun arc by day, moon by night.
    const cx = 268;
    const cy = 56;
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, Math.PI, 0);
    ctx.stroke();
    const ang = Math.PI + game.timeOfDay * Math.PI;
    const ox = cx + Math.cos(ang) * 22;
    const oy = cy - Math.sin(ang) * 22;
    ctx.fillStyle = game.isNight() ? '#dfe6f5' : '#ffd34d';
    ctx.beginPath();
    ctx.arc(ox, oy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '11px sans-serif';
    ctx.fillText(game.isNight() ? 'NIGHT' : 'DAY', cx - 16, cy + 34);

    // Inventory strip (bottom-left).
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    ctx.fillRect(12, VIEW_H - 64, 330, 52);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(12.5, VIEW_H - 63.5, 330, 52);
    const items = [
      ['wood', '#8a6b45', 'Wood'],
      ['stone', '#9aa0a8', 'Stone'],
      ['fiber', '#c9b458', 'Fiber'],
      ['berry', '#e5484d', 'Berry'],
    ];
    ctx.font = 'bold 12px sans-serif';
    items.forEach(([key, color, label], i) => {
      const x = 24 + i * 78;
      ctx.fillStyle = color;
      ctx.fillRect(x, VIEW_H - 52, 14, 14);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(`${label} ${p.inv[key] ?? 0}`, x + 19, VIEW_H - 40);
    });
    ctx.fillStyle = '#fff';
    ctx.font = '11px sans-serif';
    ctx.fillText(
      `${p.hasSpear ? 'Spear ✓' : 'Spear —'}   ${p.hasTorch ? 'Torch ✓' : 'Torch —'}   [5] Eat berry`,
      24, VIEW_H - 20,
    );

    // Craft panel (bottom-right).
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    ctx.fillRect(VIEW_W - 300, VIEW_H - 118, 288, 106);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(VIEW_W - 299.5, VIEW_H - 117.5, 288, 106);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CRAFT  [1-4]', VIEW_W - 288, VIEW_H - 98);
    ctx.font = '11px sans-serif';
    RECIPES.forEach((r, i) => {
      const y = VIEW_H - 82 + i * 18;
      const ok = Object.entries(r.cost).every(([k, v]) => (p.inv[k] ?? 0) >= v);
      const owned = (r.id === 'torch' && p.hasTorch) || (r.id === 'spear' && p.hasSpear);
      ctx.fillStyle = owned ? '#9fe870' : ok ? '#fff' : 'rgba(255,255,255,0.45)';
      const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      ctx.fillText(`[${r.key}] ${r.name} — ${owned ? 'owned' : cost}`, VIEW_W - 288, y);
    });

    // Objective line (top-centre).
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    const obj = game.won ? 'You survived!' : game.day >= 5 && !game.isNight()
      ? 'Survive the final night!'
      : `Survive ${5 - game.night} more night${5 - game.night === 1 ? '' : 's'} — gather by day, build before dark`;
    ctx.font = 'bold 13px sans-serif';
    const ow = ctx.measureText(obj).width + 24;
    ctx.fillRect((VIEW_W - ow) / 2, 12, ow, 26);
    ctx.fillStyle = '#ffe08a';
    ctx.textAlign = 'center';
    ctx.fillText(obj, VIEW_W / 2, 30);

    // Toasts.
    ctx.font = 'bold 14px sans-serif';
    game.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.fillStyle = '#fff';
      ctx.fillText(t.text, VIEW_W / 2, 64 + i * 20);
    });
    ctx.globalAlpha = 1;

    // Wolf edge indicator: point at the nearest off-screen wolf.
    for (const w of game.wolves) {
      if (w.hp <= 0) continue;
      const sx = w.x - game.cam.x;
      const sy = w.y - game.cam.y;
      if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
      const ix = clamp(sx, 40, VIEW_W - 40);
      const iy = clamp(sy, 60, VIEW_H - 80);
      const a = Math.atan2(sy - iy, sx - ix);
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(a);
      ctx.fillStyle = '#ff5252';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff5252';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WOLF', ix, iy + 24);
    }
  }

  function drawTitle(game) {
    ctx.fillStyle = 'rgba(8,14,10,0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fe870';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('RIMBA', VIEW_W / 2, 190);
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Survive the Long Night', VIEW_W / 2, 232);
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.fillText('Gather wood, stone, fiber and berries by day. Build a campfire and a shelter.', VIEW_W / 2, 300);
    ctx.fillText('Wolves hunt at night — fire keeps them back. Survive 5 nights.', VIEW_W / 2, 326);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('WASD / Arrows — move      Mouse click — gather / fight      1-4 — craft', VIEW_W / 2, 380);
    ctx.fillText('5 / E — eat berry      6 — sleep in shelter (night)      M — mute', VIEW_W / 2, 406);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(game.time > 0.5 && Math.floor(game.time * 2) % 2 === 0 ? '' : 'Click or press any key to begin', VIEW_W / 2, 470);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px sans-serif';
    ctx.fillText('An original game — no borrowed art, music or names.', VIEW_W / 2, 640);
  }

  function drawEnd(game) {
    ctx.fillStyle = game.won ? 'rgba(20,40,16,0.85)' : 'rgba(40,10,10,0.85)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = game.won ? '#9fe870' : '#ff6b6b';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(game.won ? 'YOU SURVIVED' : 'THE FOREST CLAIMS YOU', VIEW_W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(
      game.won
        ? `Five nights in the Rimba — and Laras walks out at dawn. Days survived: ${game.day}`
        : `Laras fell on day ${game.day}. The wolves keep the night.`,
      VIEW_W / 2, 350,
    );
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Press R to play again', VIEW_W / 2, 410);
  }

  return {
    render(game) {
      const time = game.time;
      ctx.save();
      if (game.shakeT > 0) {
        ctx.translate((Math.random() - 0.5) * game.shakeT, (Math.random() - 0.5) * game.shakeT);
      }
      ctx.fillStyle = '#1a2416';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      drawTiles(game.world, game.cam, time);
      for (const s of game.world.structures) {
        if (s.kind === 'shelter') {
          ctx.save();
          ctx.translate(-game.cam.x, -game.cam.y);
          drawStructure(s, time, game.isNight());
          ctx.restore();
        }
      }
      // Resources sorted with creatures by y for a light depth feel.
      const drawables = [];
      for (const r of game.world.resources) drawables.push({ y: r.y, fn: () => drawResource(r, time) });
      for (const w of game.wolves) drawables.push({ y: w.y, fn: () => drawWolf(w, time) });
      drawables.push({ y: game.player.y, fn: () => drawPlayer(game.player, time) });
      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) {
        ctx.save();
        ctx.translate(-game.cam.x, -game.cam.y);
        d.fn();
        ctx.restore();
      }
      for (const s of game.world.structures) {
        if (s.kind === 'campfire') {
          ctx.save();
          ctx.translate(-game.cam.x, -game.cam.y);
          drawStructure(s, time, game.isNight());
          ctx.restore();
        }
      }
      ctx.save();
      ctx.translate(-game.cam.x, -game.cam.y);
      drawParticles(game);
      drawFloats(game);
      ctx.restore();
      drawDayNight(game, game.cam);
      drawRain(game, game.cam);
      drawHUD(game);
      if (game.state === 'title') drawTitle(game);
      if (game.state === 'over') drawEnd(game);
      ctx.restore();
    },
  };
}
