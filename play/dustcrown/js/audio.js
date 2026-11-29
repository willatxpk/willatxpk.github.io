// Dustcrown — every sound is synthesised; there are no audio files to load.
export class Sound {
  constructor() { this.ctx = null; this.vol = 0.6; this.wind = null; }
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
    // a noise buffer shared by every percussive sound
    const n = this.ctx.sampleRate * 1.5, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = b;
    // the wind of the Belt, always blowing toward the sun
    const src = this.ctx.createBufferSource(); src.buffer = b; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.wind = { f, g };
  }
  get state() { return this.ctx ? this.ctx.state : 'none'; }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  noise(dur, freq, q, gain, type = 'bandpass', slide = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur); f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  tone(freq, dur, gain, type = 'sine', slide = 1, delay = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  swing() { this.noise(0.18, 1800, 1.2, 0.25, 'bandpass', 0.4); }
  hit(heavy) { this.noise(heavy ? 0.25 : 0.14, heavy ? 500 : 900, 1, heavy ? 0.7 : 0.45, 'lowpass', 0.5); this.tone(heavy ? 90 : 140, 0.12, 0.3, 'triangle', 0.5); }
  clang() { this.tone(1250, 0.35, 0.18, 'square', 0.98); this.tone(1870, 0.3, 0.12, 'sine', 1.01); this.noise(0.08, 3000, 2, 0.3, 'highpass'); }
  counter() { this.clang(); this.tone(660, 0.25, 0.2, 'sine', 1.5, 0.03); }
  hurt() { this.noise(0.2, 400, 0.8, 0.5, 'lowpass', 0.6); this.tone(70, 0.2, 0.35, 'sawtooth', 0.6); }
  warn() { this.tone(880, 0.12, 0.12, 'triangle', 1); }
  dodge() { this.noise(0.25, 700, 0.7, 0.3, 'bandpass', 0.5); }
  sling() { this.tone(300, 0.2, 0.18, 'sawtooth', 3.5); this.noise(0.12, 2600, 3, 0.2); }
  boom() { this.noise(0.9, 300, 0.5, 0.9, 'lowpass', 0.2); this.tone(55, 0.7, 0.5, 'sine', 0.5); }
  pulse() { this.tone(220, 0.8, 0.3, 'sine', 0.5); this.tone(440, 0.8, 0.2, 'sine', 0.5); this.noise(0.5, 1200, 4, 0.3, 'bandpass', 0.3); }
  bind() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.9, 0.12, 'sine', 1, i * 0.08)); }
  echo() { [880, 1318, 1760].forEach((f, i) => this.tone(f, 1.2, 0.08, 'sine', 1, i * 0.15)); }
  execute() { this.noise(0.5, 200, 0.6, 0.9, 'lowpass', 0.3); this.tone(110, 0.5, 0.4, 'sawtooth', 0.4); }
  horn() { this.tone(110, 1.6, 0.25, 'sawtooth', 0.98); this.tone(165, 1.6, 0.15, 'sawtooth', 0.98, 0.05); }
  level() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 0.12, 'triangle', 1, i * 0.1)); }
  sting() { this.tone(98, 1.2, 0.35, 'sawtooth', 0.9); this.tone(147, 1.2, 0.2, 'sawtooth', 0.9); this.noise(0.6, 600, 1, 0.3, 'lowpass', 0.4); }
  gate() { this.noise(0.4, 180, 0.6, 0.6, 'lowpass', 0.5); this.tone(60, 0.3, 0.3, 'square', 0.7); }
}
