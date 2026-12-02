// Summit Pass 2D-A — config: the same mountain pass, seen from above.
// Top-down map variant for the duel ladder. Same track points as the 3D
// version, same sector split, same ghost idea — different camera, different
// readability trade-off.
export const GAME_TITLE = 'Summit Pass — Mountain Time Trial (Top-Down)';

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

export const ROAD_HALF_WIDTH = 5.5;
export const SECTOR_COUNT = 3;
export const CAR = {
  maxSpeed: 46,
  accel: 14,
  brake: 30,
  steerRate: 16,
};
export const GHOST_PACE = 0.94;
export const COUNTDOWN_SECONDS = 3;
export const SHOT = { start: 4, play: 22, end: 60 };

// Deterministic scenery random (mulberry32).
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
