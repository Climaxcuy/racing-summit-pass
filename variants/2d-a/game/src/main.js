// Summit Pass 2D-A — main: the top-down time trial.
// Same race as the 3D version (distance along the pass, lateral offset,
// speed, 3 sectors, ghost gap) with a following top-down camera. Keyboard
// Arrows/WASD drive; ?shot=start|play|end stages deterministic screenshots
// with an autopilot that brakes early for the hairpins.

import { CAR, COUNTDOWN_SECONDS, GHOST_PACE, SECTOR_COUNT, SHOT } from './config.js';
import { PassMap } from './track.js';

const STEP = 1 / 60;
const SECTOR_NAMES = ['VALLEY CLIMB', 'HAIRPIN STAIRS', 'SUMMIT PUSH'];

function cornerSpeed(curvature) {
  if (curvature < 0.004) return CAR.maxSpeed;
  return Math.min(CAR.maxSpeed, Math.sqrt(9.5 / curvature) * 0.92);
}

function signedCurvature(map, distance) {
  const a = map.tangentAt(Math.max(0, distance - 3));
  const b = map.tangentAt(Math.min(map.length, distance + 3));
  let d = Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z);
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d / 6;
}

class Run2D {
  constructor(map) {
    this.map = map;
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
  }

  startClock() {
    this.running = true;
    this.countdown = 0;
  }

