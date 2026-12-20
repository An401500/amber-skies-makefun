# Amber Skies — Ring Courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/An401500/amber-skies-makefun/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/An401500/amber-skies-makefun/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A dawn valley mail run in the browser. Thread the gold courier rings in
order, mind fuel, hull and the stall, then bring her home to the lit runway
at dusk. Three missions: Ring Courier, Canyon Mail (low gates, gusts) and
Dusk Landing (two rings, then a proper landing — gear down).

## Play

Serve `game/` with any static server, or from this repo:

```sh
node serve.ts        # http://localhost:8080
```

No build step, no network requests, no assets: every pixel and sound is
generated in code (canvas 2D + WebAudio).

## Controls

- Arrow keys / WASD — bank, climb, dive
- Shift / Ctrl — throttle up / down
- Mouse hold — steer toward the pointer
- F — flaps · G — landing gear · Space — boost (burns fuel)
- 1 / 2 / 3 — mission · P — pause · R — restart · M — mute

Speed, altitude and heading are always on the HUD: compass tape up top,
speed and altitude tapes at the sides, and a brass instrument cluster
(airspeed, altimeter, throttle, fuel, vertical speed) below.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — missions, palette, tuning
- `game/src/world.js` — valley, rings, runway, projection
- `game/src/aircraft.js` — flight model: lift, stall, fuel, damage
- `game/src/render.js` — sky, terrain, rings, runway, the aircraft
- `game/src/hud.js` — instruments, tapes, minimap, title/end screens
- `game/src/audio.js` — procedural engine and chimes
- `game/src/main.js` — state machine, input, mission logic
- `main.ts` — make.fun hand-in (copies `game/` + `screenshots/`, writes dossier)

Built for the make.fun "Make the best flight game" bounty
(best-flight-game-20261219-1200). MIT licensed.
