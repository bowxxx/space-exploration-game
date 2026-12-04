// Procedural WebAudio: no sound files. A low survey-pad drone, thruster wash,
// scan pings that climb as a world resolves, and a small discovery chord.

export class SurveyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startPad();
    this.startThrust();
  }

  startPad() {
    const ctx = this.ctx;
    const gain = ctx.createGain(); gain.gain.value = 0.035; gain.connect(this.master);
    for (const [freq, detune] of [[110, 0], [164.8, 4], [220, -5]]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq; osc.detune.value = detune;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + freq / 4000;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain); lfoGain.connect(gain.gain);
      osc.connect(gain); osc.start(); lfo.start();
    }
  }

  startThrust() {
    const ctx = this.ctx;
    const len = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { // soft brown noise
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    this.thrustGain = ctx.createGain(); this.thrustGain.gain.value = 0;
    src.connect(filter); filter.connect(this.thrustGain); this.thrustGain.connect(this.master);
    src.start();
  }

  setThrust(level) {
    if (!this.thrustGain) return;
    const t = this.ctx.currentTime;
    this.thrustGain.gain.setTargetAtTime(this.muted ? 0 : level * 0.16, t, 0.08);
  }

  tone(freq, dur = 0.18, type = 'sine', vol = 0.16, delay = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  click() { this.tone(740, 0.07, 'triangle', 0.1); }
  scanPing(progress) { this.tone(520 + progress * 660, 0.22, 'sine', 0.12); }
  discovery() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.14, i * 0.09)); }
  surveyDone() { [392, 587.33, 880].forEach((f, i) => this.tone(f, 0.42, 'sine', 0.13, i * 0.08)); }
  upgrade() { [440, 554.37, 659.25, 880].forEach((f, i) => this.tone(f, 0.34, 'square', 0.05, i * 0.07)); }
  alarm() { this.tone(196, 0.3, 'sawtooth', 0.07, 0, 147); }
  thud() { this.tone(72, 0.28, 'sine', 0.3, 0, 40); }
  beacon() { this.tone(880, 0.6, 'sine', 0.1); this.tone(1320, 0.6, 'sine', 0.06, 0.12); }
  win() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.15, i * 0.14)); }
  lose() { [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.14, i * 0.18)); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
