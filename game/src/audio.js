// audio.js — Synthesised engine hum. One job: a WebAudio oscillator whose
// pitch follows speed. No audio files, no network. Silent until the
// player presses a key (browser autoplay rule).
(function () {
  'use strict';
  var Summit = window.Summit;

  Summit.Audio = function () {
    this.ctx = null; this.osc = null; this.gain = null;
  };

  Summit.Audio.prototype.ensure = function () {
    if (this.ctx) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.osc = this.ctx.createOscillator();
      this.osc.type = 'sawtooth';
      this.osc.frequency.value = 60;
      var filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 900;
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0.04;
      this.osc.connect(filter); filter.connect(this.gain); this.gain.connect(this.ctx.destination);
      this.osc.start();
    } catch (e) { this.ctx = null; }
  };

  Summit.Audio.prototype.update = function (speed, drift) {
    if (!this.ctx || !this.osc) return;
    var target = 55 + speed * 2.6 + (drift ? 25 : 0);
    this.osc.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  };
})();
