// audio.js — Summit Pass synthetic audio (WebAudio only, no sound files).
// One job: engine hum + wind + brake squeal, all synthesized. Silent until
// the player first interacts (browser autoplay policy).
(function (global) {
  'use strict';

  function makeAudio() {
    var ctx = null;
    var engineOsc = null;
    var engineGain = null;
    var windSrc = null;
    var windGain = null;
    var enabled = true;

    function ensure() {
      if (ctx) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        engineOsc = ctx.createOscillator();
        engineOsc.type = 'sawtooth';
        engineOsc.frequency.value = 60;
        engineGain = ctx.createGain();
        engineGain.gain.value = 0.0;
        var filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 900;
        engineOsc.connect(filt);
        filt.connect(engineGain);
        engineGain.connect(ctx.destination);
        engineOsc.start();
        // Wind: looped noise buffer through a bandpass.
        var len = ctx.sampleRate * 2;
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        windSrc = ctx.createBufferSource();
        windSrc.buffer = buf;
        windSrc.loop = true;
        var bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 600;
        windGain = ctx.createGain();
        windGain.gain.value = 0.0;
        windSrc.connect(bp);
        bp.connect(windGain);
        windGain.connect(ctx.destination);
        windSrc.start();
      } catch (e) { ctx = null; }
    }

    function update(speedKmh, braking, throttle) {
      if (!ctx || !enabled) return;
      if (ctx.state === 'suspended') ctx.resume();
      var norm = Math.max(0, Math.min(1, speedKmh / 224));
      engineOsc.frequency.value = 55 + norm * 210 + (throttle ? 12 : 0);
      engineGain.gain.value = 0.05 + norm * 0.05 + (braking ? 0.02 : 0);
      windGain.gain.value = norm * norm * 0.06;
    }

    function toggle() {
      enabled = !enabled;
      if (!enabled && ctx) { engineGain.gain.value = 0; windGain.gain.value = 0; }
      return enabled;
    }

    return { ensure: ensure, update: update, toggle: toggle };
  }

  global.SUMMIT_AUDIO = { makeAudio: makeAudio };
})(typeof window !== 'undefined' ? window : globalThis);
