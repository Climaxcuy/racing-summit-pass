// Summit Pass — main: the race itself.
// One SummitRun holds the physics (distance along the pass, lateral offset,
// speed, sectors, splits, ghost gap). The page loop steps it at a fixed
// 60 Hz, draws it through render.js and reads keys through input.js.
// ?shot=start|play|end stages a deterministic screenshot scene instead.

import { CAR, COUNTDOWN_SECONDS, GHOST, ROAD_HALF_WIDTH, SHOULDER, SECTOR_COUNT } from './config.js';
import { cornerSpeed, stageShot } from './shots.js';
import { createInput } from './input.js';
import { createRenderer, updateHud, formatTime, formatGap } from './render.js';
import { createAudio } from './audio.js';

const STEP = 1 / 60;
const SECTOR_NAMES = ['VALLEY CLIMB', 'HAIRPIN STAIRS', 'SUMMIT PUSH'];

// Signed curvature: how fast the road heading turns, per metre, with sign.
// Positive turns push the car to the right, negative to the left.
function signedCurvature(track, distance) {
  const a = track.tangentAt(Math.max(0, distance - 3));
  const b = track.tangentAt(Math.min(track.length, distance + 3));
  const h1 = Math.atan2(a.x, a.z);
  const h2 = Math.atan2(b.x, b.z);
  let d = h2 - h1;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d / 6;
}

export class SummitRun {
  constructor(track) {
    this.track = track;
    this.ghostTable = this.simulateGhost();
    this.reset();
  }

  reset() {
    this.distance = 0;
    this.lateral = 0;
    this.latVel = 0;
    this.speed = 0;
    this.time = 0;
    this.running = false;
    this.countdown = COUNTDOWN_SECONDS;
    this.finished = false;
    this.sector = 0;
    this.sectorTimes = [];
    this.sectorStart = 0;
    this.splitText = 'SPLIT --.--';
    this.banner = 'SUMMIT PASS — 6 HAIRPINS TO THE TOP';
    this.result = null;
    this.steerAngle = 0;
    this.lean = 0;
  }

  startClock() {
    this.running = true;
    this.countdown = 0;
  }

  // Ghost replay: the best lap, simulated once at GHOST.pace with the same
  // fine timestep and the same cornering model as the player, sampled every
  // quarter second so the gap readout is exact. A coarse step here used to
  // make the ghost far slower than its pace (brake overshoot each step).
  simulateGhost() {
    const table = [];
    let distance = 0;
    let speed = 0;
    let t = 0;
    const dt = 1 / 60;
    while (distance < this.track.length && t < 180) {
      const look = distance + speed * 1.1;
      const target = cornerSpeed(this.track.curvatureAtDistance(look)) * GHOST.pace;
      if (speed < target) speed += CAR.accel * dt;
      else if (speed > target) speed -= CAR.brake * dt;
      speed = Math.max(0, Math.min(CAR.maxSpeed, speed));
      distance += speed * dt;
      t += dt;
      if (Math.round(t * 4) !== Math.round((t - dt) * 4)) table.push({ t, distance });
    }
    table.push({ t, distance });
    return table;
  }

  ghostDistanceAt(time) {
    const table = this.ghostTable;
    if (time <= 0) return 0;
    for (let i = 0; i < table.length; i += 1) {
      if (table[i].t >= time) return table[i].distance;
    }
    return table.length ? table[table.length - 1].distance : 0;
  }

  ghostGapSeconds() {
    const ghostD = this.ghostDistanceAt(this.time);
    return (this.distance - ghostD) / Math.max(8, this.speed);
  }

