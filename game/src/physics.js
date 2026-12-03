// physics.js — Race state and the autopilot. One job: move the player,
// ghost and rivals along the track, count laps and sector splits, and
// expose the numbers the HUD and the camera need.
(function () {
  'use strict';
  var Summit = window.Summit;
  var CFG = Summit.CONFIG;

  Summit.Physics = function (track) {
    this.track = track;
    this.reset();
  };

  Summit.Physics.prototype.reset = function () {
    this.lap = 1;
    this.s = 0;                 // progress 0..1 around the loop
    this.speed = 0;             // m/s
    this.lateral = 0;           // metres off the centreline
    this.steerVis = 0;          // smoothed steering for the car pose
    this.time = 0;              // race clock (s)
    this.lapStart = 0;
    this.splits = [null, null, null];
    this.sector = 0;
    this.finished = false;
    this.totalTime = null;
    this.drift = false;
    this.offRoad = false;
    this.auto = true;           // autopilot on until the player steers
    this.ghostS = 0;            // ghost progress (0.42s ahead)
    this.rivalS = [0, 0];       // MARLOWE, VEX progress
    this.ghostLat = 1.4;        // ghost lateral offset (metres)
    this.rivalLat = [1.8, -1.6];
  };

  // Place the car exactly (used by deterministic screenshots).
  Summit.Physics.prototype.pose = function (lap, s, speedKmh, timeSec, splits) {
    this.lap = lap;
    this.s = s;
    this.speed = speedKmh / 3.6;
    this.time = timeSec;
    this.lapStart = timeSec - this.lapTimeAt(s);
    this.splits = splits.slice();
    this.sector = this.track.sectorOf(s);
    this.auto = true;
    this.syncFollowers();
  };

  // Rough lap time elapsed at progress s, from the best-lap profile.
  Summit.Physics.prototype.lapTimeAt = function (s) {
    return CFG.bestLapSeconds * s;
  };

  Summit.Physics.prototype.syncFollowers = function () {
    var L = this.track.length;
    var leadM = CFG.ghostGapSeconds * Math.max(this.speed, 20);
    this.ghostS = Summit.wrap01(this.s + leadM / L);
    var self = this;
    CFG.rivals.forEach(function (r, i) {
      var backM = r.gap * Math.max(self.speed, 20);
      self.rivalS[i] = Summit.wrap01(self.s - backM / L);
    });
  };

  Summit.Physics.prototype.step = function (dt, input) {
    if (this.finished) { this.speed = Math.max(0, this.speed - CFG.brake * dt); }
    var playerDriving = input && (input.throttle || input.brake ||
      input.steerValue() !== 0 || input.handbrake);
    if (playerDriving) this.auto = false;

    var target;
    if (this.auto) {
      target = this.track.targetSpeedAt(this.s + 0.01);
      var dv = target - this.speed;
      this.speed += Summit.clamp(dv, -CFG.brake * dt, CFG.accel * dt);
      // Racing line: drift to the outside before a hairpin, cut inside.
      var cAhead = this.track.curvatureAt(this.s + 0.02);
      var lineTarget = cAhead > 0.05 ? -1.6 : 0.4;
      this.lateral += (lineTarget - this.lateral) * Math.min(1, dt * 1.6);
      this.steerVis += ((cAhead > 0.05 ? 0.35 : 0) - this.steerVis) * Math.min(1, dt * 3);
      this.drift = cAhead > 0.09 && this.speed > 26;
    } else {
      if (input.throttle) this.speed += CFG.accel * dt;
      if (input.brake) this.speed -= CFG.brake * dt;
      if (!input.throttle && !input.brake) this.speed -= 2.5 * dt;
      var steer = input.steerValue();
      this.lateral += steer * this.speed * 0.055 * dt * 10 * 0.1;
      this.lateral = Summit.clamp(this.lateral, -CFG.roadHalfWidth + 0.9, CFG.roadHalfWidth - 0.9);
      this.steerVis += (steer * 0.5 - this.steerVis) * Math.min(1, dt * 6);
      this.drift = input.handbrake && this.speed > 18;
      if (this.drift) this.speed -= 4 * dt;
    }
    this.speed = Summit.clamp(this.speed, 0, CFG.playerTopSpeed + 4);
    this.offRoad = Math.abs(this.lateral) > CFG.roadHalfWidth - 0.4;
    if (this.offRoad) this.speed *= (1 - 0.4 * dt);

    var prevS = this.s;
    this.s += (this.speed * dt) / this.track.length;
    this.time += dt;

    // Sector splits.
    var prevSector = this.sector;
    this.sector = this.track.sectorOf(this.s);
    if (this.sector !== prevSector && this.splits[this.sector] === null) {
      this.splits[this.sector] = this.time - this.lapStart;
    }
    // Lap line.
    if (this.s >= 1) {
      this.s -= 1;
      this.lap++;
      this.lapStart = this.time;
      this.splits = [null, null, null];
      if (this.lap > CFG.laps) {
        this.lap = CFG.laps;
        this.finished = true;
        this.totalTime = this.time;
      }
    }
    this.syncFollowers();
  };

  Summit.Physics.prototype.speedKmh = function () {
    return Math.round(this.speed * 3.6);
  };

  Summit.Physics.prototype.ghostGap = function () {
    return CFG.ghostGapSeconds; // seconds ahead, shown as -0.42s
  };
})();
