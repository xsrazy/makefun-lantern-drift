// Lantern Drift - all sound is synthesized with WebAudio: engine hum, countdown
// beeps, pickup chime, boost whoosh, spin slide and the finish fanfare. M mutes.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = "sawtooth";
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 900;
      this.engineOsc.connect(lp).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    } catch { this.ctx = null; }
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
  engine(speedPct, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + speedPct * 165, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedPct * 0.05 : 0, t, 0.1);
  }
  tone(freq, dur, type = "sine", vol = 0.22, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  noise(dur, vol = 0.18, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = vol;
    const bp = this.ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1400;
    src.connect(bp).connect(g).connect(this.master);
    src.start(t0);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.55 : 0.22, "square", 0.16); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, "sine", 0.2, null, i * 0.07)); }
  rouletteTick() { this.tone(1200, 0.05, "square", 0.07); }
  boost() { this.noise(0.5, 0.22); this.tone(300, 0.5, "sawtooth", 0.1, 900); }
  driftBoost() { this.noise(0.35, 0.16); this.tone(500, 0.35, "triangle", 0.16, 1100); }
  spin() { this.tone(900, 0.7, "sine", 0.22, 180); }
  pop() { this.tone(500, 0.18, "sine", 0.25, 1200); }
  launch() { this.tone(700, 0.4, "square", 0.1, 1600); this.noise(0.3, 0.1); }
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.34, "triangle", 0.24, null, i * 0.16)); }
}
