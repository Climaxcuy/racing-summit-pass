// config.js — Summit Pass: single source of truth for tuning.
// One job: constants only. No DOM, no three.js, no game state.
(function (global) {
  'use strict';

  var SUMMIT_CONFIG = {
    title: 'SUMMIT PASS',
    subtitle: 'Mountain Time Trial',
    carName: 'SUMMIT GT',
    ghostName: 'GHOST — BEST LAP',
    lapsTotal: 3,
    sectorsTotal: 3,
    // Speeds are km/h in the HUD; physics works in m/s (divide by 3.6).
    topSpeedKmh: 224,
    accelMs2: 15.0,
    brakeMs2: 27.0,
    dragPerSec: 0.22,
    offRoadGrip: 0.55,
    roadHalfWidth: 4.6,
    // Hairpin braking: warn this far (metres) before a sharp turn.
    brakeWarnMetres: 130,
    // Ghost pace: fraction of the player's target speed on the same bend.
    ghostPace: 0.985,
    // Deterministic best-lap splits (seconds) used for the ghost + shot HUD.
    bestSplits: [38.42, 41.05, 36.88],
    bestLapTotal: 116.35,
    // Shot defaults: [u, lap, speedKmh, ghostGapSeconds]
    shots: {
      start: { u: 0.015, lap: 1, speedKmh: 0, ghostGap: 0.00, sector: 1 },
      play: { u: 0.47, lap: 2, speedKmh: 168, ghostGap: -0.42, sector: 2 },
      hairpin: { u: 0.62, lap: 2, speedKmh: 96, ghostGap: 0.31, sector: 2 },
      finish: { u: 0.975, lap: 3, speedKmh: 187, ghostGap: -0.87, sector: 3 },
      end: { u: 0.999, lap: 3, speedKmh: 0, ghostGap: -1.24, sector: 3 }
    },
    palette: {
      skyTop: '#2b3a6e',
      skyMid: '#e8804f',
      skyLow: '#f7b267',
      fog: '#e08a52',
      rock: '#8a7f78',
      rockDark: '#5d564f',
      pine: '#1d5c33',
      pineDark: '#14401f',
      trunk: '#5a3d24',
      asphalt: '#3a3a40',
      asphaltEdge: '#f5f0e1',
      playerRed: '#d21f2b',
      ghostCyan: '#37e0e6',
      accentAmber: '#ffb02e',
      hudBg: 'rgba(12,14,22,0.72)'
    }
  };

  global.SUMMIT_CONFIG = SUMMIT_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
