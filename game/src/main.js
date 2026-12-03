// main.js — Summit Pass game loop: physics, HUD, minimap, countdown, results.
// One job: glue config + track + car + input + render + shots + audio into a
// playable time trial. Screenshot mode freezes a deterministic state.
(function (global) {
  'use strict';

  var CFG = global.SUMMIT_CONFIG;
  var THREE = global.THREE;

  function $(id) { return document.getElementById(id); }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function fmtClock(sec) {
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    return m + ':' + pad2(Math.floor(s)) + '.' + pad2(Math.floor((s % 1) * 100));
  }

  function start() {
    var canvas = $('game-canvas');
    var R = global.SUMMIT_RENDER.makeRenderer(THREE, canvas);
    var renderer = R.renderer, scene = R.scene, camera = R.camera;
    var track = global.SUMMIT_TRACK.buildTrack(THREE, scene, 7);

    var playerMesh = global.SUMMIT_CAR.buildCarMesh(THREE, { color: 0xd21f2b, name: 'summit-gt' });
    var ghostMesh = global.SUMMIT_CAR.buildCarMesh(THREE, { color: 0x37e0e6, ghost: true, name: 'ghost' });
    scene.add(playerMesh);
    scene.add(ghostMesh);

    var input = global.SUMMIT_INPUT.makeInput();
    input.bindCanvas(canvas);
    var audio = global.SUMMIT_AUDIO.makeAudio();

    var shot = global.SUMMIT_SHOTS.getShot();
    var topMs = CFG.topSpeedKmh / 3.6;

    // --- State -------------------------------------------------------------
    var state = {
      player: global.SUMMIT_CAR.makeCarState(0.0, 0, 0),
      ghost: global.SUMMIT_CAR.makeCarState(0.0, 0, 0),
      time: 0,
      lapStart: 0,
      lapTimes: [],
      splits: [null, null, null],
      sector: 1,
      sectorStart: 0,
      ghostGapSec: 0,
      countdown: 3.2,       // 3-2-1-GO at race start (live only)
      running: false,
      finished: false,
      finalTime: null,
      autopilot: false,
      brakeCue: false,
      nextHairpin: null,
      speedKmh: 0
    };

    var smooth = { look: new THREE.Vector3(0, 2, 20) };
    var clock = { last: performance.now() };

    // --- Minimap -----------------------------------------------------------
    var mapCanvas = $('minimap');
    var mapCtx = mapCanvas.getContext('2d');
    function drawMinimap() {
      var w = mapCanvas.width, h = mapCanvas.height;
      mapCtx.clearRect(0, 0, w, h);
      mapCtx.fillStyle = 'rgba(10,12,20,0.55)';
      mapCtx.fillRect(0, 0, w, h);
      // Track polyline (plan view, normalised to the canvas).
      var pts = track.table.samples;
      var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      pts.forEach(function (s) {
        minX = Math.min(minX, s.point.x); maxX = Math.max(maxX, s.point.x);
        minZ = Math.min(minZ, s.point.z); maxZ = Math.max(maxZ, s.point.z);
      });
      function px(p) {
        return [
          10 + (p.x - minX) / (maxX - minX) * (w - 20),
          10 + (p.z - minZ) / (maxZ - minZ) * (h - 20)
        ];
      }
      mapCtx.strokeStyle = '#f5f0e1';
      mapCtx.lineWidth = 5;
      mapCtx.beginPath();
      pts.forEach(function (s, i) {
        var xy = px(s.point);
        if (i === 0) mapCtx.moveTo(xy[0], xy[1]); else mapCtx.lineTo(xy[0], xy[1]);
      });
      mapCtx.closePath();
      mapCtx.stroke();
      mapCtx.strokeStyle = '#ffb02e';
      mapCtx.lineWidth = 2;
      mapCtx.stroke();
      // Sector ticks.
      mapCtx.fillStyle = '#ffb02e';
      [1 / 3, 2 / 3].forEach(function (u) {
        var at = global.SUMMIT_TRACK.pointAt(track.table, u);
        var xy = px(at.point);
        mapCtx.fillRect(xy[0] - 2, xy[1] - 2, 4, 4);
      });
      // Ghost dot (cyan) then player dot (red, on top).
      function dot(u, lat, color, r) {
        var at = global.SUMMIT_TRACK.pointAt(track.table, u);
        var xy = px(at.point);
        mapCtx.fillStyle = color;
        mapCtx.beginPath();
        mapCtx.arc(xy[0], xy[1], r, 0, Math.PI * 2);
        mapCtx.fill();
      }
      dot(state.ghost.u, 0, '#37e0e6', 4);
      dot(state.player.u, 0, '#ff2a2a', 5);
      mapCtx.strokeStyle = '#ffffff';
      mapCtx.lineWidth = 1;
      var pxy = px(global.SUMMIT_TRACK.pointAt(track.table, state.player.u).point);
      mapCtx.beginPath();
      mapCtx.arc(pxy[0], pxy[1], 7, 0, Math.PI * 2);
      mapCtx.stroke();
    }

    // --- HUD ----------------------------------------------------------------
    function setText(id, text) {
      var el = $(id);
      if (el && el.textContent !== text) el.textContent = text;
    }

    function updateHUD() {
      var lap = state.player.lap;
      setText('hud-lap', 'LAP ' + Math.min(lap, CFG.lapsTotal) + '/' + CFG.lapsTotal);
      setText('hud-sector', 'SEKTOR ' + state.sector + '/' + CFG.sectorsTotal);
      setText('hud-speed', String(Math.round(state.speedKmh)));
      setText('hud-time', fmtClock(state.time));
      setText('hud-best', global.SUMMIT_SHOTS.fmtTime(CFG.bestLapTotal));
      setText('hud-gap', global.SUMMIT_SHOTS.fmtGap(state.ghostGapSec));
      setText('hud-gap-label', state.ghostGapSec <= 0 ? 'GHOST GAP — AHEAD' : 'GHOST GAP — BEHIND');
      var gapEl = $('hud-gap');
      if (gapEl) gapEl.style.color = state.ghostGapSec <= 0 ? '#7dff8a' : '#ff5a5a';
      setText('hud-pos', state.ghostGapSec <= 0 ? 'P1 · +' + Math.abs(state.ghostGapSec).toFixed(2) + 's' : 'P2 · -' + Math.abs(state.ghostGapSec).toFixed(2) + 's');
      var sl = $('speedlines');
      if (sl) sl.style.display = state.speedKmh > 140 ? 'block' : 'none';
      var splits = state.splits;
      setText('hud-s1', splits[0] === null ? (state.sector === 1 ? 'LIVE' : '--.--') : splits[0].toFixed(2));
      setText('hud-s2', splits[1] === null ? (state.sector === 2 ? 'LIVE' : '--.--') : splits[1].toFixed(2));
      setText('hud-s3', splits[2] === null ? (state.sector === 3 ? 'LIVE' : '--.--') : splits[2].toFixed(2));
      var nh = state.nextHairpin;
      var cue = $('hud-brake');
      if (cue) {
        var show = state.brakeCue && nh;
        cue.style.display = show ? 'block' : 'none';
        if (show) setText('hud-brake-text', '⚠ BRAKE EARLY — ' + nh.name + ' IN ' + Math.round(nh.metres) + 'm');
      }
      var finalBanner = $('hud-final');
      if (finalBanner) finalBanner.style.display = (state.player.lap === CFG.lapsTotal && !state.finished) ? 'block' : 'none';
      var speedo = $('hud-speed');
      if (speedo) speedo.style.color = state.speedKmh > 150 ? '#ffb02e' : '#ffffff';
      drawMinimap();
    }

    function showResults() {
      var overlay = $('results');
      if (!overlay) return;
      overlay.style.display = 'block';
      setText('res-time', fmtClock(state.finalTime));
      setText('res-best', global.SUMMIT_SHOTS.fmtTime(CFG.bestLapTotal));
      setText('res-gap', global.SUMMIT_SHOTS.fmtGap(state.finalTime - CFG.bestLapTotal));
      setText('res-s1', state.splits[0] !== null ? state.splits[0].toFixed(2) : '--.--');
      setText('res-s2', state.splits[1] !== null ? state.splits[1].toFixed(2) : '--.--');
      setText('res-s3', state.splits[2] !== null ? state.splits[2].toFixed(2) : '--.--');
      setText('res-lap1', state.lapTimes[0] !== undefined ? fmtClock(state.lapTimes[0]) : '--:--.--');
      setText('res-lap2', state.lapTimes[1] !== undefined ? fmtClock(state.lapTimes[1]) : '--:--.--');
      setText('res-lap3', state.lapTimes[2] !== undefined ? fmtClock(state.lapTimes[2]) : '--:--.--');
    }

    // --- Physics step --------------------------------------------------------
    function step(dt) {
      var inp = input.poll();
      var p = state.player;

      // Countdown gates the start in live play.
      if (state.countdown > 0) {
        state.countdown -= dt;
        if (state.countdown <= 0) { state.running = true; setText('hud-count', 'GO!'); }
        else setText('hud-count', String(Math.ceil(state.countdown)));
      } else if (state.running) {
        var countEl = $('hud-count');
        if (countEl && countEl.textContent !== '') setText('hud-count', '');
      }

      var throttle = state.running && (inp.up || state.autopilot);
      var braking = state.running && inp.down;
      var target = global.SUMMIT_CAR.targetSpeedMs(track, p.u, topMs);

      if (state.running && !state.finished) {
        if (throttle) p.speedMs += CFG.accelMs2 * dt;
        if (braking) p.speedMs -= CFG.brakeMs2 * dt;
        // Autopilot brakes itself into hairpins (shots + attract mode).
        if (state.autopilot && p.speedMs > target) p.speedMs -= CFG.brakeMs2 * 0.9 * dt;
        p.speedMs -= p.speedMs * CFG.dragPerSec * dt;
        if (Math.abs(p.lateral) > CFG.roadHalfWidth) p.speedMs -= p.speedMs * 0.4 * dt;
        p.speedMs = Math.max(0, Math.min(topMs, p.speedMs));
        // Steering: lateral velocity grows with speed; hairpins push outward.
        var steerRate = 6.5 * (0.35 + 0.65 * (p.speedMs / topMs));
        p.lateral += inp.steer * steerRate * dt * (p.speedMs / topMs + 0.15);
        var ahead = global.SUMMIT_TRACK.pointAt(track.table, p.u + 0.004);
        p.lateral -= ahead.turn * 260 * dt * (p.speedMs / topMs);
        p.lateral = Math.max(-6.5, Math.min(6.5, p.lateral));
        // Advance along the loop.
        var prevU = p.u;
        p.u += (p.speedMs * dt) / track.length;
        if (p.u >= 1) {
          p.u -= 1;
          state.lapTimes.push(state.time - state.lapStart);
          state.lapStart = state.time;
          p.lap += 1;
          if (p.lap > CFG.lapsTotal) {
            state.finished = true;
            state.finalTime = state.time;
            p.speedMs = 0;
            showResults();
          }
        }
        // Sectors: split recorded when crossing 1/3 and 2/3 of the lap.
        var lapU = p.u;
        var newSector = lapU < 1 / 3 ? 1 : (lapU < 2 / 3 ? 2 : 3);
        if (newSector !== state.sector) {
          if (newSector > state.sector) state.splits[state.sector - 1] = state.time - state.sectorStart;
          state.sector = newSector;
          state.sectorStart = state.time;
        }
        state.time += dt;
      }

      // Ghost: best-lap pace, same road, deterministic from lap time.
      var g = state.ghost;
      var ghostTarget = global.SUMMIT_CAR.targetSpeedMs(track, g.u, topMs) * CFG.ghostPace;
      g.speedMs += (ghostTarget - g.speedMs) * Math.min(1, dt * 1.5);
      if (state.running && !state.finished) {
        g.u += (g.speedMs * dt) / track.length;
        if (g.u >= 1) g.u -= 1;
      }
      // Gap in seconds: distance along track / current speed.
      var du = g.u - p.u;
      if (du > 0.5) du -= 1;
      if (du < -0.5) du += 1;
      var distMetres = du * track.length;
      state.ghostGapSec = p.speedMs > 1 ? -(distMetres / Math.max(8, p.speedMs)) : 0;
      // Note: negative gap = player ahead of the ghost.

      // Brake cue: next hairpin close and still too fast for it.
      var nh = global.SUMMIT_CAR.nextHairpin(track, p.u);
      state.nextHairpin = nh;
      state.brakeCue = !!nh && nh.metres < CFG.brakeWarnMetres && p.speedMs > 30;

      state.speedKmh = p.speedMs * 3.6;

      // Place meshes + spin wheels.
      global.SUMMIT_CAR.placeCarOnTrack(track, playerMesh, p, -inp.steer * 0.12);
      global.SUMMIT_CAR.placeCarOnTrack(track, ghostMesh, g, 0);
      var spin = (p.speedMs * dt) / 0.38;
      playerMesh.userData.wheels.forEach(function (w) { w.rotation.x += spin; });
      ghostMesh.userData.wheels.forEach(function (w) { w.rotation.x += spin * 0.98; });

      audio.update(state.speedKmh, braking, throttle);
    }

    // --- Shot mode: frozen deterministic frame -------------------------------
    function applyShot() {
      var s = shot;
      state.player = global.SUMMIT_CAR.makeCarState(s.u, s.playerLateral, s.speedKmh / 3.6);
      state.player.lap = s.lap;
      state.player.sector = s.sector;
      state.ghost = global.SUMMIT_CAR.makeCarState(
        (s.u + s.ghostAheadMetres / track.length + 1) % 1,
        s.ghostLateral, s.speedKmh / 3.6 * CFG.ghostPace);
      state.ghost.lap = s.lap;
      state.sector = s.sector;
      state.time = s.lap === 1 ? 4.0 : (s.lap === 2 ? 34.42 + (s.u - 0.33) * 60 : 78.9 + (s.u - 0.66) * 40);
      if (s.key === 'finish') state.time = 112.04;
      if (s.key === 'end') state.time = CFG.bestLapTotal - 1.24;
      state.ghostGapSec = s.ghostGap;
      state.speedKmh = s.speedKmh;
      state.countdown = 0;
      state.running = false;
      state.splits = [null, null, null];
      if (s.sector >= 2) state.splits[0] = CFG.bestSplits[0] - 0.31;
      if (s.sector >= 3) state.splits[1] = CFG.bestSplits[1] + 0.18;
      state.nextHairpin = global.SUMMIT_CAR.nextHairpin(track, s.u);
      state.brakeCue = (s.key === 'hairpin' || s.key === 'play');
      state.player.speedMs = s.speedKmh / 3.6;
      if (s.key === 'end') {
        state.finished = true;
        state.finalTime = state.time;
        state.splits = [CFG.bestSplits[0] - 0.31, CFG.bestSplits[1] + 0.18, 35.77];
        state.lapTimes = [38.11, 41.23, 35.77];
        showResults();
      }
      // One placement + one camera snap, then a single render.
      global.SUMMIT_CAR.placeCarOnTrack(track, playerMesh, state.player, 0);
      global.SUMMIT_CAR.placeCarOnTrack(track, ghostMesh, state.ghost, 0);
      var at = global.SUMMIT_TRACK.pointAt(track.table, s.u);
      var back = at.tangent.clone().multiplyScalar(-1);
      var side = new THREE.Vector3(-at.tangent.z, 0, at.tangent.x).normalize();
      camera.position.copy(at.point).addScaledVector(side, state.player.lateral * 0.85).addScaledVector(back, 9.8).add(new THREE.Vector3(0, 4.0, 0));
      smooth.look.copy(at.point).addScaledVector(at.tangent, 16).add(new THREE.Vector3(0, 1.2, 0));
      camera.lookAt(smooth.look);
      camera.fov = 70 + Math.min(14, s.speedKmh / 16);
      camera.updateProjectionMatrix();
      updateHUD();
      renderer.render(scene, camera);
      window.__shotReady = true;
      document.title = 'SUMMIT PASS — shot ' + s.name + ' ready';
    }

    // --- Live loop ------------------------------------------------------------
    function frame(now) {
      var dt = Math.min(0.05, (now - clock.last) / 1000);
      clock.last = now;
      if (input.state.restart && state.running) {
        state.player = global.SUMMIT_CAR.makeCarState(0, 0, 0);
        state.ghost = global.SUMMIT_CAR.makeCarState(0, 0, 0);
        state.time = 0; state.lapStart = 0; state.lapTimes = [];
        state.splits = [null, null, null]; state.sector = 1; state.sectorStart = 0;
        state.countdown = 3.2; state.running = false; state.finished = false;
        $('results').style.display = 'none';
      }
      if (input.state.anyKey) audio.ensure();
      step(dt);
      global.SUMMIT_RENDER.updateChaseCamera(THREE, camera, track, playerMesh, state.player, state.speedKmh, dt, smooth);
      updateHUD();
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }

    // --- Boot ------------------------------------------------------------------
    if (shot) {
      applyShot();
      // Keep rendering the frozen frame so headless capture always sees it.
      setInterval(function () { renderer.render(scene, camera); }, 250);
    } else {
      // Attract mode: autopilot drives until the player touches a key.
      state.autopilot = true;
      state.countdown = 0;
      state.running = true;
      var stopAuto = function () { state.autopilot = false; };
      window.addEventListener('keydown', stopAuto, { once: true });
      window.addEventListener('pointerdown', stopAuto, { once: true });
      requestAnimationFrame(frame);
    }
    window.__summit = { state: state, track: track };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
