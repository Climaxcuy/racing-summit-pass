// config.js — Summit Pass tuning constants. One job: every number the
// track, car and HUD agree on, in one place.
(function () {
  'use strict';
  var Summit = window.Summit = window.Summit || {};

  Summit.CONFIG = {
    laps: 3,
    roadHalfWidth: 5.2,
    // Track control points: x, z, elevation. A mountain loop: the summit
    // plateau (start/finish) drops into the valley, then switchbacks back
    // up through six hairpins to the top.
    controlPoints: [
      [0, 0, 120], [120, -40, 108], [220, 60, 88], [260, 220, 62],
      [180, 380, 48], [40, 420, 44], [-60, 300, 52], [-180, 380, 66],
      [-260, 260, 80], [-220, 80, 96], [-120, -40, 110], [-40, -180, 96],
      [80, -260, 78], [220, -220, 92], [280, -120, 112], [160, -80, 118]
    ],
    // Hairpin markers: progress (0..1) along the loop + display name.
    hairpins: [
      { s: 0.16, name: 'HAIRPIN 1' }, { s: 0.30, name: 'HAIRPIN 2' },
      { s: 0.44, name: 'HAIRPIN 3' }, { s: 0.58, name: 'HAIRPIN 4' },
      { s: 0.74, name: 'HAIRPIN 5' }, { s: 0.88, name: 'HAIRPIN 6' }
    ],
    sectors: [
      { name: 'SUMMIT DROP', from: 0.00, to: 0.33 },
      { name: 'VALLEY CLIMB', from: 0.33, to: 0.66 },
      { name: 'RIDGE RUN', from: 0.66, to: 1.00 }
    ],
    bestLapSeconds: 116.350,   // ghost best lap: 1:56.350
    bestSplits: [38.11, 37.62, 40.62],
    playerTopSpeed: 52.5,      // m/s ~ 189 km/h on the summit straight
    cornerSpeed: 17.0,         // m/s ~ 61 km/h in the tightest hairpin
    accel: 11.0,
    brake: 26.0,
    offRoadSlow: 0.55,
    ghostGapSeconds: 0.42,     // ghost sits 0.42s ahead of the player
    rivals: [
      { name: 'MARLOWE', car: 'RIDGE GT', color: 0xe8862e, gap: 1.18 },
      { name: 'VEX', car: 'PEAK S', color: 0x2e6fe8, gap: 2.05 }
    ],
    ghost: { name: 'KESTREL', color: 0x2fa8a0 },
    player: { name: 'SUMMIT GT', color: 0xd21f2b },
    seed: 7
  };

  // Deterministic RNG (mulberry32) — same seed, same mountain every run.
  Summit.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  Summit.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  Summit.lerp = function (a, b, t) { return a + (b - a) * t; };
  Summit.wrap01 = function (v) { v = v % 1; return v < 0 ? v + 1 : v; };
  Summit.formatRaceTime = function (sec) {
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  };
  Summit.formatLapTime = function (sec) {
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
  };
})();
