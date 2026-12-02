// Summit Pass — shots: the deterministic screenshot scenes behind
// ?shot=start|play|end&seed=1. Each scene drives the real physics forward
// from a fresh run for a fixed number of steps, steered by an autopilot that
// brakes early for hairpins, so the frame is what a real drive looks like
// and the same seed always gives the same frame.

import { CAR, SHOT } from './config.js';

const STEP = 1 / 60;

// The fastest safe speed at a curvature: lateral grip budget, plus a margin
// so the autopilot never slides wide. The human player can beat it by
// braking later; the ghost runs at 94% of it.
export function cornerSpeed(curvature) {
  if (curvature < 0.004) return CAR.maxSpeed;
  return Math.min(CAR.maxSpeed, Math.sqrt(9.5 / curvature) * 0.92);
}

// Drive the run forward for `seconds`, steering toward the racing line and
// braking before corners. Returns the run's final state.
export function autopilotDrive(run, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const look = run.distance + run.speed * 1.1;
    const target = cornerSpeed(run.track.curvatureAtDistance(look));
    const throttle = run.speed < target;
    const brake = run.speed > target + 1.5;
    // Proportional steering toward the centre line, damped by lateral speed.
    const steer = Math.max(-1, Math.min(1, -run.lateral * 0.9 - run.latVel * 0.35));
    run.step(STEP, { up: throttle, down: brake, steer });
    if (run.finished) break;
  }
  return run;
}

// Set `run` to the named scene (start, play or end; anything else is start).
// The countdown is skipped for screenshots so the car is already moving in
// the play/end frames; the start frame keeps the grid + countdown look by
// staging the car at the line with the clock at zero.
export function stageShot(name, run) {
  run.reset();
  if (name === 'play') {
    run.startClock();
    autopilotDrive(run, SHOT.play);
    return 'play';
  }
  if (name === 'end') {
    run.startClock();
    autopilotDrive(run, SHOT.end);
    return run.finished ? 'end' : 'play';
  }
  run.startClock();
  autopilotDrive(run, SHOT.start);
  return 'start';
}
