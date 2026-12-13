// The 4th dimension: timeline moments, director camera, highlight reel, Time Echo, photo mode, clip recording.
import * as THREE from '../vendor/three.js';
import { BUILDINGS, HEROES, POWERS, TICK } from './data.js';
import { createBattle, applyInput, step } from './sim.js';
import { OFF } from './view.js';
import * as St from './state.js';
import * as Prog from './progression.js';

const $ = (id) => document.getElementById(id);
const FILTERS = {
  none: '', warm: 'sepia(0.35) saturate(1.3) contrast(1.05)', noir: 'grayscale(1) contrast(1.25) brightness(1.05)',
  dream: 'saturate(1.5) hue-rotate(-12deg) brightness(1.08) contrast(0.95)', frost: 'hue-rotate(170deg) saturate(0.8) brightness(1.1)', vivid: 'saturate(1.8) contrast(1.15)',
};

export function installFourD(G) {
  // ---------------------------------------------------------------- analyse a recorded battle
  G.analyzeReplay = function (rec) {
    const s = createBattle(rec.base, rec.army, rec.seed);
    const moments = [];
    let k = 0;
    const ins = rec.inputs;
    while (!s.ended && s.tick < 30 * 215) {
      while (k < ins.length && ins[k].tick === s.tick) applyInput(s, ins[k++]);
      step(s);
      for (const e of s.events) {
        if (e.e === 'star') moments.push({ tick: s.tick, w: 8, kind: 'star', label: `Star ${e.n}`, color: '#f2c14e' });
        else if (e.e === 'destroyed' && !s.buildings[e.id].wall) {
          const b = s.buildings[e.id], d = BUILDINGS[b.type];
          const w = b.type === 'core' ? 10 : d.cat === 'defence' ? 3 + b.size : 1;
          moments.push({ tick: s.tick, x: b.cx, z: b.cz, w, kind: b.type === 'core' ? 'core' : d.cat === 'defence' ? 'def' : 'bld', label: `${d.name} destroyed`, color: b.type === 'core' ? '#ff6a5a' : d.cat === 'defence' ? '#ffa860' : '#9aa0b8' });
        } else if (e.e === 'ability') moments.push({ tick: s.tick, x: e.x, z: e.z, w: 7, kind: 'hero', label: HEROES[e.type].ability.name, color: '#' + new THREE.Color(HEROES[e.type].color).getHexString() });
        else if (e.e === 'power') moments.push({ tick: s.tick, x: e.x, z: e.z, w: 5, kind: 'power', label: POWERS[e.type].name, color: '#' + new THREE.Color(POWERS[e.type].color).getHexString() });
        else if (e.e === 'phase2' || e.e === 'bossdown' || e.e === 'rewindbase') moments.push({ tick: s.tick, x: 20, z: 20, w: 10, kind: 'boss', label: e.e === 'phase2' ? 'The King rises' : e.e === 'bossdown' ? 'The King falls' : 'The citadel rewinds', color: '#ffffff' });
        else if (e.e === 'trap') moments.push({ tick: s.tick, x: e.x, z: e.z, w: 3, kind: 'trap', label: 'Trap!', color: '#c9a2ff' });
      }
      s.events.length = 0;
      if (k >= ins.length && s.phase === 'battle' && !s.troops.some((t) => !t.dead && t.team === 'atk') && Object.values(s.army.troops).every((n) => !n)) break;
    }
    // give every moment a place to look at
    for (const m of moments) if (m.x === undefined) { m.x = 20; m.z = 20; }
    return { moments, len: s.tick + 30, result: s.result || { stars: s.stars, pct: s.pct, loot: s.loot } };
  };

  G.renderMarks = function () {
    const icon = { star: '★', core: '◆', def: '▲', bld: '·', hero: '♛', power: '✦', boss: '☠', trap: '✹' };
    const shown = this.moments.filter((m) => m.kind !== 'bld');
    $('rMarks').innerHTML = shown.map((m, i) => `<button class="mk ${m.kind}" data-m="${i}" style="left:${(m.tick / this.rLen) * 100}%;color:${m.color}" title="${m.label}">${icon[m.kind]}</button>`).join('');
    $('rMarks').querySelectorAll('.mk').forEach((el) => {
      el.onpointerdown = (e) => e.stopPropagation();
      el.onclick = (e) => {
        e.stopPropagation();
        const m = shown[+el.dataset.m];
        this.seek(Math.max(0, m.tick - 45));
        this.rPlaying = true;
        this.rig.set(m.x + OFF, m.z + OFF, this.rig.want.yaw, 0.45, 16);
        this.hint(m.label, 1500);
      };
    });
  };

  // ---------------------------------------------------------------- director camera
  G.directorUpdate = function (dt) {
    if (!this.director || !this.moments) return;
    const t = this.sim.tick;
    this.dirT = (this.dirT || 0) + dt;
    let best = null;
    for (const m of this.moments) if (m.tick >= t - 10 && m.tick <= t + 150 && (!best || m.w > best.w)) best = m;
    if (best && (best !== this.dirFocus) && (this.dirT > 3.2 || best.w >= 8)) {
      this.dirFocus = best; this.dirT = 0;
      const yaw = this.rig.want.yaw + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.8);
      const close = best.w >= 8;
      this.rig.set(best.x + OFF, best.z + OFF, yaw, close ? 0.32 : 0.45 + Math.random() * 0.2, close ? 13 : 17 + Math.random() * 6);
    }
    if (!best && this.dirT > 5) { this.dirT = 0; this.rig.set(0, 0, this.rig.want.yaw + 0.8, 0.6, 34); }
    this.rig.want.yaw += dt * 0.08;
  };

  // ---------------------------------------------------------------- highlight reel
  G.startHighlights = function (rec, after) {
    this.startReplay(rec, { highlights: true });
    const top = [...this.moments].sort((a, b) => b.w - a.w).slice(0, 5).sort((a, b) => a.tick - b.tick);
    const clips = []; for (const m of top) { const last = clips[clips.length - 1]; if (last && m.tick - last.end < 60) last.end = m.tick + 50; else clips.push({ start: Math.max(0, m.tick - 70), end: m.tick + 50, m }); }
    this.reel = { clips, i: -1, after };
    $('replay').classList.add('reel');
    this.director = true;
    this.nextClip();
  };
  G.nextClip = function () {
    const R = this.reel;
    R.i++;
    if (R.i >= R.clips.length) { const after = R.after; this.reel = null; $('replay').classList.remove('reel'); this.director = false; if (after) after(); return; }
    const c = R.clips[R.i];
    this.seek(c.start);
    this.rPlaying = true;
    this.speed = c.m.w >= 8 ? 0.5 : 1;
    this.dirFocus = null; this.dirT = 99;
    this.rig.set(c.m.x + OFF, c.m.z + OFF, this.rig.want.yaw + 1, 0.38, 15, true);
    this.flash();
    this.hint(c.m.label, 1800);
  };
  G.reelFrame = function () {
    const R = this.reel;
    if (!R || R.i < 0) return;
    if (this.sim.tick >= R.clips[R.i].end || this.sim.ended && this.sim.tick >= this.rLen - 5) this.nextClip();
  };

  // ---------------------------------------------------------------- Time Echo: one extra power, cast into the past
  G.echoOpen = function () {
    const rec = this.rec;
    if (!rec.mine) return this.toast('Time Echo only works on your own attacks', 'err');
    if (rec.echoed) return this.toast('This battle already has an Echo', 'err');
    this.rPlaying = false;
    const avail = Object.entries(POWERS).filter(([, p]) => p.core <= St.coreLevel());
    $('echoTray').innerHTML = `<div class="echohead"><b>Time Echo</b><span>Cast one extra power into the past. Costs 40 ${'Chrono Shards'}.</span></div>` + avail.map(([k, p]) => `<button class="card power" data-e="${k}" style="color:#${new THREE.Color(p.color).getHexString()}"><div class="orb"></div><span class="nm" style="color:#fff">${p.name}</span></button>`).join('') + '<button class="pillbtn" id="echoX">Cancel</button>';
    $('echoTray').classList.remove('hidden');
    $('echoX').onclick = () => { $('echoTray').classList.add('hidden'); this.echoPick = null; };
    $('echoTray').querySelectorAll('[data-e]').forEach((el) => (el.onclick = () => {
      this.echoPick = el.dataset.e;
      $('echoTray').querySelectorAll('.card').forEach((c) => c.classList.toggle('on', c === el));
      this.hint('Move the timeline to the moment you want, then tap the island to cast it there.', 4000);
    }));
  };
  G.echoPlace = function (g) {
    if (!this.echoPick || !g) return false;
    if (!St.spend({ n: 40, k: 'shard' })) { this.toast('Not enough Chrono Shards', 'err'); return true; }
    const rec = this.rec, tick = this.sim.tick;
    const type = this.echoPick;
    this.echoPick = null;
    $('echoTray').classList.add('hidden');
    const army = JSON.parse(JSON.stringify(rec.army));
    army.powers[type] = (army.powers[type] || 0) + 1;
    const inp = { tick, k: 'power', type, x: +(g.x - OFF).toFixed(3), z: +(g.z - OFF).toFixed(3) };
    const inputs = [...rec.inputs.filter((i) => i.tick <= tick && i.k !== 'end'), inp, ...rec.inputs.filter((i) => i.tick > tick && i.k !== 'end')];
    const echo = { ...rec, army, inputs, title: 'Time Echo · ' + rec.title.replace(/^Time Echo · /, ''), echoed: true, echoOf: rec };
    rec.echoed = true;
    Prog.track('echoes');
    const before = this.analyzeReplay(rec).result, after = this.analyzeReplay(echo).result;
    St.save();
    this.startReplay(echo);
    this.seek(Math.max(0, tick - 40));
    this.rPlaying = true;
    document.body.classList.add('echoing');
    setTimeout(() => document.body.classList.remove('echoing'), 1500);
    this.audio.power('rewind');
    this.echoResult = { before, after, rec: echo };
    this.applyEcho?.(echo, before, after);
    return true;
  };

  // ---------------------------------------------------------------- photo mode
  G.photoOn = function () {
    this.photo = { filter: 'none', prevMode: this.mode, prevPlaying: this.rPlaying, prevSpeed: this.speed };
    if (this.mode === 'replay') this.rPlaying = false; else this.paused = true;
    document.body.classList.add('photomode');
    $('photo').classList.remove('hidden');
    $('photo').querySelectorAll('[data-f]').forEach((el) => (el.onclick = () => { this.photo.filter = el.dataset.f; this.canvas.style.filter = FILTERS[el.dataset.f]; $('photo').querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === el)); }));
    $('photoShoot').onclick = () => this.photoShoot();
    $('photoX').onclick = () => this.photoOff();
    this.rig.orbit = true;
  };
  G.photoOff = function () {
    document.body.classList.remove('photomode');
    $('photo').classList.add('hidden');
    this.canvas.style.filter = '';
    if (this.photo?.prevMode === 'replay') this.rPlaying = this.photo.prevPlaying; else this.paused = false;
    this.photo = null;
    this.rig.orbit = false;
  };
  G.photoShoot = function () {
    // render now and copy straight away (the drawing buffer is cleared after the frame)
    if (this.post) this.post.render(this.scene, this.camera); else this.renderer.render(this.scene, this.camera);
    const src = this.canvas;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const ctx = c.getContext('2d');
    ctx.filter = FILTERS[this.photo.filter] || 'none';
    ctx.drawImage(src, 0, 0);
    ctx.filter = 'none';
    // signature in the corner
    const h = Math.round(c.height * 0.035);
    ctx.font = `700 ${h}px Cinzel, serif`; ctx.fillStyle = 'rgba(255,231,163,0.85)'; ctx.textAlign = 'right';
    ctx.fillText('AEON SIEGE', c.width - h, c.height - h);
    $('flash').style.background = '#fff'; $('flash').style.opacity = 0.8; setTimeout(() => { $('flash').style.opacity = 0; $('flash').style.background = ''; }, 120);
    Prog.track('photos');
    this.audio.tone(1800, 0.05, 'square', 0.06); this.audio.burst(0.12, 3000, 2, 0.12, 'highpass', 1);
    c.toBlob((b) => this.saveBlob(`AeonSiege-${Date.now()}.jpg`, 'image/jpeg', b), 'image/jpeg', 0.92);
  };

  // ---------------------------------------------------------------- replay clip recording
  G.recToggle = function () {
    if (this.recorder) { this.recorder.stop(); return; }
    if (!this.canvas.captureStream || typeof MediaRecorder === 'undefined') return this.toast('Recording is not supported on this device', 'err');
    const stream = this.canvas.captureStream(30);
    const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const chunks = [];
    const r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      this.recorder = null;
      $('rRec').classList.remove('on');
      clearTimeout(this.recTimer);
      this.saveBlob(`AeonSiege-replay-${Date.now()}.webm`, 'video/webm', new Blob(chunks, { type: 'video/webm' }));
    };
    r.start(500);
    this.recorder = r;
    $('rRec').classList.add('on');
    this.rPlaying = true;
    this.hint('Recording… tap ● again to stop (30 s max).', 2500);
    this.recTimer = setTimeout(() => this.recorder && this.recorder.stop(), 30000);
  };

  // save to the phone's gallery through the app, or download in a browser
  G.saveBlob = function (name, mime, blob) {
    if (window.AeonNative && window.AeonNative.saveFile) {
      const fr = new FileReader();
      fr.onload = () => {
        const res = window.AeonNative.saveFile(name, mime, String(fr.result).split(',')[1]);
        this.toast(res === 'ok' ? (mime.startsWith('video') ? 'Clip saved to Movies/AeonSiege' : 'Photo saved to Pictures/AeonSiege') : 'Could not save: ' + res, res === 'ok' ? 'good' : 'err');
      };
      fr.readAsDataURL(blob);
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    this.toast('Saved ' + name, 'good');
  };
}
