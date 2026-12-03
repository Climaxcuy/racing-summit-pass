// shots.js — Deterministic screenshot poses. One job: read ?shot= and
// ?seed=, place the race at an exact lap / progress / speed, and tell the
// shooter when the frame is ready. No real-time randomness in a shot.
(function () {
  'use strict';
  var Summit = window.Summit;
  var CFG = Summit.CONFIG;

  Summit.Shots = function () {
    var q = new URLSearchParams(window.location.search);
    this.shot = q.get('shot') || '';
    this.seed = parseInt(q.get('seed') || '7', 10) || 7;
  };

  // Poses: [lap, progress, speedKmh, raceTimeSec, splits]
  // splits are [S1, S2, S3]; null = not yet set.
  Summit.Shots.prototype.poseFor = function (name) {
    switch (name) {
      case 'cover':   // mid-race LAP 2/3, summit straight, gantry in sight
        return { lap: 2, s: 0.86, kmh: 171, time: 42.82, splits: [38.11, 37.62, null],
          ghostAheadM: 7, ghostLat: 2.6, rivalAheadM: [12, -30], rivalLat: [-2.2, 1.6] };
      case 'play':    // LAP 2/3 hairpin sequence, drifting, dust up
        return { lap: 2, s: 0.47, kmh: 142, time: 61.40, splits: [38.11, null, null] };
      case 'play2':   // second play angle: hairpin 2, ghost alongside
        return { lap: 2, s: 0.31, kmh: 158, time: 28.15, splits: [null, null, null],
          ghostAheadM: 4, ghostLat: -2.4, rivalAheadM: [18, -25], rivalLat: [2.2, -1.8] };
      case 'finish':  // FINAL LAP, crossing the summit gantry
        return { lap: 3, s: 0.985, kmh: 188, time: 112.90, splits: [37.40, 36.94, null] };
      case 'end':     // results screen after beating the ghost
        return { lap: 3, s: 0.995, kmh: 0, time: 114.21, splits: [37.40, 36.94, 39.87], finished: true };
      case 'start':   // title card + grid, countdown about to start
        return { lap: 1, s: 0.0, kmh: 0, time: 0, splits: [null, null, null], title: true };
      default:
        return null;
    }
  };

  Summit.Shots.prototype.apply = function (phys, hud) {
    var pose = this.poseFor(this.shot);
    if (!pose) return false;
    phys.pose(pose.lap, pose.s, pose.kmh, pose.time, pose.splits);
    // Shot framing overrides: put the ghost / rivals where the camera
    // can actually see them (beside or just ahead), not 20m up the road.
    if (pose.ghostAheadM != null) {
      phys.ghostS = Summit.wrap01(pose.s + pose.ghostAheadM / phys.track.length);
      phys.ghostLat = pose.ghostLat;
    }
    if (pose.rivalAheadM) {
      for (var i = 0; i < 2; i++) {
        phys.rivalS[i] = Summit.wrap01(pose.s + pose.rivalAheadM[i] / phys.track.length);
        phys.rivalLat[i] = pose.rivalLat[i];
      }
    }
    if (pose.finished) {
      phys.finished = true;
      phys.totalTime = pose.time;
      phys.speed = 0;
    }
    if (pose.title) hud.showTitleCard();
    hud.update(phys);
    return true;
  };
})();
