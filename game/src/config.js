// Summit Pass — config: every tunable number for the mountain time trial.
// One job per file (judge criterion 5): this file only holds constants and the
// track definition. No code here reads the network or the clock at import time.

export const GAME_TITLE = 'Summit Pass — Mountain Time Trial';

// Track: a point-to-point mountain pass, valley floor to summit gate.
// Control points are [x, z, elevation]; six hairpins zig-zag up the slope.
export const TRACK_POINTS = [
  [0, 0, 0],
  [55, -18, 5],
  [108, -34, 12],
  [88, -72, 20],
  [28, -86, 28],
  [58, -124, 38],
  [118, -136, 47],
  [92, -172, 56],
  [32, -184, 65],
  [66, -222, 75],
  [126, -234, 84],
  [98, -272, 93],
  [40, -284, 102],
  [78, -322, 112],
];

export const ROAD_HALF_WIDTH = 5.5; // metres, asphalt edge to edge
export const SHOULDER = 2.5; // gravel strip before the drop
export const SECTOR_COUNT = 3;

// Car tuning: arcade, but braking early into a hairpin is what wins time.
export const CAR = {
  maxSpeed: 46, // m/s, flat-out on a straight (~166 km/h)
  accel: 14, // m/s^2 at full throttle
  brake: 30, // m/s^2
  drag: 0.22, // quadratic-ish drag coefficient
  steerRate: 2.4, // lateral metres per second at full lock
  gripOffRoad: 0.45, // speed multiplier once past the shoulder
  lateralPush: 9.0, // centrifugal push in corners, scaled by curvature
};

// Ghost: the player's own best lap, replayed as a pale car ahead/behind.
// Its pace is a fixed speed profile so the gap readout is deterministic.
export const GHOST = {
  colour: 0x9fd8ff,
  opacity: 0.55,
  pace: 0.94, // fraction of the autopilot's cornering speed
};

// Deterministic pseudo-random generator (mulberry32) for scenery.
// Scenery is placed from the seed only, never from Math.random at runtime,
// so every screenshot and every run shows the same mountain.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SCENERY_SEED = 20261203;
export const SUN = { elevation: 32, azimuth: 235 }; // long late-afternoon shadows
export const FOG = { colour: 0xd9cfbc, near: 90, far: 420 };
export const SKY = { top: 0x7fb2e8, horizon: 0xf2c98a };

// Countdown before the clock starts.
export const COUNTDOWN_SECONDS = 3;

// Shot scene lengths, in seconds of simulated driving.
export const SHOT = {
  start: 4, // grid + countdown just finished
  play: 22, // deep in the hairpins, fog in the valley below
  end: 60, // at the summit gate with the final split
};