  step(dt, input) {
    if (!this.running || this.finished) return;
    // Countdown ticks in the page loop, not here; the clock runs only after GO.
    this.time += dt;
    // Longitudinal: throttle, brake, drag, off-road grip loss.
    const offRoad = Math.abs(this.lateral) > ROAD_HALF_WIDTH;
    const top = offRoad ? CAR.maxSpeed * CAR.gripOffRoad : CAR.maxSpeed;
    if (input.up) this.speed += CAR.accel * dt;
    if (input.down) this.speed -= CAR.brake * dt;
    if (input.handbrake) this.speed -= CAR.brake * 0.6 * dt;
    this.speed -= this.speed * 0.05 * dt + this.speed * this.speed * 0.0012 * dt;
    if (offRoad) this.speed -= this.speed * 0.55 * dt;
    this.speed = Math.max(0, Math.min(top, this.speed));
    // Lateral: steering fights the centrifugal push of the corner.
    // steer +1 (right key) moves the car toward +lateral (the right side of
    // the road); a corner pushes it outward, away from the turn.
    const steer = typeof input.steer === 'number' ? input.steer : (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const curve = signedCurvature(this.track, this.distance);
    const push = curve * this.speed * this.speed * 0.55;
    this.latVel += (steer * 16 - push) * dt;
    this.latVel *= Math.max(0, 1 - 3.2 * dt);
    this.lateral += this.latVel * dt;
    const edge = ROAD_HALF_WIDTH + SHOULDER + 1.5;
    if (this.lateral > edge) {
      this.lateral = edge;
      this.latVel = -Math.abs(this.latVel) * 0.4;
    } else if (this.lateral < -edge) {
      this.lateral = -edge;
      this.latVel = Math.abs(this.latVel) * 0.4;
    }
    this.steerAngle = steer * 0.16 + this.latVel * 0.012;
    this.lean = steer;
    this.distance += this.speed * dt;
    // Sectors: crossing a bound banks the split and the delta vs the ghost.
    const nextBound = this.track.sectorBounds[this.sector + 1];
    if (nextBound !== undefined && this.distance >= nextBound) {
      const split = this.time - this.sectorStart;
      this.sectorTimes.push(split);
      const ghostSplit = this.ghostSplit(this.sector);
      this.splitText = `SPLIT ${formatGap(split - ghostSplit)}`;
      this.sectorStart = this.time;
      this.sector += 1;
      if (this.sector < SECTOR_COUNT) this.banner = `${SECTOR_NAMES[this.sector]} — SECTOR ${this.sector + 1}`;
    }
    if (this.distance >= this.track.length) {
      this.distance = this.track.length;
      this.finished = true;
      const split = this.time - this.sectorStart;
      this.sectorTimes.push(split);
      const ghostTotal = this.ghostTable.length ? this.ghostTable[this.ghostTable.length - 1].t : 0;
      const totalGap = this.time - ghostTotal;
      this.banner = 'FINISH';
      this.result = {
        title: totalGap <= 0 ? 'SUMMIT CONQUERED — NEW BEST' : 'SUMMIT REACHED',
        lines: [
          `TOTAL  ${formatTime(this.time)}  (${formatGap(totalGap)} vs ghost)`,
          `S1 ${formatTime(this.sectorTimes[0] ?? 0)}   S2 ${formatTime(this.sectorTimes[1] ?? 0)}   S3 ${formatTime(this.sectorTimes[2] ?? 0)}`,
          'Press R or click to run the pass again',
        ],
      };
    }
  }

  ghostSplit(sector) {
    // Ghost sector time from the replay table: time it reaches each bound.
    const bounds = this.track.sectorBounds;
    const timeAt = (d) => {
      for (let i = 0; i < this.ghostTable.length; i += 1) {
        if (this.ghostTable[i].distance >= d) return this.ghostTable[i].t;
      }
      return this.ghostTable.length ? this.ghostTable[this.ghostTable.length - 1].t : 0;
    };
    return timeAt(bounds[sector + 1]) - timeAt(bounds[sector]);
  }
}

function hudState(run, view) {
  return {
    sector: Math.min(run.sector, SECTOR_COUNT - 1),
    sectorName: SECTOR_NAMES[Math.min(run.sector, SECTOR_COUNT - 1)],
    splitText: run.splitText,
    speedKmh: run.speed * 3.6,
    time: run.time,
    ghostGap: run.running ? run.ghostGapSeconds() : 0,
    distance: run.distance,
    trackLength: run.track.length,
    finished: run.finished,
    banner: run.finished ? '' : run.banner,
    countdown: run.countdown > 0 && !run.finished ? (run.countdown > 0.5 ? String(Math.ceil(run.countdown)) : 'GO!') : '',
    result: run.result,
  };
}

function boot() {
  const canvas = document.getElementById('game');
  const view = createRenderer(canvas);
  const run = new SummitRun(view.track);
  const input = createInput();
  const audio = createAudio();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const shotMode = shot === 'start' || shot === 'play' || shot === 'end';

  function resize() {
    view.resize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);
  resize();

  if (shotMode) {
    const scene = stageShot(shot, run);
    run.countdown = 0;
    const frame = {
      distance: run.distance,
      lateral: run.lateral,
      steerAngle: run.steerAngle,
      speed: run.speed,
      lean: run.lean,
      ghostDistance: run.ghostDistanceAt(run.time),
    };
    // The chase camera eases toward the car; draw repeatedly so it settles
    // on the car before the screenshot is taken (one draw leaves it mid-air).
    for (let i = 0; i < 12; i += 1) view.draw(frame);
    updateHud({
      ...hudState(run, view),
      banner: scene === 'end' ? 'FINISH' : scene === 'play' ? 'HAIRPIN STAIRS — SECTOR 2' : 'SUMMIT PASS — 6 HAIRPINS TO THE TOP',
      countdown: '',
      result: scene === 'end' ? run.result : null,
    });
    document.getElementById('status').textContent =
      `Summit Pass screenshot scene: ${scene}, ${formatTime(run.time)}`;
    return;
  }

  let last = performance.now();
  let acc = 0;
  input.onClick = () => {
    audio.unlock();
    if (run.finished) {
      run.reset();
      return;
    }
    if (!run.running && run.countdown > 0) {
      // Clicking skips the wait: the countdown still shows, clock starts at GO.
    }
  };
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && run.finished) run.reset();
  });

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!run.finished) {
      if (run.countdown > 0) {
        run.countdown -= dt;
        if (run.countdown <= 0) run.startClock();
      } else if (!run.running) {
        run.startClock();
      }
    }
    acc += dt;
    while (acc >= STEP) {
      run.step(STEP, input);
      acc -= STEP;
    }
    audio.update(run.speed / CAR.maxSpeed, run.running && !run.finished);
    view.draw({
      distance: run.distance,
      lateral: run.lateral,
      steerAngle: run.steerAngle,
      speed: run.speed,
      lean: run.lean,
      ghostDistance: run.ghostDistanceAt(run.time),
    });
    updateHud(hudState(run, view));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