  simulateGhost() {
    const table = [];
    let distance = 0;
    let speed = 0;
    let t = 0;
    const dt = 1 / 60;
    while (distance < this.map.length && t < 180) {
      const look = distance + speed * 1.1;
      const target = cornerSpeed(this.map.curvatureAt(look)) * GHOST_PACE;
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
    for (let i = 0; i < this.ghostTable.length; i += 1) {
      if (this.ghostTable[i].t >= time) return this.ghostTable[i].distance;
    }
    return this.ghostTable.length ? this.ghostTable[this.ghostTable.length - 1].distance : 0;
  }

  ghostGapSeconds() {
    return (this.distance - this.ghostDistanceAt(this.time)) / Math.max(8, this.speed);
  }

  ghostSplit(sector) {
    const bounds = this.map.sectorBounds;
    const timeAt = (d) => {
      for (let i = 0; i < this.ghostTable.length; i += 1) {
        if (this.ghostTable[i].distance >= d) return this.ghostTable[i].t;
      }
      return this.ghostTable.length ? this.ghostTable[this.ghostTable.length - 1].t : 0;
    };
    return timeAt(bounds[sector + 1]) - timeAt(bounds[sector]);
  }

  step(dt, input) {
    if (!this.running || this.finished) return;
    this.time += dt;
    const offRoad = Math.abs(this.lateral) > 5.5;
    const top = offRoad ? CAR.maxSpeed * 0.45 : CAR.maxSpeed;
    if (input.up) this.speed += CAR.accel * dt;
    if (input.down) this.speed -= CAR.brake * dt;
    if (input.handbrake) this.speed -= CAR.brake * 0.6 * dt;
    this.speed -= this.speed * 0.05 * dt + this.speed * this.speed * 0.0012 * dt;
    if (offRoad) this.speed -= this.speed * 0.55 * dt;
    this.speed = Math.max(0, Math.min(top, this.speed));
    const steer = typeof input.steer === 'number' ? input.steer : (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const push = signedCurvature(this.map, this.distance) * this.speed * this.speed * 0.55;
    this.latVel += (steer * CAR.steerRate - push) * dt;
    this.latVel *= Math.max(0, 1 - 3.2 * dt);
    this.lateral += this.latVel * dt;
    const edge = 5.5 + 2.5 + 1.5;
    if (this.lateral > edge) {
      this.lateral = edge;
      this.latVel = -Math.abs(this.latVel) * 0.4;
    } else if (this.lateral < -edge) {
      this.lateral = -edge;
      this.latVel = Math.abs(this.latVel) * 0.4;
    }
    this.distance += this.speed * dt;
    const nextBound = this.map.sectorBounds[this.sector + 1];
    if (nextBound !== undefined && this.distance >= nextBound) {
      const split = this.time - this.sectorStart;
      this.sectorTimes.push(split);
      this.splitText = `SPLIT ${formatGap(split - this.ghostSplit(this.sector))}`;
      this.sectorStart = this.time;
      this.sector += 1;
      if (this.sector < SECTOR_COUNT) this.banner = `${SECTOR_NAMES[this.sector]} — SECTOR ${this.sector + 1}`;
    }
    if (this.distance >= this.map.length) {
      this.distance = this.map.length;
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
}

function autopilotDrive(run, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const look = run.distance + run.speed * 1.1;
    const target = cornerSpeed(run.map.curvatureAt(look));
    const steer = Math.max(-1, Math.min(1, -run.lateral * 0.9 - run.latVel * 0.35));
    run.step(STEP, { up: run.speed < target, down: run.speed > target + 1.5, steer });
    if (run.finished) break;
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, '0')}:${(seconds - m * 60).toFixed(3).padStart(6, '0')}`;
}

function formatGap(seconds) {
  if (!Number.isFinite(seconds)) return '--.--';
  return `${seconds >= 0 ? '+' : '-'}${Math.abs(seconds).toFixed(2)}`;
}

const $ = (id) => document.getElementById(id);

function updateHud(run) {
  $('hud-sector').textContent = `SEKTOR ${Math.min(run.sector, SECTOR_COUNT - 1) + 1}/3`;
  $('hud-split').textContent = run.splitText;
  $('hud-speed').textContent = `${Math.round(run.speed * 3.6)}`;
  $('hud-time').textContent = formatTime(run.time);
  $('hud-gap').textContent = formatGap(run.running ? run.ghostGapSeconds() : 0);
  $('hud-gap').className = run.running && run.ghostGapSeconds() <= 0 ? 'good' : 'bad';
  $('hud-progress').style.width = `${Math.min(100, (run.distance / run.map.length) * 100)}%`;
  $('hud-sector-mark').textContent = SECTOR_NAMES[Math.min(run.sector, SECTOR_COUNT - 1)];
  const banner = $('hud-banner');
  if (run.finished) banner.classList.add('hidden');
  else {
    banner.textContent = run.banner;
    banner.classList.remove('hidden');
  }
  const count = $('hud-countdown');
  if (run.countdown > 0 && !run.finished) {
    count.textContent = run.countdown > 0.5 ? String(Math.ceil(run.countdown)) : 'GO!';
    count.classList.remove('hidden');
  } else count.classList.add('hidden');
  const result = $('hud-result');
  if (run.result) {
    $('result-title').textContent = run.result.title;
    $('result-lines').innerHTML = run.result.lines.map((l) => `<div>${l}</div>`).join('');
    result.classList.remove('hidden');
  } else result.classList.add('hidden');
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const map = new PassMap();
  const run = new Run2D(map);
  const keys = {};
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === 'KeyR' && run.finished) run.reset();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });
  window.addEventListener('pointerdown', () => {
    if (run.finished) run.reset();
  });
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const shotMode = shot === 'start' || shot === 'play' || shot === 'end';

  function drawFrame() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const p = map.pointAt(run.distance);
    // Camera follows the car, looking a little ahead along the road.
    const ahead = map.pointAt(Math.min(map.length, run.distance + 26));
    const cx = (p.x + ahead.x) / 2;
    const cz = (p.z + ahead.z) / 2;
    const scale = Math.min(w, h) / 150;
    map.draw(ctx, w, h, cx, cz, scale);
    const ghostD = run.ghostDistanceAt(run.time);
    if (ghostD >= 0 && ghostD < map.length) {
      map.drawCar(ctx, w, h, cx, cz, scale, ghostD, -2.4, '#9fd8ff', true);
    }
    map.drawCar(ctx, w, h, cx, cz, scale, run.distance, run.lateral, '#c22424', false);
    // North arrow + "SUMMIT" marker at the finish so the goal reads at a glance.
    const fp = map.pointAt(map.length - 2);
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.max(13, scale * 2.2)}px sans-serif`;
    ctx.textAlign = 'center';
    const fx = w / 2 + (fp.x - cx) * scale;
    const fz = h / 2 + (fp.z - cz) * scale;
    if (fx > 40 && fx < w - 40 && fz > 30 && fz < h - 30) {
      ctx.fillText('▲ SUMMIT FINISH', fx, fz - 14 * scale);
    }
  }

  if (shotMode) {
    run.startClock();
    autopilotDrive(run, shot === 'play' ? SHOT.play : shot === 'end' ? SHOT.end : SHOT.start);
    run.countdown = 0;
    drawFrame();
    if (shot === 'end' && run.result) updateHud(run);
    else updateHud(run);
    return;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!run.finished) {
      if (run.countdown > 0) {
        run.countdown -= dt;
        if (run.countdown <= 0) run.startClock();
      } else if (!run.running) run.startClock();
    }
    acc += dt;
    while (acc >= STEP) {
      run.step(STEP, {
        up: !!(keys.ArrowUp || keys.KeyW),
        down: !!(keys.ArrowDown || keys.KeyS),
        left: !!(keys.ArrowLeft || keys.KeyA),
        right: !!(keys.ArrowRight || keys.KeyD),
        handbrake: !!keys.Space,
      });
      acc -= STEP;
    }
    drawFrame();
    updateHud(run);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
