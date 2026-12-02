// Summit Pass — audio: a tiny synthesised engine, no audio files.
// Two oscillators (saw + sub-square) whose pitch follows speed, plus a soft
// filtered noise for wind. Created lazily on the first user gesture so the
// page never tries to play sound before the player interacts.

export function createAudio() {
  let ctx = null;
  let osc = null;
  let sub = null;
  let gain = null;
  let wind = null;
  let windGain = null;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 70;
    const oscFilter = ctx.createBiquadFilter();
    oscFilter.type = 'lowpass';
    oscFilter.frequency.value = 900;
    osc.connect(oscFilter);
    oscFilter.connect(gain);
    osc.start();
    sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 35;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.5;
    sub.connect(subGain);
    subGain.connect(gain);
    sub.start();
    // Wind: looped noise buffer through a bandpass.
    const len = ctx.sampleRate * 1;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 500;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    wind.start();
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    // speed 0..1, running true while the race clock runs.
    update(speed01, running) {
      if (!ctx) return;
      const target = running ? 0.05 + speed01 * 0.07 : 0;
      gain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      osc.frequency.setTargetAtTime(70 + speed01 * 260, ctx.currentTime, 0.08);
      sub.frequency.setTargetAtTime(35 + speed01 * 130, ctx.currentTime, 0.08);
      windGain.gain.setTargetAtTime(running ? speed01 * speed01 * 0.12 : 0, ctx.currentTime, 0.2);
    },
  };
}
