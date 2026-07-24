// ============================================================================
//  js/audio.js
//  Procedural cinematic ambient drone via WebAudio. No external audio file:
//  a stack of detuned low oscillators through a slow low-pass, plus a soft
//  noise "shimmer" and gentle amplitude LFO. Starts on user gesture only.
// ============================================================================
export class Ambient {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.master = null;
  }

  _build() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    this.ctx = new Ctx();
    const ctx = this.ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;
    lp.Q.value = 0.7;
    lp.connect(master);

    const freqs = [55, 82.5, 110, 164.81];
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.14 / (i + 1);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.03 + i * 0.013;
      const lg = ctx.createGain();
      lg.gain.value = 1.6;
      lfo.connect(lg);
      lg.connect(o.detune);
      o.connect(g);
      g.connect(lp);
      o.start();
      lfo.start();
    });

    const bufSize = 2 * ctx.sampleRate;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 1200;
    nf.Q.value = 0.5;
    const ng = ctx.createGain();
    ng.gain.value = 0.025;
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(lp);
    noise.start();

    const alfo = ctx.createOscillator();
    alfo.frequency.value = 0.05;
    const alg = ctx.createGain();
    alg.gain.value = 0.045;
    alfo.connect(alg);
    alg.connect(master.gain);
    alfo.start();

    this.master = master;
    return true;
  }

  toggle() {
    if (!this.ctx && !this._build()) return this.on;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.on = !this.on;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.on ? 0.18 : 0.0, t, 0.8);
    return this.on;
  }
}
