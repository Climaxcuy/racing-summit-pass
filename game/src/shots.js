// shots.js — Summit Pass deterministic shots.
// One job: turn ?shot=…&seed=… into a frozen, readable game state.
// Shot states are fixed numbers from config — no wall-clock randomness.
(function (global) {
  'use strict';

  var CFG = global.SUMMIT_CONFIG;

  function parseQuery() {
    var q = {};
    var raw = window.location.search.replace(/^\?/, '');
    raw.split('&').forEach(function (pair) {
      var kv = pair.split('=');
      if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    });
    return q;
  }

  // Returns null for live play, or a frozen shot descriptor.
  function getShot() {
    var q = parseQuery();
    var name = q.shot || '';
    if (!name) return null;
    var seed = parseInt(q.seed || '7', 10);
    if (!isFinite(seed)) seed = 7;
    // Map friendly names: cover == play (mid-race), hairpin == play variant.
    var key = name === 'cover' ? 'play' : name;
    var base = CFG.shots[key];
    if (!base) return null;
    return {
      name: name, key: key, seed: seed,
      u: base.u, lap: base.lap, speedKmh: base.speedKmh,
      ghostGap: base.ghostGap, sector: base.sector,
      // Ghost sits beside the player in the cover/hairpin shots so the duel
      // (you vs your best lap) is visible in one frame.
      ghostLateral: (key === 'play' || key === 'hairpin') ? 3.0 : 0,
      ghostAheadMetres: (key === 'play') ? 2.5 : (key === 'hairpin' ? 4 : 9),
      playerLateral: (key === 'hairpin') ? -1.4 : 0.4
    };
  }

  // Split times shown in a shot: S1/S2 filled, current sector live.
  function shotSplits(shot) {
    var best = CFG.bestSplits;
    if (shot.key === 'start') return ['--.--', '--.--', '--.--'];
    if (shot.sector === 1) return ['LIVE', '--.--', '--.--'];
    if (shot.sector === 2) return [fmtSplit(best[0] - 0.31), 'LIVE', '--.--'];
    return [fmtSplit(best[0] - 0.31), fmtSplit(best[1] + 0.18), 'LIVE'];
  }

  function fmtSplit(sec) {
    return sec.toFixed(2);
  }

  // Format seconds as M:SS.mmm for TIME / BEST.
  function fmtTime(sec) {
    if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.---';
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
  }

  // Format a gap in seconds with sign, e.g. -0.42 / +0.31.
  function fmtGap(sec) {
    return (sec <= 0 ? '' : '+') + sec.toFixed(2);
  }

  global.SUMMIT_SHOTS = {
    getShot: getShot,
    shotSplits: shotSplits,
    fmtTime: fmtTime,
    fmtGap: fmtGap
  };
})(typeof window !== 'undefined' ? window : globalThis);
