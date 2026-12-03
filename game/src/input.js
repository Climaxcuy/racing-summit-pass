// input.js — Summit Pass input: keyboard (arrows/WASD) + mouse/touch.
// One job: collect input state. No physics, no rendering.
(function (global) {
  'use strict';

  function makeInput() {
    var state = {
      up: false, down: false, left: false, right: false,
      handbrake: false, restart: false,
      steer: 0,           // -1..1 smoothed steering from keys or pointer
      pointerSteer: null, // pointer x offset while dragging, or null
      anyKey: false
    };

    var keyMap = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      Space: 'handbrake',
      KeyR: 'restart'
    };

    function onKey(e, isDown) {
      var name = keyMap[e.code];
      if (!name) return;
      e.preventDefault();
      state[name] = isDown;
      if (isDown) state.anyKey = true;
    }

    window.addEventListener('keydown', function (e) { onKey(e, true); });
    window.addEventListener('keyup', function (e) { onKey(e, false); });

    // Mouse / touch: drag left-right to steer, hold upper half to accelerate.
    var canvas = null;
    function bindCanvas(el) {
      canvas = el;
      var dragging = false;
      function steerFromEvent(e) {
        var rect = canvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) / rect.width;
        state.pointerSteer = (x - 0.5) * 2;
        state.up = e.clientY < rect.top + rect.height * 0.55;
      }
      canvas.addEventListener('pointerdown', function (e) { dragging = true; steerFromEvent(e); });
      window.addEventListener('pointermove', function (e) { if (dragging) steerFromEvent(e); });
      window.addEventListener('pointerup', function () {
        dragging = false;
        state.pointerSteer = null;
        state.up = false;
      });
    }

    function poll() {
      var target = 0;
      if (state.left) target -= 1;
      if (state.right) target += 1;
      if (state.pointerSteer !== null) target = Math.max(-1, Math.min(1, state.pointerSteer));
      // Smooth steering toward target so the car does not snap.
      state.steer += (target - state.steer) * 0.25;
      return state;
    }

    return { state: state, poll: poll, bindCanvas: bindCanvas };
  }

  global.SUMMIT_INPUT = { makeInput: makeInput };
})(typeof window !== 'undefined' ? window : globalThis);
