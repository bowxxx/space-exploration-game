# STARLEDGER — Chart the Hollow Deep

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bowxxx/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bowxxx/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Bounty: https://make.fun/bounty/best-space-exploration-game-20261204-1200

One survey ship, the *Ledgerwing*. Fifteen uncharted worlds in the Hollow Deep.
One sol of light to write them all down.

## The expedition

- **Catalog 8 worlds** — fly close to an uncharted signal and hold `E` to scan
  it: name, class and data value resolve into your discovery log.
- **Survey 4 surfaces** — press `F` in low orbit to collect samples. Forge
  worlds and anomaly rifts pay extra and bite back.
- **Dock home** before fuel, hull or the sol runs out. The beacon refuels you,
  but the clock never stops — every route is a decision.
- Far worlds hold richer data. Ion storms drain hull, asteroid shoals crack
  it, gravity wells slingshot you for free, and the wandering comet will not
  wait. Every 3 catalogued worlds earns a beacon-drone refit: long tanks,
  deep scanner, ablative plating, ion drive, sample scoop or ledger lens.

Each sector is grown deterministically from a seed — verdant, ocean, dune,
ice, forge, crystal, ringed and storm giants, a relic world, a derelict
listening post, an anomaly rift and a comet — with its own names, traits and
samples recorded in the sector chart (`M`) and discovery codex.

## Controls

| Input | Action |
|---|---|
| `W A S D` / arrows | Thrust (the ship keeps drifting) |
| Mouse hold | Thrust toward the pointer |
| `SHIFT` | Boost — fast, thirsty |
| `SPACE` | Brake thrusters |
| `E` (hold) | Scan a nearby world |
| `F` | Survey a scanned surface |
| Click a world | Set navigation target |
| `M` / `TAB` | Sector chart + discovery codex |
| `P` / `ESC` | Pause |
| `H` | Help |
| `N` | Mute |

## Run it

Static files, no build step, no network: serve `game/` with any static HTTP
server and open `game/index.html` in desktop Chrome. All art and sound are
procedural (canvas + WebAudio); there are no external assets or libraries.

Hand-in program (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to the output and writes `dossier.json`.

## Layout

- `game/src/world.js` — seeded sector generation: worlds, sites, storms, shoals
- `game/src/ship.js` — Ledgerwing flight model, drift, gravity, refits
- `game/src/render.js` — procedural planets, rings, rifts, beacon and ship
- `game/src/hud.js` — survey ledger HUD, discovery log, chart and codex
- `game/src/audio.js` — procedural WebAudio pad, thruster, scan and discovery
- `game/src/main.js` — expedition state machine, scanning, surveying, endings
- `main.ts` + `vendor/makefun-game.ts` — deterministic dossier hand-in

MIT licensed; see `LICENSE`.
