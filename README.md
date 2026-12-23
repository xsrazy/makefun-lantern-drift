# Lantern Drift: Rooftop Rumble

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/xsrazy/makefun-lantern-drift/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/xsrazy/makefun-lantern-drift/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original 8-kart racer across sunset rooftops: wooden plank track, paper lanterns,
water towers and laundry lines. Three laps against seven rivals, with drifting,
boost pads, a shortcut ramp over the hairpin, and five pickup items.

![Starting grid under the lantern gate](screenshots/1-grid.jpg)

## Play

Open `game/index.html` in a desktop browser, or serve the folder with any static
server. No build step, no network requests, no external libraries: plain canvas
and ES modules, all sound synthesized with WebAudio.

- **WASD / Arrow keys** drive, **Shift** drifts (release for a mini-boost)
- **Space** uses your item, **P** pauses, **R** restarts, **M** mutes
- Pick your kart colour on the title screen with the mouse, then Start Race

## Items

Grab a floating `?` box and the roulette decides, weighted by race position:
leaders get defence, tail-enders get comebacks.

| Item | Effect |
| --- | --- |
| Paper Rocket | Big boost |
| Soap Bubble | Shield that blocks one hit |
| Kite Magnet | Pulls you toward the kart ahead, tugging it back |
| Banana Peel | Dropped behind you; spins whoever hits it, once |
| Firecracker | Fired straight ahead; spins the first kart it meets, once |

Hits spin a kart exactly once, then it gets a short grace period. Boost pads kick,
roof tiles off the wooden track slow you down, and the signed ramp on the right
before the hairpin flies you over it if you hit it at speed. Rivals race the line,
dodge bananas, use their items, and rubber-band gently so the pack stays in sight.

## Structure

One clear job per file under `game/src/`:

- `config.js` constants, racer colours, item names, math helpers
- `track.js` segment road layout, curves, hills, boxes, pads, shortcut, minimap
- `karts.js` racer state, grid, laps, live positions, spin-once hit rule
- `items.js` item boxes, roulette, the five items, hazards and projectiles
- `ai.js` rival racing line, rubber-banding, item use
- `physics.js` player driving feel, drift charge, boost pads, shortcut jump
- `render.js` pseudo-3D segment renderer, sky, props, karts
- `hud.js` lap/position/timer, item slot, minimap, speedometer, menu, podium
- `audio.js` WebAudio synth: engine, beeps, pickup, boost, spin, fanfare
- `input.js` keyboard and mouse
- `main.js` race state machine, fixed-step loop, deterministic `?shot=` poses

`main.ts` at the root copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with the vendored make.fun library in `vendor/`.

## License

MIT
