// hud.js — HUD text and the minimap. One job: show lap, time, splits,
// ghost gap, running order, speed and the brake warning from physics.
(function () {
  'use strict';
  var Summit = window.Summit;
  var CFG = Summit.CONFIG;

  function el(id) { return document.getElementById(id); }

  Summit.HUD = function (track) {
    this.track = track;
    this.mm = el('minimap').getContext('2d');
    // Minimap projection: fit the track bounds into 220x150.
    var xs = track.points.map(function (p) { return p.x; });
    var zs = track.points.map(function (p) { return p.z; });
    this.minX = Math.min.apply(null, xs); this.maxX = Math.max.apply(null, xs);
    this.minZ = Math.min.apply(null, zs); this.maxZ = Math.max.apply(null, zs);
  };

  Summit.HUD.prototype.project = function (x, z) {
    var w = 220, h = 150, pad = 12;
    var px = pad + (x - this.minX) / (this.maxX - this.minX) * (w - pad * 2);
    var py = pad + (z - this.minZ) / (this.maxZ - this.minZ) * (h - pad * 2);
    return [px, py];
  };

  Summit.HUD.prototype.update = function (phys) {
    el('lap').textContent = phys.lap;
    el('sector').textContent = phys.sector + 1;
    el('sectorName').textContent = CFG.sectors[phys.sector].name;
    el('split1').textContent = phys.splits[0] == null ? (phys.sector === 0 ? 'LIVE' : '--.--') : phys.splits[0].toFixed(2);
    el('split2').textContent = phys.splits[1] == null ? (phys.sector === 1 ? 'LIVE' : '--.--') : phys.splits[1].toFixed(2);
    el('split3').textContent = phys.splits[2] == null ? (phys.sector === 2 ? 'LIVE' : '--.--') : phys.splits[2].toFixed(2);
    el('time').textContent = Summit.formatRaceTime(phys.time);
    el('best').textContent = Summit.formatLapTime(CFG.bestLapSeconds);
    el('ghostgap').textContent = '\u2212' + CFG.ghostGapSeconds.toFixed(2) + 's';
    el('vsghost').textContent = phys.finished ? 'P1 \u00b7 WON' : 'P1 \u00b7 +' + CFG.ghostGapSeconds.toFixed(2) + 's';
    el('gapGhost').textContent = '+' + CFG.ghostGapSeconds.toFixed(2) + 's';
    el('gapMarlowe').textContent = '+' + CFG.rivals[0].gap.toFixed(2) + 's';
    el('gapVex').textContent = '+' + CFG.rivals[1].gap.toFixed(2) + 's';
    el('speedNum').textContent = phys.speedKmh();

    var hp = this.track.nextHairpin(phys.s);
    el('brakeText').textContent = hp.name + ' IN ' + Math.round(hp.distM) + 'm';
    el('brake').style.display = hp.distM < 260 ? 'block' : 'none';
    el('finalbanner').style.display =
      (phys.lap === CFG.laps && phys.s > 0.8 && !phys.finished) ? 'block' : 'none';
    el('results').style.display = phys.finished ? 'block' : 'none';
    if (phys.finished && phys.totalTime != null) {
      el('resTotal').textContent = Summit.formatLapTime(phys.totalTime);
    }
    this.drawMinimap(phys);
  };

  Summit.HUD.prototype.drawMinimap = function (phys) {
    var ctx = this.mm;
    ctx.clearRect(0, 0, 220, 150);
    ctx.lineWidth = 5; ctx.strokeStyle = '#ffb02e'; ctx.lineJoin = 'round';
    ctx.beginPath();
    var self = this;
    this.track.points.forEach(function (p, i) {
      var q = self.project(p.x, p.z);
      if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
    });
    ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#3a3f55';
    ctx.beginPath();
    this.track.points.forEach(function (p, i) {
      var q = self.project(p.x, p.z);
      if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
    });
    ctx.closePath(); ctx.stroke();
    // Start/finish tick.
    var f = this.project(this.track.points[0].x, this.track.points[0].z);
    ctx.fillStyle = '#fff';
    ctx.fillRect(f[0] - 4, f[1] - 4, 8, 8);
    // Player dot (red), ghost dot (teal), rivals (amber/blue).
    function dot(s, color, r) {
      var p = self.track.pointAt(s);
      var q = self.project(p.x, p.z);
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.2832); ctx.fill();
    }
    dot(phys.rivalS[1], '#2e6fe8', 3);
    dot(phys.rivalS[0], '#e8862e', 3);
    dot(phys.ghostS, '#2fa8a0', 4);
    dot(phys.s, '#ff2a2a', 5);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    var pq = this.project(this.track.pointAt(phys.s).x, this.track.pointAt(phys.s).z);
    ctx.beginPath(); ctx.arc(pq[0], pq[1], 6.5, 0, 6.2832); ctx.stroke();
  };

  Summit.HUD.prototype.showCountdown = function (txt) {
    var c = el('countdown');
    c.style.display = 'block';
    c.textContent = txt;
  };
  Summit.HUD.prototype.hideCountdown = function () {
    el('countdown').style.display = 'none';
  };
  Summit.HUD.prototype.showTitleCard = function () {
    el('titlecard').style.display = 'block';
  };
  Summit.HUD.prototype.hideTitleCard = function () {
    el('titlecard').style.display = 'none';
  };
})();
