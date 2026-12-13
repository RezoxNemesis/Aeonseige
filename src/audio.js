// All sound is synthesised: no files to download. Includes a calm raga-style music loop.
export class Audio {
  constructor() { this.ctx = null; this.vol = 0.8; this.music = true; this.last = {}; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
    this.mus = this.ctx.createGain(); this.mus.gain.value = this.music ? 0.32 : 0; this.mus.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, len);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // soft reverb for space
    this.verb = this.ctx.createConvolver();
    const ir = this.ctx.createBuffer(2, len * 2, len);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
    this.verb.buffer = ir;
    const vg = this.ctx.createGain(); vg.gain.value = 0.25; this.verb.connect(vg).connect(this.master);
    this.startMusic();
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  setMusic(on) { this.music = on; if (this.mus) this.mus.gain.setTargetAtTime(on ? 0.32 : 0, this.ctx.currentTime, 0.3); }
  throttle(key, gap) {
    if (!this.ctx) return false;
    const t = this.ctx.currentTime;
    if (this.last[key] && t - this.last[key] < gap) return false;
    this.last[key] = t; return true;
  }
  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(dest || this.sfx);
    if (!dest) g.connect(this.verb);
    o.start(t); o.stop(t + dur + 0.05);
  }
  burst(dur, freq, q, vol, type = 'lowpass', slide = 0.3) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.sfx); g.connect(this.verb);
    s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  // ---- effects
  click() { this.tone(880, 0.06, 'triangle', 0.12); }
  open() { this.tone(520, 0.12, 'sine', 0.12, 1.5); }
  coin() { this.tone(1320, 0.08, 'square', 0.06); this.tone(1760, 0.12, 'square', 0.05, 1, 0.06); }
  build() { for (let i = 0; i < 3; i++) this.burst(0.08, 900, 2, 0.25, 'bandpass', 1); this.tone(220, 0.15, 'triangle', 0.15, 0.8, 0.05); }
  upgrade() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.1, 1, i * 0.08)); }
  error() { this.tone(180, 0.18, 'sawtooth', 0.08, 0.8); }
  shot(type) {
    if (!this.throttle('s' + type, 0.06)) return;
    if (type === 'cannon') { this.burst(0.35, 600, 1, 0.5); this.tone(90, 0.3, 'sine', 0.35, 0.5); }
    else if (type === 'mortar') { this.burst(0.5, 400, 1, 0.45); this.tone(70, 0.4, 'sine', 0.35, 0.6); }
    else if (type === 'lance') this.tone(1600, 0.18, 'sawtooth', 0.05, 0.4);
    else if (type === 'spire') this.tone(660, 0.25, 'sine', 0.08, 0.6);
    else this.tone(1200, 0.12, 'square', 0.04, 0.35);
  }
  zap() { if (!this.throttle('zap', 0.08)) return; this.burst(0.2, 3000, 4, 0.25, 'highpass', 1); this.tone(140, 0.2, 'sawtooth', 0.08, 2); }
  boom(k = 1) { if (!this.throttle('boom', 0.05)) return; this.burst(0.6 * k + 0.2, 700, 0.8, 0.6 * k); this.tone(60, 0.5, 'sine', 0.4 * k, 0.5); }
  collapse(size) { this.burst(1.4, 500, 0.7, 0.7); this.tone(50, 1.0, 'sine', 0.5, 0.6); this.burst(0.9, 2500, 1, 0.15, 'bandpass', 0.4); }
  spring() { this.tone(180, 0.25, 'square', 0.1, 4); this.burst(0.15, 2000, 3, 0.15, 'bandpass', 1); }
  horn() { this.tone(220, 0.6, 'sawtooth', 0.08, 1.05); this.tone(330, 0.6, 'sawtooth', 0.05, 1.05, 0.05); }
  crumble() { if (!this.throttle('crumble', 0.05)) return; this.burst(0.4, 1200, 1, 0.3, 'bandpass', 0.5); }
  hit() { if (!this.throttle('hit', 0.05)) return; this.burst(0.06, 2500, 3, 0.12, 'bandpass', 1); }
  death() { if (!this.throttle('death', 0.06)) return; this.tone(500, 0.3, 'triangle', 0.08, 0.5); }
  deploy() { if (!this.throttle('dep', 0.05)) return; this.tone(300, 0.2, 'sine', 0.12, 2.2); this.burst(0.15, 1800, 2, 0.08, 'bandpass', 1); }
  power(type) {
    if (type === 'stasis') { this.tone(1200, 1.2, 'sine', 0.15, 0.25); this.tone(600, 1.2, 'triangle', 0.1, 0.5); }
    else if (type === 'rewind') { this.tone(300, 0.8, 'sawtooth', 0.06, 3); this.tone(900, 0.8, 'sine', 0.1, 0.33); }
    else if (type === 'haste') [660, 880, 1100].forEach((f, i) => this.tone(f, 0.2, 'square', 0.05, 1, i * 0.05));
    else if (type === 'renewal') [523, 659, 784].forEach((f, i) => this.tone(f, 0.6, 'sine', 0.1, 1, i * 0.1));
    else { this.tone(200, 1.2, 'sawtooth', 0.06, 0.3); this.burst(1.2, 1200, 1, 0.2, 'lowpass', 0.2); }
  }
  star(n) { [784, 988, 1175, 1568].slice(0, n + 1).forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, 1, i * 0.1)); }
  victory() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.12, 1, i * 0.12)); }
  defeat() { [392, 330, 262].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.1, 1, i * 0.2)); }

  // ---- music: tanpura-like drone + slow melody in raag Bhupali (S R G P D)
  startMusic() {
    const ctx = this.ctx;
    const base = 146.83; // D3
    const drone = (f, v) => {
      for (const det of [-2, 2]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
        const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 900;
        const g = ctx.createGain(); g.gain.value = v;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.15 + Math.random() * 0.1;
        const lg = ctx.createGain(); lg.gain.value = v * 0.6; lfo.connect(lg).connect(g.gain); lfo.start();
        o.connect(fl).connect(g).connect(this.mus); o.start();
      }
    };
    drone(base / 2, 0.025); drone(base * 0.75, 0.018); drone(base, 0.02);
    const scale = [0, 2, 4, 7, 9, 12, 14, 16];
    let step = 0;
    const play = () => {
      if (!this.ctx) return;
      const t = ctx.currentTime;
      if (this.music) {
        const phrase = [0, 2, 4, 3, 2, 4, 5, 4, 3, 2, 1, 0, 2, 3, 4, 6, 5, 4, 2, 1];
        const n = scale[phrase[step % phrase.length]];
        const f = base * 2 * Math.pow(2, n / 12);
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
        o.connect(g).connect(this.mus); g.connect(this.verb); o.start(t); o.stop(t + 1.7);
        if (step % 4 === 0) { // soft tabla-like pulse
          const k = ctx.createOscillator(); k.frequency.setValueAtTime(140, t); k.frequency.exponentialRampToValueAtTime(70, t + 0.25);
          const kg = ctx.createGain(); kg.gain.setValueAtTime(0.08, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
          k.connect(kg).connect(this.mus); k.start(t); k.stop(t + 0.35);
        }
      }
      step++;
      setTimeout(play, step % 5 === 4 ? 1300 : 650);
    };
    setTimeout(play, 800);
  }
}
