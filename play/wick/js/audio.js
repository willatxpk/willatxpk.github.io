// All sound is synthesised with WebAudio; there are no audio files.
"use strict";

const SND = (() => {
  let ctx = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
  let amb = null, ambRegion = null, musicTimer = null, heartTimer = 0;
  let volume = parseFloat(storeGet("wick-vol") ?? "0.8");

  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master);
    musBus = ctx.createGain(); musBus.gain.value = 0.55; musBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function setVolume(v) { volume = v; storeSet("wick-vol", String(v)); if (master) master.gain.value = v; }

  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function tone(freq, type, dur, vol = 0.2, slide = 0, delay = 0, bus = sfxBus) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    env(g, t, 0.005, vol, dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, fType, freq, q = 1, delay = 0, bus = sfxBus) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.playbackRate.value = 0.5 + Math.random();
    f.type = fType; f.frequency.value = freq; f.Q.value = q;
    env(g, t, 0.004, vol, dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  const sfx = {
    swing() { noise(0.12, 0.25, "highpass", 1800, 0.7); },
    hit() { tone(140, "square", 0.08, 0.25, 0.5); noise(0.08, 0.3, "lowpass", 900); },
    mine(hard) { noise(0.07, 0.35, "bandpass", hard ? 2400 : 700 + Math.random() * 300, 2); if (hard) tone(1800, "triangle", 0.12, 0.08, 0.9); },
    clink() { tone(2400, "triangle", 0.18, 0.12, 0.98); tone(3100, "sine", 0.12, 0.06, 1, 0.02); },
    jump() { tone(260, "triangle", 0.09, 0.06, 1.6); },
    land() { noise(0.06, 0.15, "lowpass", 400); },
    dash() { noise(0.22, 0.3, "bandpass", 900, 0.6); },
    hurt() { tone(220, "sawtooth", 0.3, 0.2, 0.4); noise(0.2, 0.25, "lowpass", 600); },
    die() { tone(160, "sawtooth", 1.4, 0.25, 0.25); tone(165, "sawtooth", 1.4, 0.2, 0.24); },
    pickup() { tone(880, "sine", 0.14, 0.12); tone(1320, "sine", 0.18, 0.08, 1, 0.06); },
    mote() { tone(1400 + Math.random() * 600, "sine", 0.06, 0.04); },
    memory() { [523, 659, 784, 988].forEach((f, i) => tone(f, "sine", 1.2, 0.08, 1, i * 0.12)); },
    shrine() { [196, 247, 294, 392].forEach((f, i) => tone(f, "triangle", 2.2, 0.07, 1, i * 0.05)); },
    craft() { tone(660, "triangle", 0.1, 0.12); tone(990, "triangle", 0.2, 0.1, 1, 0.08); },
    candleOn() { noise(0.25, 0.15, "bandpass", 3000, 0.5); },
    candleOff() { noise(0.35, 0.12, "lowpass", 1200); },
    enemyDie() { tone(300, "triangle", 0.4, 0.15, 0.3); noise(0.3, 0.2, "lowpass", 700); },
    heal() { [392, 494, 587].forEach((f, i) => tone(f, "sine", 0.5, 0.08, 1, i * 0.07)); },
    spotted() { [110, 117, 155, 165].forEach(f => tone(f, "sawtooth", 1.1, 0.07, 0.7)); noise(0.8, 0.12, "bandpass", 300, 3); },
    grab() { noise(0.6, 0.4, "lowpass", 300); tone(90, "sawtooth", 0.8, 0.25, 0.5); },
    splash() { noise(0.3, 0.25, "bandpass", 1200, 0.8); },
    whisper() { for (let i = 0; i < 4; i++) noise(0.25, 0.06, "bandpass", 2500 + Math.random() * 1500, 6, i * 0.18); },
    bossRoar() { tone(70, "sawtooth", 1.6, 0.3, 0.6); tone(73, "sawtooth", 1.6, 0.25, 0.55); noise(1.2, 0.25, "lowpass", 250); },
    slam() { tone(55, "sine", 0.5, 0.45, 0.4); noise(0.4, 0.4, "lowpass", 220); },
    beam() { tone(620, "sine", 1.0, 0.07, 1.3); tone(930, "sine", 1.0, 0.05, 1.3); },
    door() { tone(80, "square", 0.6, 0.15, 0.7); noise(0.6, 0.2, "lowpass", 300); },
    step() { noise(0.04, 0.05, "lowpass", 500 + Math.random() * 300); },
    giantStep() { tone(48, "sine", 0.25, 0.25, 0.6); noise(0.15, 0.1, "lowpass", 160); },
  };
  function play(name, ...a) { if (ctx && sfx[name]) sfx[name](...a); }

  // Ambience per region: a drone, filtered wind, and a sparse motif.
  const REG = {
    candleworks: { drone: [55, 82.4], cut: 380, wind: 0.05, motif: [0, 3, 7, 3], base: 220, every: 6.5, wave: "triangle" },
    galleries: { drone: [49, 73.4], cut: 300, wind: 0.07, motif: [0, 1, 5, 3], base: 196, every: 9, wave: "sine" },
    nursery: { drone: [58.3, 87.3], cut: 420, wind: 0.04, motif: [12, 10, 7, 8, 7, 3, 5, 2], base: 523, every: 7, wave: "musicbox" },
    rootdark: { drone: [41.2, 43.6], cut: 200, wind: 0.08, motif: [0, 1], base: 110, every: 13, wave: "sine" },
    wellspring: { drone: [65.4, 98, 130.8], cut: 700, wind: 0.03, motif: [0, 4, 7, 11, 7, 4], base: 262, every: 8, wave: "choir" },
    silent: { drone: [], cut: 200, wind: 0.0, motif: [], base: 0, every: 99, wave: "sine" },
  };
  function setRegion(r) {
    if (!ctx || r === ambRegion) return;
    ambRegion = r;
    const t = ctx.currentTime;
    if (amb) { const old = amb; old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0.0001, t, 0.8); setTimeout(() => old.nodes.forEach(n => { try { n.stop(); } catch (e) { } }), 4000); }
    const R = REG[r] || REG.silent, g = ctx.createGain(); g.gain.value = 0.0001; g.connect(musBus);
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = R.cut; f.connect(g);
    const nodes = [];
    R.drone.forEach((fr, i) => {
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr; o.detune.value = det + i * 2;
        const og = ctx.createGain(); og.gain.value = 0.11 / R.drone.length; o.connect(og); og.connect(f); o.start(); nodes.push(o);
      }
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = R.cut * 0.35;
    lfo.connect(lg); lg.connect(f.frequency); lfo.start(); nodes.push(lfo);
    if (R.wind > 0) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const wf = ctx.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = 500; wf.Q.value = 0.6;
      const wl = ctx.createOscillator(); wl.frequency.value = 0.05; const wlg = ctx.createGain(); wlg.gain.value = 300; wl.connect(wlg); wlg.connect(wf.frequency); wl.start();
      const wg = ctx.createGain(); wg.gain.value = R.wind; s.connect(wf); wf.connect(wg); wg.connect(g); s.start(); nodes.push(s, wl);
    }
    g.gain.setTargetAtTime(1, t, 1.5);
    amb = { g, nodes };
    clearInterval(musicTimer);
    if (R.motif.length) {
      let step = 0;
      musicTimer = setInterval(() => {
        if (!ctx || ctx.state !== "running") return;
        if (Math.random() < 0.25) return;
        const notes = R.motif.length > 4 ? R.motif : R.motif.slice();
        const n = R.wave === "musicbox" ? notes.length : 2 + (Math.random() * 2 | 0);
        for (let i = 0; i < n; i++) {
          const semi = notes[(step + i) % notes.length], fr = R.base * Math.pow(2, semi / 12);
          if (R.wave === "musicbox") { tone(fr * 1.003, "sine", 1.4, 0.05, 1, i * 0.42, musBus); tone(fr * 2, "sine", 0.5, 0.012, 1, i * 0.42, musBus); }
          else if (R.wave === "choir") { tone(fr, "triangle", 2.5, 0.025, 1, i * 0.6, musBus); tone(fr * 1.005, "sine", 2.5, 0.025, 1, i * 0.6, musBus); }
          else tone(fr, R.wave, 2.2, 0.035, 1, i * 0.7, musBus);
        }
        step += n;
      }, R.every * 1000);
    }
  }

  // A heartbeat that speeds up when something hunting you is near.
  function heartbeat(dt, intensity) {
    if (!ctx || intensity <= 0.05) { heartTimer = 0; return; }
    heartTimer -= dt;
    if (heartTimer <= 0) {
      heartTimer = lerp(1.1, 0.38, intensity);
      tone(52, "sine", 0.16, 0.25 * intensity + 0.05, 0.7); tone(48, "sine", 0.16, 0.18 * intensity + 0.04, 0.7, 0.16);
    }
  }

  return { init, play, setRegion, heartbeat, setVolume, get volume() { return volume; } };
})();
