// main.js — Boot and the game loop. One job: wire track, cars, physics,
// renderer and HUD together; run countdown -> race -> results; freeze a
// deterministic frame for ?shot= captures.
(function () {
  'use strict';
  var Summit = window.Summit;
  var CFG = Summit.CONFIG;

  var render = new Summit.Render(document.getElementById('scene'), null);
  var track = new Summit.Track(render.scene);
  render.track = track;
  var phys = new Summit.Physics(track);
  var hud = new Summit.HUD(track);
  var input = new Summit.Input();
  var audio = new Summit.Audio();
  var shots = new Summit.Shots();

  var cars = {
    player: new Summit.Car(render.scene, CFG.player.color, false),
    ghost: new Summit.Car(render.scene, CFG.ghost.color, true),
    rivals: [
      new Summit.Car(render.scene, CFG.rivals[0].color, false),
      new Summit.Car(render.scene, CFG.rivals[1].color, false)
    ]
  };

  var state = 'title';       // title | countdown | race | done
  var countdownT = 0, countdownShown = '';
  var shotMode = shots.shot !== '';
  var framesRendered = 0;
  var last = performance.now();

  window.addEventListener('keydown', function () {
    audio.ensure();
    if (state === 'title') startCountdown();
  });
  window.addEventListener('mousedown', function () {
    audio.ensure();
    if (state === 'title') startCountdown();
  });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'KeyR') {
      phys.reset();
      state = 'title';
      hud.hideCountdown();
      hud.showTitleCard();
    }
  });

  function startCountdown() {
    hud.hideTitleCard();
    state = 'countdown';
    countdownT = 0;
    countdownShown = '';
    phys.reset();
  }

  function stepCountdown(dt) {
    countdownT += dt;
    var label = countdownT < 1 ? '3' : countdownT < 2 ? '2' : countdownT < 3 ? '1' : 'GO!';
    if (label !== countdownShown) {
      countdownShown = label;
      if (label === 'GO!') {
        hud.showCountdown('GO!');
        state = 'race';
        setTimeout(function () { hud.hideCountdown(); }, 700);
      } else {
        hud.showCountdown(label);
      }
    }
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'countdown') stepCountdown(dt);
    if (state === 'race' || state === 'done') {
      phys.step(dt, input);
      if (phys.finished && state === 'race') state = 'done';
      audio.update(phys.speed, phys.drift);
    }
    render.frame(phys, cars, dt);
    hud.update(phys);
    framesRendered++;
    if (shotMode && framesRendered >= 4) {
      window.__shotReady = true;
    }
    requestAnimationFrame(frame);
  }

  if (shotMode) {
    // Deterministic pose: no countdown, no player input, physics frozen
    // after posing — the frame the shooter captures is the posed frame.
    state = 'race';
    shots.apply(phys, hud);
    hud.hideCountdown();
    if (shots.shot === 'end') state = 'done';
    // Render a few warm-up frames so the camera settles, then flag ready.
    // (The loop keeps running, but physics does not advance in shot mode.)
    var realStep = phys.step;
    phys.step = function () { /* frozen for the shot */ };
    requestAnimationFrame(frame);
  } else {
    hud.showTitleCard();
    hud.update(phys);
    requestAnimationFrame(frame);
  }
})();
