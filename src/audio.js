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
    else if (type === 'hydra') { this.tone(1100, 0.1, 'square', 0.03, 0.4); this.tone(1300, 0.1, 'square', 0.03, 0.4, 0.04); this.tone(900, 0.1, 'square', 0.03, 0.4, 0.08); }
    else if (type === 'bastion') { this.tone(180, 1.2, 'sine', 0.18, 0.5); this.tone(360, 1.0, 'triangle', 0.06, 0.5); }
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
    else if (type === 'gravity') { this.tone(90, 1.5, 'sawtooth', 0.1, 0.4); this.burst(1.2, 300, 1, 0.25, 'lowpass', 0.3); }
    else if (type === 'echo') [880, 1320, 1760].forEach((f, i) => this.tone(f, 0.8, 'sine', 0.06, 1, i * 0.12));
    else if (type === 'fastfwd') [440, 660, 990, 1480].forEach((f, i) => this.tone(f, 0.12, 'square', 0.04, 1.2, i * 0.04));
    else if (type === 'renewal') [523, 659, 784].forEach((f, i) => this.tone(f, 0.6, 'sine', 0.1, 1, i * 0.1));
    else { this.tone(200, 1.2, 'sawtooth', 0.06, 0.3); this.burst(1.2, 1200, 1, 0.2, 'lowpass', 0.2); }
  }
  star(n) { [784, 988, 1175, 1568].slice(0, n + 1).forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, 1, i * 0.1)); }
  victory() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.12, 1, i * 0.12)); }
  defeat() { [392, 330, 262].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.1, 1, i * 0.2)); }

  // ---- music: drone + melody; the theme changes with the place and the moment
  // scales in semitones; tempo in ms per note
  static THEMES = {
    home: { base: 146.83, scale: [0, 2, 4, 7, 9, 12, 14, 16], tempo: 650, wave: 'triangle', drum: 4, amb: 'birds' },
    battle: { base: 146.83, scale: [0, 1, 4, 5, 7, 8, 11, 12], tempo: 330, wave: 'sawtooth', drum: 2, amb: null, battle: true },
    desert: { base: 164.81, scale: [0, 1, 4, 6, 9, 11, 12, 13], tempo: 480, wave: 'square', drum: 2, amb: 'wind' },
    jungle: { base: 110, scale: [0, 3, 5, 7, 10, 12, 15, 17], tempo: 560, wave: 'sine', vib: 1, drum: 4, amb: 'rain' },
    frost: { base: 196, scale: [0, 2, 4, 7, 9, 12, 14, 19], tempo: 900, wave: 'sine', bell: 1, drum: 0, amb: 'wind' },
    heart: { base: 98, scale: [0, 2, 4, 6, 8, 10, 12, 14], tempo: 1050, wave: 'triangle', pad: 1, drum: 8, amb: null },
  };
  setTheme(name, battle) {
    const T = Audio.THEMES[name] || Audio.THEMES.home;
    this.theme = { ...T, battleMode: !!battle };
    if (battle && !T.battle) { this.theme.tempo = Math.round(T.tempo * 0.7); this.theme.drum = Math.max(1, Math.round((T.drum || 4) / 2)); }
    this.setAmbience(T.amb);
  }
  setAmbience(kind) {
    if (!this.ctx) { this.pendingAmb = kind; return; }
    const ctx = this.ctx, t = ctx.currentTime;
    if (!this.amb) {
      const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      this.ambF = ctx.createBiquadFilter(); this.ambG = ctx.createGain(); this.ambG.gain.value = 0;
      src.connect(this.ambF).connect(this.ambG).connect(this.master); src.start();
      this.amb = src;
    }
    this.ambKind = kind;
    if (kind === 'rain') { this.ambF.type = 'highpass'; this.ambF.frequency.setTargetAtTime(1200, t, 0.3); this.ambG.gain.setTargetAtTime(0.05, t, 0.5); }
    else if (kind === 'wind') { this.ambF.type = 'bandpass'; this.ambF.Q.value = 0.7; this.ambF.frequency.setTargetAtTime(380, t, 0.3); this.ambG.gain.setTargetAtTime(0.06, t, 0.5); }
    else if (kind === 'birds') { this.ambF.type = 'bandpass'; this.ambF.frequency.setTargetAtTime(500, t, 0.3); this.ambG.gain.setTargetAtTime(0.012, t, 0.5); }
    else this.ambG.gain.setTargetAtTime(0, t, 0.5);
  }
  startMusic() {
    const ctx = this.ctx;
    if (!this.theme) this.setTheme('home');
    if (this.pendingAmb !== undefined) { this.setAmbience(this.pendingAmb); this.pendingAmb = undefined; }
    this.drones = [];
    const drone = (mul, v) => {
      for (const det of [-2, 2]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
        const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 900;
        const g = ctx.createGain(); g.gain.value = v;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.15 + Math.random() * 0.1;
        const lg = ctx.createGain(); lg.gain.value = v * 0.6; lfo.connect(lg).connect(g.gain); lfo.start();
        o.connect(fl).connect(g).connect(this.mus); o.start();
        this.drones.push({ o, mul });
      }
    };
    drone(0.5, 0.025); drone(0.75, 0.018); drone(1, 0.02);
    let step = 0;
    const phrase = [0, 2, 4, 3, 2, 4, 5, 4, 3, 2, 1, 0, 2, 3, 4, 6, 5, 4, 2, 1, 7, 6, 4, 2];
    const play = () => {
      if (!this.ctx) return;
      const T = this.theme, t = ctx.currentTime;
      for (const d of this.drones) d.o.frequency.setTargetAtTime(T.base * d.mul, t, 1.5);
      if (this.music) {
        const n = T.scale[phrase[step % phrase.length] % T.scale.length];
        const f = T.base * 2 * Math.pow(2, n / 12);
        const o = ctx.createOscillator(); o.type = T.wave;
        o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + 0.12);
        if (T.vib) { const l = ctx.createOscillator(); l.frequency.value = 5.5; const lg = ctx.createGain(); lg.gain.value = f * 0.012; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + 2); }
        const g = ctx.createGain();
        const dur = T.bell ? 2.6 : T.pad ? 3 : T.battle || T.battleMode ? 0.5 : 1.6;
        const vol = T.wave === 'sawtooth' ? 0.025 : T.wave === 'square' ? 0.03 : 0.06;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (T.pad ? 0.6 : 0.04)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        let node = o;
        if (T.wave !== 'sine' && T.wave !== 'triangle') { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; o.connect(lp); node = lp; }
        node.connect(g).connect(this.mus); g.connect(this.verb); o.start(t); o.stop(t + dur + 0.1);
        if (T.bell) { const o2 = ctx.createOscillator(); o2.frequency.value = f * 2.76; const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.02, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 1.2); o2.connect(g2).connect(this.mus); o2.start(t); o2.stop(t + 1.3); }
        if (T.drum && step % T.drum === 0) {
          const k = ctx.createOscillator(); k.frequency.setValueAtTime(T.battleMode || T.battle ? 110 : 140, t); k.frequency.exponentialRampToValueAtTime(55, t + 0.25);
          const kg = ctx.createGain(); kg.gain.setValueAtTime(T.battleMode || T.battle ? 0.14 : 0.08, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
          k.connect(kg).connect(this.mus); k.start(t); k.stop(t + 0.35);
          if ((T.battle || T.battleMode) && step % (T.drum * 2) === T.drum) { const sn = ctx.createBufferSource(); sn.buffer = this.noise; const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1800; const sg = ctx.createGain(); sg.gain.setValueAtTime(0.06, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.15); sn.connect(sf).connect(sg).connect(this.mus); sn.start(t, Math.random()); sn.stop(t + 0.2); }
        }
        if (this.ambKind === 'birds' && Math.random() < 0.08) { const b = ctx.createOscillator(); b.type = 'sine'; const bf = 2400 + Math.random() * 1200; b.frequency.setValueAtTime(bf, t); b.frequency.exponentialRampToValueAtTime(bf * 1.4, t + 0.08); const bg = ctx.createGain(); bg.gain.setValueAtTime(0.015, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12); b.connect(bg).connect(this.master); b.start(t); b.stop(t + 0.15); }
        if (this.ambKind === 'wind') this.ambG.gain.setTargetAtTime(0.03 + Math.sin(t * 0.3) * 0.025 + 0.02, t, 1);
      }
      step++;
      setTimeout(play, step % 5 === 4 ? T.tempo * 2 : T.tempo);
    };
    setTimeout(play, 800);
  }
  // per-unit and per-defence voices
  unit(type) {
    if (!this.throttle('u' + type, 0.08)) return;
    const p = { sentinel: 1, archer: 1.3, raider: 1.5, sapper: 1.2, colossus: 0.5, skyray: 1.7, mender: 2, phantom: 1.8, weaver: 1.4, ram: 0.4, aegis: 0.8, hawk: 2.2, wisp: 2.6 }[type] || 1;
    this.tone(260 * p, 0.12, type === 'colossus' || type === 'ram' ? 'sawtooth' : 'triangle', 0.06, 1.4);
  }
  tshot(kind) { if (!this.throttle('ts' + kind, 0.06)) return; if (kind === 'arrow') this.burst(0.12, 2500, 3, 0.06, 'bandpass', 0.5); else this.tone(900, 0.1, 'square', 0.025, 0.5); }
  heavy() { if (!this.throttle('heavy', 0.12)) return; this.burst(0.25, 400, 1, 0.3); this.tone(70, 0.2, 'sine', 0.2, 0.6); }
}
