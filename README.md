# Summit Pass — Mountain Time Trial
[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Climaxcuy/racing-summit-pass/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Climaxcuy/racing-summit-pass/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A three.js low-poly mountain pass time trial for the make.fun
best-racing-game-20261202-2000 bounty. Climb six hairpins to the summit
against the ghost of your own best lap, with sector splits, named rivals
and a braking board before every hairpin.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
Drive with Arrow keys / WASD, brake with Down / S, handbrake with Space,
steer by dragging the mouse. Press R to restart. Beat the ghost
(KESTREL, best lap 1:56.350) to the top.

- 3 laps, 6 hairpins, point-to-point climb loop with a rock-cut tunnel
- Ghost car (best-lap recording) + two named rivals (MARLOWE, VEX)
- Sector splits S1/S2/S3, running order with gaps, minimap, speed readout
- Deterministic screenshots: `?shot=cover|play|play2|finish|end&seed=7`

## Structure

- `game/index.html` — page + HUD layout
- `game/src/config.js` — tuning constants, seeded RNG, time formatting
- `game/src/track.js` — mountain loop, road ribbon, peaks, pines, gantry
- `game/src/car.js` — low-poly coupe builder + track posing
- `game/src/input.js` — keyboard + mouse steering
- `game/src/physics.js` — laps, sectors, autopilot, ghost and rivals
- `game/src/render.js` — three.js scene, chase camera, dust
- `game/src/hud.js` — HUD text + minimap
- `game/src/audio.js` — synthesised engine hum (WebAudio, no files)
- `game/src/shots.js` — deterministic screenshot poses
- `game/src/main.js` — boot + game loop
- `game/vendor/three.min.js` — three.js r160 (vendored library)

## License

MIT — see LICENSE.
