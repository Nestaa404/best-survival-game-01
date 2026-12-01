# RIMBA — Survive the Long Night

![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)
![make.fun rank](https://make.fun/badge/best-survival-game-20261130-2200/Nestaa404/best-survival-game-01/rank.svg)
![make.fun reward](https://make.fun/badge/best-survival-game-20261130-2200/Nestaa404/best-survival-game-01/reward.svg)

Entry for the make.fun bounty **[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200)**.

Laras is a forager alone in the Rimba forest. Gather wood, stone, fiber and
berries by day, build a campfire and a shelter before dark — and survive 5
nights while wolves hunt in the dark. Fire keeps them back; hunger and cold
do not forgive.

## How to play

- **WASD / Arrow keys** — move
- **Mouse click** — gather a tree, rock, bush or flax; fight a wolf up close
- **1** Torch (2 wood + 1 fiber) — light that follows you
- **2** Campfire (5 wood + 3 stone) — warmth, light, keeps wolves back
- **3** Shelter (8 wood + 4 fiber) — sleep through the night (key **6**)
- **4** Spear (3 wood + 2 stone) — wolves fall in 2 hits
- **5 / E** — eat a berry (+25 hunger)
- **M** — mute

Win by surviving 5 nights. Lose when health reaches zero — starvation drains
health, and so do wolf bites. Sleeping in the shelter skips the night but
costs 30 hunger.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files and all
sound is synthesized with WebAudio.

## Layout

- `game/index.html` — the page, a 1280×720 canvas
- `game/src/config.js` — every tuned number
- `game/src/random.js` — seeded RNG (reproducible world + screenshots)
- `game/src/world.js` — island generation, terrain, resources, collision
- `game/src/player.js` — movement, gathering, eating, crafting
- `game/src/creatures.js` — wolves: night hunts, fire fear, knockback
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — world, light, day/night, weather, HUD
- `game/src/audio.js` — synthesized sounds (no audio files)
- `game/src/shots.js` — deterministic screenshot setups (`?shot=cover|night|build|gather`)
- `game/src/main.js` — state machine, clock, day/night rules
- `main.ts` — the make.fun entrypoint: copies `game/` + `screenshots/` and
  writes `dossier.json` with the vendored library
- `screenshots/` — 4 real renders of the game's own code

Screenshots: **1-cover** (day, chopping by the campfire, wolf at the
treeline), **2-night** (torch + campfire glow, two wolves closing in),
**3-build** (dusk, shelter + campfire, gathering berries),
**4-gather** (morning rain, mining stone).

## License

MIT — see [LICENSE](LICENSE).
