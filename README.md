# Summit Pass — Mountain Time Trial
[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Climaxcuy/racing-summit-pass/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Climaxcuy/racing-summit-pass/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A three.js low-poly 3D mountain-pass time trial. Climb a winding pass with
six hairpins, chase your own best-lap ghost car, and beat the split times
sector by sector — S1, S2, S3 — to the summit finish gantry.

## How to play

- **Arrows / WASD** — drive and steer
- **Down / S** — brake (brake early before hairpins!)
- **Space** — handbrake
- **R** — restart the run
- **Mouse / touch** — drag left-right to steer, hold the upper half to accelerate

## The race

- 3 laps of the mountain loop, 3 sectors per lap with live split times.
- The **ghost car** (translucent cyan) replays your best lap — the gap in
  seconds is always on the HUD, green when you are ahead, red when behind.
- **Brake boards 3-2-1** and chevron signs mark every hairpin; the HUD
  flashes `BRAKE EARLY` when the next hairpin is near and you are too fast.
- The minimap shows the whole climbing loop, your position, and the ghost.

## Tech

- `game/index.html` — page + HUD
- `game/src/config.js` — tuning constants
- `game/src/track.js` — mountain loop, road, gantry, trees, mountains
- `game/src/car.js` — player coupe + ghost car, track physics helpers
- `game/src/input.js` — keyboard + mouse/touch
- `game/src/render.js` — three.js scene, sunset sky, chase camera
- `game/src/shots.js` — deterministic screenshot states (`?shot=…&seed=…`)
- `game/src/audio.js` — synthesized engine + wind (WebAudio, no files)
- `game/src/main.js` — game loop, HUD, minimap, results
- `game/vendor/three.min.js` — three.js r160 (vendored library)
- `main.ts` — entrypoint: copies `game/` + `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` and builds the dossier

Deterministic screenshots: open `game/index.html?shot=play&seed=7` (mid-race),
`?shot=hairpin&seed=7`, `?shot=finish&seed=7`, `?shot=end&seed=7`.
No network, no eval, no service worker — fully offline.
