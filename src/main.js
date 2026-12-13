import * as THREE from '../vendor/three.js';
import { BUILDINGS, TROOPS, HEROES, POWERS, GRID, TICK, BATTLE_TIME, CORE_UNLOCK_TEXT, LIMITS, ARMY_TROOPS, POWER_MAX_LEVEL, stat, league } from './data.js';
import { World } from './world.js';
import { BaseView, TroopView, OFF } from './view.js';
import { CameraRig } from './camera.js';
import { Audio } from './audio.js';
import { buildingModel, TroopRig, CLAN_COLORS } from './models.js';
import { createBattle, applyInput, step, canDeploy, snapshot, restore, runTo, onIsland } from './sim.js';
import { fits, encodeBase, decodeBase } from './layout.js';
import { CAMPAIGN, campaignBase, findRival, simulateRaid } from './content.js';
import { ISLANDS, ACTS, CHARACTERS, biomeOf } from './story.js';
import { PORTRAITS } from './portraits.js';
import { installFourD } from './fourd.js';
import * as Prog from './progression.js';
import { setLang, tr } from './i18n.js';
import { Post } from './post.js';
import * as Net from './online.js';
import { installNet } from './netui.js';
import { LEAGUES } from './data.js';
import * as St from './state.js';

const $ = (id) => document.getElementById(id);
const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
const ICON = { sun: '#i-sun', aether: '#i-aether', shard: '#i-shard' };
const ico = (k, cls = '') => `<svg class="${cls}"><use href="${ICON[k] || k}"/></svg>`;
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : Math.round(n).toLocaleString('en-US'));
const fmtT = (s) => { s = Math.max(0, Math.ceil(s)); if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`; if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`; return s + 's'; };
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const EMBLEMS = ['✦', '☀', '☾', '⚔', '♛', '❖', '✶', '⚡'];
const SNAP_EVERY = 150; // replay snapshots every 5 s

class Game {
  constructor() {
    this.data = St.load();
    const q = this.data.settings.quality === 'auto' ? (isMobile ? 'medium' : 'high') : this.data.settings.quality;
    this.quality = q;
    this.canvas = $('c');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: q !== 'low', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Below High the shadow map is cached and refreshed a few times a second instead of every frame,
    // and troops use blob shadows: on a full base this removes most of the shadow pass.
    this.renderer.shadowMap.autoUpdate = q === 'high';
    TroopRig.shadows = q === 'high';
    this.pr = Math.min(devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
    this.renderer.setPixelRatio(this.pr);
    this.world = new World(this.renderer, q);
    this.post = q === 'high' && this.data.settings.post !== false && this.renderer.capabilities.isWebGL2 ? new Post(this.renderer) : null;
    this.scene = this.world.scene;
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.3, 900);
    this.rig = new CameraRig(this.camera, this.canvas);
    this.audio = new Audio();
    this.audio.vol = this.data.settings.sound; this.audio.music = this.data.settings.music;
    this.view = new BaseView(this.world, this.audio);
    this.troops = new TroopView(this.scene, this.view.bars);
    this.mode = 'title';
    this.t = 0; this.last = performance.now();
    this.speed = 1;
    this.chips = new Map();
    this.buildMask();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.rig.onTap = (x, y) => this.tap(x, y);
    this.rig.dragHook = (x, y) => this.dragStart(x, y);
    this.rig.onDragMove = (x, y) => this.dragMove(x, y);
    this.rig.onDragEnd = (x, y, moved) => this.dragEnd(x, y, moved);
    this.bindUI();
    setLang(this.data.settings.lang || 'en');
    this.thumbs = {};
    this.renderer.setAnimationLoop(() => this.frame());
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 58 : 42;
    this.camera.updateProjectionMatrix();
    if (this.post) this.post.setSize(w, h, this.pr);
    for (const p of [this.view.fx, this.view.smoke]) p.mat.uniforms.uScale.value = h * this.pr * 0.9;
    this.world.pointScale = h * this.pr * 0.9;
    if (this.world.weather) this.world.weather.material.uniforms.uScale.value = this.world.pointScale;
  }

  // ------------------------------------------------------------ boot
  async boot() {
    $('loadText').textContent = 'Carving the island…';
    await new Promise((r) => setTimeout(r, 30));
    this.makeThumbs();
    this.view.setBase(this.homeRecords(), { clan: this.data.clan?.color || 0 }); this.shadowTick = 0;
    this.rig.set(0, 2, Math.PI / 4, 0.62, 30, true);
    $('loading').classList.add('hidden');
    $('title').classList.remove('hidden');
    if (!this.data.named) $('nameBox').classList.remove('hidden');
    this.titleSpin = true;
  }
  begin() {
    this.audio.start();
    if (!this.data.named) {
      const n = $('nameIn').value.trim();
      if (n) this.data.name = n;
      this.data.named = true;
      St.save();
    }
    $('title').classList.add('hidden');
    this.titleSpin = false;
    this.enterHome();
    if (!this.data.welcomed && !this.data.tutDone) this.homeTutorial();
    else if (!this.data.welcomed) this.welcome();
    this.checkRaid();
    this.netStart();
    const wk = Prog.weeklyLeague();
    if (wk) setTimeout(() => this.toast(`Weekly ${wk.league} league reward: +${wk.shards} Chrono Shards`, 'good'), 1500);
  }

  // thumbnails of every building and troop for the menus
  makeThumbs() {
    const size = 160;
    const rt = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xfff0e0, 0x6a5a8a, 1.6));
    const sun = new THREE.DirectionalLight(0xffe0c0, 2.4); sun.position.set(-3, 6, 4); sc.add(sun);
    sc.environment = this.scene.environment;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const px = new Uint8Array(size * size * 4);
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const ctx = cv.getContext('2d');
    const shoot = (obj, h, dist) => {
      sc.add(obj);
      cam.position.set(dist * 0.75, h * 0.55 + dist * 0.55, dist * 0.9);
      cam.lookAt(0, h * 0.42, 0);
      this.renderer.setRenderTarget(rt);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.clear();
      this.renderer.render(sc, cam);
      this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
      this.renderer.setRenderTarget(null);
      const img = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
      ctx.putImageData(img, 0, 0);
      sc.remove(obj);
      return cv.toDataURL();
    };
    for (const type of Object.keys(BUILDINGS)) {
      if (type === 'wall') {
        const g = new THREE.Group();
        const m = buildingModel('hut', 1); // placeholder group for wall thumb
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.9, 0.56), new THREE.MeshStandardMaterial({ color: 0xe8cfa0 }));
        w.position.y = 0.45; g.add(w);
        for (const dx of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.76, 0.44), new THREE.MeshStandardMaterial({ color: 0xc9a874 })); b.position.set(dx * 0.6, 0.38, 0); g.add(b); }
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), new THREE.MeshBasicMaterial({ color: 0x7ff6ea })); l.position.y = 0.93; g.add(l);
        this.thumbs[type] = shoot(g, 1, 2.6);
        continue;
      }
      const g = buildingModel(type, type === 'core' ? 1 : 2, this.data.clan?.color || 0);
      const s = BUILDINGS[type].size;
      this.thumbs[type] = shoot(g, g.userData.height, s * 1.5 + 1.5);
    }
    for (const type of [...Object.keys(TROOPS), ...Object.keys(HEROES)]) {
      const U = TROOPS[type] || HEROES[type];
      const rig = new TroopRig(sc, type, U.color, 1);
      rig.begin(); rig.push(0, U.air ? 0.3 : 0, 0, 0.5, 0, 0, 0.4, 1); rig.end();
      const g = new THREE.Group();
      const h = type === 'colossus' || type === 'ram' ? 1.6 : HEROES[type] ? 1.4 : U.air ? 0.6 : type === 'wisp' ? 0.5 : 0.95;
      this.thumbs['t_' + type] = shoot(g, h, h * 1.7 + 0.4);
      rig.dispose(sc);
    }
    rt.dispose();
  }

  // ------------------------------------------------------------ home
  homeRecords() { return this.data.base.map((b) => ({ type: b.type, lvl: Math.max(1, b.lvl), x: b.x, z: b.z })); }
  enterHome() {
    this.mode = 'home';
    this.sim = null; this.rec = null;
    this.speed = 1;
    this.troops.clear();
    this.view.battle = false;
    this.view.setBase(this.homeRecords(), { clan: this.data.clan?.color || 0 }); this.shadowTick = 0;
    this.scaffold();
    this.world.setBiome(this.homeSky());
    this.audio.setTheme('home');
    this.paused = false; this.cineSpin = false;
    $('scene').classList.add('hidden');
    this.mask.visible = false;
    this.world.grid.material.uniforms.uAlpha.value = 0;
    this.world.grid.material.uniforms.uR.value = St.islandRadius();
    this.showBoundary(true);
    this.rig.orbit = false; this.rig.follow = null; this.rig.pov = null;
    this.rig.minPitch = 0.45; this.rig.maxPitch = 1.35;
    this.rig.set(0, 2, Math.PI / 4, 0.85, 34);
    for (const id of ['battle', 'replay', 'modal']) $(id).classList.add('hidden');
    $('home').classList.remove('hidden');
    this.selected = null; this.placing = null; this.moving = null;
    this.hideSel();
    this.refreshHud(true);
  }
  scaffold() {
    for (const it of this.view.items) {
      const b = this.data.base[it.i];
      if (!b?.upg) continue;
      const s = it.size, h = it.group.userData.height * 0.75;
      const g = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), wood); p.position.set(dx * (s / 2 - 0.15), h / 2, dz * (s / 2 - 0.15)); g.add(p); }
      for (const y of [h * 0.45, h * 0.9]) for (const [rx, rz, w, d] of [[0, -1, s - 0.2, 0.12], [0, 1, s - 0.2, 0.12], [-1, 0, 0.12, s - 0.2], [1, 0, 0.12, s - 0.2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), wood); p.position.set(rx * (s / 2 - 0.15), y, rz * (s / 2 - 0.15)); g.add(p); }
      if (b.upg.building) it.group.children.forEach((c) => { if (c.isMesh || c.isGroup) c.scale.y = 0.55; });
      it.group.add(g);
    }
  }
  // the part of the island you can build on grows with the Aeon Core
  showBoundary(on) {
    if (!this.boundary) {
      this.boundary = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 128), new THREE.MeshBasicMaterial({ color: 0xffe7a3, transparent: true, opacity: 0.35, depthWrite: false }));
      this.boundary.rotation.x = -Math.PI / 2; this.boundary.position.y = 0.05;
      this.scene.add(this.boundary);
    }
    this.boundary.visible = on;
    this.boundary.scale.setScalar(St.islandRadius());
  }
  rebuildHome() {
    const keepSel = this.selected?.id;
    this.view.setBase(this.homeRecords(), { clan: this.data.clan?.color || 0 }); this.shadowTick = 0;
    this.scaffold();
    for (const [, c] of this.chips) c.remove();
    this.chips.clear();
    if (keepSel) { this.selected = this.data.base.find((b) => b.id === keepSel) || null; if (this.selected) this.showSel(this.selected); }
  }
  pickBuilding(x, y) {
    const g = this.rig.ground(x, y);
    if (!g) return null;
    const tx = Math.floor(g.x - OFF), tz = Math.floor(g.z - OFF);
    for (const b of this.data.base) {
      const s = BUILDINGS[b.type].size;
      if (tx >= b.x && tx < b.x + s && tz >= b.z && tz < b.z + s) return b;
    }
    // tall buildings: also try a ray against the meshes
    const ray = this.rig.ray(x, y);
    const hits = ray.intersectObjects(this.view.items.map((i) => i.group), true);
    if (hits.length) {
      let o = hits[0].object; while (o.parent && !this.view.items.find((i) => i.group === o)) o = o.parent;
      const it = this.view.items.find((i) => i.group === o);
      if (it) return this.data.base[it.i];
    }
    return null;
  }
  tap(x, y) {
    if (this.mode === 'home') return this.homeTap(x, y);
    if (this.mode === 'battle') return this.battleTap(x, y);
    if (this.mode === 'replay') return this.replayTap(x, y);
  }
  homeTap(x, y) {
    if (this.editing) return this.editTap(x, y);
    if (this.placing) { const g = this.rig.ground(x, y); if (g) this.movePlacing(g); return; }
    // collect bubbles first
    const b = this.pickBuilding(x, y);
    if (b && (b.type === 'mine' || b.type === 'well') && St.ready(b) >= 1 && !b.upg) { this.collect(b); if (this.selected !== b) { this.select(b); } return; }
    if (b) this.select(b); else { this.selected = null; this.hideSel(); }
  }
  select(b) {
    this.selected = b;
    this.audio.click();
    this.showSel(b);
  }
  hideSel() { $('sel').classList.add('hidden'); this.setRange(null); }
  showSel(b) {
    const d = BUILDINGS[b.type];
    $('sel').classList.remove('hidden');
    $('selName').textContent = d.name;
    $('selLvl').textContent = b.lvl > 0 ? `Level ${b.lvl}` : 'Under construction';
    const btns = [];
    btns.push(`<button class="act" data-a="info">${ico('#i-info')}Info</button>`);
    if (b.upg) {
      const left = (b.upg.end - Date.now()) / 1000;
      btns.push(`<button class="act teal" data-a="finish">${ico('#i-clock')}Finish<span class="cost">${ico('shard')}${St.shardsFor(left)}</span></button>`);
    } else if (b.type !== 'hut') {
      const next = b.lvl + 1;
      if (next <= d.hp.length) {
        const c = St.costOf(b.type, next);
        const why = St.canUpgrade(b);
        btns.push(`<button class="act gold ${why ? 'off' : ''}" data-a="upgrade">${ico('#i-up')}Upgrade<span class="cost">${ico(c.k)}${fmt(c.n)}</span></button>`);
      }
    }
    if ((b.type === 'mine' || b.type === 'well') && !b.upg) btns.push(`<button class="act" data-a="collect">${ico(b.type === 'mine' ? 'sun' : 'aether')}Collect</button>`);
    if (b.type === 'gate' || b.type === 'camp') btns.push(`<button class="act" data-a="army">${ico('#i-army')}Train</button>`);
    if (b.type === 'lab' && b.lvl > 0) btns.push(`<button class="act teal" data-a="lab">${ico('#i-up')}Research</button>`);
    if (b.type === 'keep' && b.lvl > 0) btns.push(`<button class="act teal" data-a="keep">${ico('#i-clan')}Reinforce</button>`);
    if (BUILDINGS[b.type].cat === 'obstacle' && !b.upg) { const c = St.costOf(b.type, 1); btns.length = 0; btns.push(`<button class="act gold" data-a="clear">${ico('#i-hammer')}Clear<span class="cost">${ico(c.k)}${fmt(c.n)}</span></button>`); }
    if (b.type === 'core') btns.push(`<button class="act" data-a="clan">${ico('#i-clan')}Clan</button>`);
    btns.push(`<button class="act" data-a="move">${ico('#i-move')}Move</button>`);
    $('selBtns').innerHTML = btns.join('');
    this.updateSelStatus();
    this.setRange(b);
  }
  updateSelStatus() {
    const b = this.selected;
    if (!b) return;
    let s = '';
    if (b.upg) s = `${ico('#i-clock')} ${b.upg.building ? 'Building' : 'Upgrading to ' + b.upg.to} — ${fmtT((b.upg.end - Date.now()) / 1000)}`;
    else if (b.type === 'mine' || b.type === 'well') s = `${ico(b.type === 'mine' ? 'sun' : 'aether')} ${fmt(St.ready(b))} / ${fmt(stat(BUILDINGS[b.type].cap, b.lvl))} ready`;
    else if (BUILDINGS[b.type].cat === 'defence') s = `${Math.round(stat(BUILDINGS[b.type].dmg, b.lvl) / BUILDINGS[b.type].rate)} dmg/s · range ${BUILDINGS[b.type].range} · ${BUILDINGS[b.type].air && BUILDINGS[b.type].ground ? 'ground & air' : BUILDINGS[b.type].air ? 'air only' : 'ground only'}`;
    else if (b.type === 'core') s = `Stores ${fmt(stat(BUILDINGS.core.store, b.lvl))} of each resource`;
    else if (b.type === 'vault' || b.type === 'tank') s = `Holds ${fmt(stat(BUILDINGS[b.type].store, b.lvl))}`;
    else if (b.type === 'camp') s = `Army room +${stat(BUILDINGS.camp.housing, b.lvl)}`;
    $('selStatus').innerHTML = s;
  }
  setRange(b) {
    if (!this.rangeRing) {
      this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
      this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.position.y = 0.07;
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false }));
      this.rangeRing.add(fill);
      this.scene.add(this.rangeRing);
    }
    const d = b && BUILDINGS[b.type];
    if (!d || !d.range) { this.rangeRing.visible = false; return; }
    this.rangeRing.visible = true;
    this.rangeRing.scale.setScalar(d.range + d.size * 0.35);
    this.rangeRing.position.x = b.x + d.size / 2 + OFF; this.rangeRing.position.z = b.z + d.size / 2 + OFF;
  }
  selAction(a) {
    const b = this.selected;
    if (!b) return;
    this.audio.click();
    if (a === 'info') return this.infoModal(b);
    if (a === 'upgrade') {
      const why = St.canUpgrade(b);
      if (why) { this.toast(why, 'err'); this.audio.error(); return; }
      this.confirmUpgrade(b);
      return;
    }
    if (a === 'finish') { if (St.finishNow(b)) { this.audio.upgrade(); this.toast(`${BUILDINGS[b.type].name} finished!`, 'good'); St.save(); this.rebuildHome(); } else { this.toast('Not enough Chrono Shards', 'err'); this.audio.error(); } return; }
    if (a === 'collect') return this.collect(b);
    if (a === 'army') return this.armyModal();
    if (a === 'lab') return this.labModal();
    if (a === 'keep') return this.keepModal();
    if (a === 'clear') { const e = St.clearObstacle(b); if (e) { this.toast(e, 'err'); this.audio.error(); } else { this.audio.build(); St.save(); this.rebuildHome(); this.hideSel(); } return; }
    if (a === 'clan') return this.clanModal();
    if (a === 'move') { this.moving = b; this.startPlacing(b.type, b); }
  }
  confirmUpgrade(b) {
    const next = b.lvl + 1, d = BUILDINGS[b.type], c = St.costOf(b.type, next);
    let extra = '';
    if (b.type === 'core') extra = `<p class="desc">Unlocks: <b style="color:var(--gold2)">${CORE_UNLOCK_TEXT[b.lvl]}</b></p>`;
    const rows = [['Health', `${stat(d.hp, b.lvl)} → <b>${stat(d.hp, next)}</b>`]];
    if (d.dmg) rows.push(['Damage', `${stat(d.dmg, b.lvl)} → <b>${stat(d.dmg, next)}</b>`]);
    if (d.rate && d.cap) rows.push(['Per hour', `${stat(d.rate, b.lvl) * 6} → <b>${stat(d.rate, next) * 6}</b>`]);
    if (d.store) rows.push(['Storage', `${fmt(stat(d.store, b.lvl))} → <b>${fmt(stat(d.store, next))}</b>`]);
    if (d.housing) rows.push(['Army room', `${stat(d.housing, b.lvl)} → <b>${stat(d.housing, next)}</b>`]);
    rows.push(['Time', fmtT(St.timeOf(b.type, next)) || 'instant']);
    this.modal(`Upgrade to level ${next}`, `<div class="split"><div style="text-align:center"><img src="${this.thumbs[b.type]}" style="width:190px"></div><div><h3 style="margin:4px 0;font-family:Cinzel">${d.name}</h3>${extra}<div class="kv">${rows.map(([k, v]) => `<span>${k}</span><div>${v}</div>`).join('')}</div>
      <div class="btns" style="justify-content:flex-start"><button class="pillbtn gold" id="doUp">${ico(c.k)} ${fmt(c.n)} · Upgrade</button></div></div></div>`);
    $('doUp').onclick = () => {
      if (St.upgrade(b)) { Prog.track('upgrade'); this.audio.build(); St.save(); this.closeModal(); this.rebuildHome(); this.toast(b.upg ? `Builders started on the ${d.name}` : `${d.name} upgraded!`, 'good'); this.refreshHud(true); }
    };
  }
  collect(b) {
    const got = St.collect(b);
    const key = b.type === 'mine' ? 'sun' : 'aether';
    if (got > 0) {
      Prog.track('collect', got);
      this.audio.coin();
      this.floatText(b, `+${fmt(got)}`, key);
      $(key === 'sun' ? 'rSun' : 'rAe').classList.add('bump');
      setTimeout(() => $(key === 'sun' ? 'rSun' : 'rAe').classList.remove('bump'), 400);
    } else if (St.ready(b) >= 1) this.toast(`${key === 'sun' ? 'Sunstone' : 'Aether'} storage is full — build or upgrade storage`, 'err');
    St.save();
    this.refreshHud(true);
  }
  floatText(b, txt, key) {
    const p = this.screenOf(b.x + BUILDINGS[b.type].size / 2 + OFF, 2.5, b.z + BUILDINGS[b.type].size / 2 + OFF);
    if (!p) return;
    const el = document.createElement('div');
    el.className = 'float'; el.innerHTML = `${ico(key)}${txt}`;
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.style.color = key === 'sun' ? '#ffe7a3' : '#e3cfff';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }
  screenOf(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    if (v.z > 1) return null;
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }

  // ---- placing / moving buildings
  startPlacing(type, existing) {
    this.closeModal();
    this.hideSel();
    const lvl = existing ? Math.max(1, existing.lvl) : 1;
    this.placing = { type, ghost: buildingModel(type, lvl, this.data.clan?.color || 0), x: existing ? existing.x : 18, z: existing ? existing.z : 18, existing };
    const size = BUILDINGS[type].size;
    if (!existing) {
      // find a free spot near the middle of the view
      const t = this.rig.target;
      let best = null;
      for (let r = 0; r < 18 && !best; r++) for (let a = 0; a < 16 && !best; a++) {
        const x = Math.round(t.x - OFF + Math.cos(a / 16 * 6.28) * r - size / 2), z = Math.round(t.z - OFF + Math.sin(a / 16 * 6.28) * r - size / 2);
        if (St.fitsHome(type, x, z)) best = [x, z];
      }
      if (best) [this.placing.x, this.placing.z] = best;
    } else {
      const it = this.view.items.find((i) => i.i === this.data.base.indexOf(existing));
      if (it) it.group.visible = false;
    }
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: 0x7fe08a, transparent: true, opacity: 0.45, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.06;
    this.placing.pad = pad;
    this.placing.ghost.add(pad);
    this.placing.ghost.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.scene.add(this.placing.ghost);
    this.world.grid.material.uniforms.uAlpha.value = 1;
    $('placeBar').classList.remove('hidden');
    this.updatePlacing();
  }
  updatePlacing() {
    const p = this.placing;
    const size = BUILDINGS[p.type].size;
    p.ghost.position.set(p.x + size / 2 + OFF, 0.05, p.z + size / 2 + OFF);
    const ignore = p.existing ? this.data.base.indexOf(p.existing) : -1;
    p.ok = St.fitsHome(p.type, p.x, p.z, ignore);
    p.pad.material.color.set(p.ok ? 0x7fe08a : 0xff6a5a);
  }
  movePlacing(g) {
    const size = BUILDINGS[this.placing.type].size;
    this.placing.x = Math.round(g.x - OFF - size / 2);
    this.placing.z = Math.round(g.z - OFF - size / 2);
    this.updatePlacing();
  }
  finishPlacing(ok) {
    const p = this.placing;
    if (!p) return;
    this.scene.remove(p.ghost);
    this.placing = null;
    $('placeBar').classList.add('hidden');
    this.world.grid.material.uniforms.uAlpha.value = 0;
    if (ok && p.ok) {
      if (p.existing) { p.existing.x = p.x; p.existing.z = p.z; this.audio.build(); }
      else {
        const b = St.place(p.type, p.x, p.z);
        if (!b) { this.toast(St.canPlace(p.type) || 'Cannot build there', 'err'); this.audio.error(); }
        else { this.audio.build(); if (p.type === 'wall' && St.canPlace('wall') === null) { St.save(); this.rebuildHome(); this.startPlacing('wall'); this.placing.x = p.x + 1; this.placing.z = p.z; this.updatePlacing(); this.refreshHud(true); return; } }
      }
      St.save();
    } else if (ok && !p.ok) { this.toast("It doesn't fit there", 'err'); this.audio.error(); this.placing = p; $('placeBar').classList.remove('hidden'); this.scene.add(p.ghost); this.world.grid.material.uniforms.uAlpha.value = 1; return; }
    this.moving = null;
    this.rebuildHome();
    this.refreshHud(true);
  }
  dragStart(x, y) {
    if (this.mode === 'home' && this.editing) return this.editDragStart(x, y);
    if (this.mode === 'home' && this.placing) {
      const g = this.rig.ground(x, y);
      if (!g) return false;
      const p = this.placing, s = BUILDINGS[p.type].size;
      const tx = g.x - OFF, tz = g.z - OFF;
      if (tx >= p.x - 1 && tx <= p.x + s + 1 && tz >= p.z - 1 && tz <= p.z + s + 1) { this.dragOff = [p.x - tx, p.z - tz]; return true; }
      return false;
    }
    if (this.mode === 'battle' && this.card && this.card.k === 'troop') {
      const g = this.rig.ground(x, y);
      if (g && canDeploy(this.sim, g.x - OFF, g.z - OFF)) { this.dragDeployAt = null; this.deployAt(g); return true; }
    }
    return false;
  }
  dragMove(x, y) {
    if (this.editing) return this.editDragMove(x, y);
    const g = this.rig.ground(x, y);
    if (!g) return;
    if (this.mode === 'home' && this.placing) {
      this.placing.x = Math.round(g.x - OFF + this.dragOff[0]);
      this.placing.z = Math.round(g.z - OFF + this.dragOff[1]);
      this.updatePlacing();
    } else if (this.mode === 'battle' && this.card) {
      // paint troops along the finger
      if (!this.dragDeployAt || g.distanceTo(this.dragDeployAt) > 0.7) this.deployAt(g, true);
    }
  }
  dragEnd() { this.dragDeployAt = null; if (this.editing) this.editDragEnd(); }

  // ------------------------------------------------------------ HUD
  refreshHud(force) {
    const d = this.data;
    const now = performance.now();
    if (!force && now - (this._hudT || 0) < 250) return;
    this._hudT = now;
    for (const [id, k] of [['rSun', 'sun'], ['rAe', 'aether'], ['rSh', 'shard']]) {
      const el = $(id);
      el.querySelector('b').textContent = fmt(d.res[k]);
      const em = el.querySelector('em');
      if (em) { const c = St.capacity(k); em.style.width = Math.min(100, (d.res[k] / c) * 100) + '%'; el.classList.toggle('full', d.res[k] >= c); }
    }
    $('bCount').textContent = `${St.builders() - St.busyBuilders()}/${St.builders()}`;
    $('pName').textContent = d.name;
    $('pLvl').textContent = St.playerLevel();
    $('pTro').textContent = d.trophies;
    const lg = league(d.trophies);
    $('pLeague').textContent = lg.name; $('pLeague').style.color = lg.color;
    $('pClan').textContent = d.clan ? `${EMBLEMS[d.clan.emblem]} ${d.clan.name}` : '';
    const q = d.queue.length;
    $('armyBadge').classList.toggle('hidden', !q); $('armyBadge').textContent = q;
    const qn = Prog.attentionCount();
    $('questBadge').classList.toggle('hidden', !qn); $('questBadge').textContent = qn;
    const sh = Prog.shieldLeft();
    $('shieldPill').classList.toggle('hidden', !sh || this.mode !== 'home'); if (sh) $('shieldT').textContent = 'Shield ' + fmtT(sh / 1000);
    const unseen = d.log.filter((l) => !l.seen).length;
    $('logBadge').classList.toggle('hidden', !unseen); $('logBadge').textContent = unseen;
    if (this.selected) this.updateSelStatus();
  }
  // floating timers over buildings being built, and collect bubbles
  updateChips() {
    const seen = new Set();
    if (this.mode === 'home' && !this.placing) {
      for (const b of this.data.base) {
        const s = BUILDINGS[b.type].size;
        let html = null, cls = 'timerchip';
        if (b.upg) html = `${ico('#i-hammer')}${fmtT((b.upg.end - Date.now()) / 1000)}`;
        else if ((b.type === 'mine' || b.type === 'well') && St.ready(b) >= stat(BUILDINGS[b.type].cap, b.lvl) * 0.15) { html = ico(b.type === 'mine' ? 'sun' : 'aether'); cls = 'collect'; }
        if (!html) continue;
        const p = this.screenOf(b.x + s / 2 + OFF, (this.view.items.find((i) => i.i === this.data.base.indexOf(b))?.group.userData.height || 2) + 0.8, b.z + s / 2 + OFF);
        if (!p) continue;
        let el = this.chips.get(b.id);
        if (!el || el.className !== cls) {
          el?.remove();
          el = document.createElement('div'); el.className = cls;
          if (cls === 'collect') { el.style.pointerEvents = 'auto'; el.onpointerdown = (e) => { e.stopPropagation(); this.collect(b); }; }
          document.body.appendChild(el); this.chips.set(b.id, el);
        }
        if (el._h !== html) { el.innerHTML = html; el._h = html; }
        el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
        seen.add(b.id);
      }
    }
    for (const [id, el] of this.chips) if (!seen.has(id)) { el.remove(); this.chips.delete(id); }
  }

  // ------------------------------------------------------------ modals
  modal(title, html) {
    $('mTitle').textContent = title;
    $('mBody').innerHTML = html;
    $('modal').classList.remove('hidden');
    this.audio.open();
  }
  closeModal() { $('modal').classList.add('hidden'); this.modalKind = null; }
  toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind; el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(() => el.remove(), 2700);
  }
  // ------------------------------------------------------------ tutorial (learn by playing)
  spot(target, text, opts = {}) {
    const el = $('spot');
    el.classList.remove('hidden');
    el.classList.toggle('nohole', !target);
    el.classList.toggle('low', !!opts.low);
    el.querySelector('p').textContent = text;
    const place = () => {
      if (!this.spotTarget) return;
      let r = null;
      if (typeof this.spotTarget === 'function') r = this.spotTarget();
      else { const e = typeof this.spotTarget === 'string' ? document.querySelector(this.spotTarget) : this.spotTarget; if (e && e.offsetParent !== null) r = e.getBoundingClientRect(); }
      const hole = el.querySelector('.hole'), f = el.querySelector('.finger');
      if (!r) { hole.style.width = '0px'; f.style.display = 'none'; return; }
      const pad = 8;
      Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      f.style.display = ''; f.style.left = r.left + r.width / 2 - 14 + 'px'; f.style.top = r.top + r.height + 2 + 'px';
    };
    this.spotTarget = target;
    this.spotPlace = place;
    place();
  }
  spotOff() { $('spot').classList.add('hidden'); this.spotTarget = null; this.spotPlace = null; }
  runSteps(steps, done) {
    let i = 0;
    const go = () => {
      if (i >= steps.length) { this.spotOff(); this.tutCheck = null; done?.(); return; }
      const st = steps[i];
      st.enter?.();
      this.spot(st.target, st.text, st);
      this.tutCheck = () => { if (st.check()) { i++; this.audio.tone(880, 0.12, 'triangle', 0.08); go(); } };
    };
    $('spotSkip').onclick = () => { this.data.tutDone = true; this.data.welcomed = true; St.save(); this.spotOff(); this.tutCheck = null; };
    go();
  }
  homeTutorial() {
    const d = this.data;
    const mine = d.base.find((b) => b.type === 'mine');
    this.playScene([
      ['sela', 'So you are the one who sees time from the outside. Welcome to your island, Chronarch.'],
      ['sela', 'A citadel needs Sunstone and Aether. Let me show you how to gather them, build, and fight.'],
    ], () => {
      mine.stored = 400; mine.last = Date.now();
      const sun0 = d.res.sun, n0 = d.base.length, q0 = St.armySpace() + St.queueSpace();
      const screenOfB = (b) => () => { const sz = BUILDINGS[b.type].size; const p = this.screenOf(b.x + sz / 2 + OFF, 1.2, b.z + sz / 2 + OFF); return p ? { left: p.x - 40, top: p.y - 60, width: 80, height: 80 } : null; };
      this.runSteps([
        { target: screenOfB(mine), text: 'Your Sunstone Mine has filled up. Tap it to collect.', check: () => d.res.sun > sun0 },
        { target: '#btnShop', text: 'Now let\'s build. Tap Build.', check: () => this.modalKind === 'shop' },
        { target: '[data-tab="wall"]', text: 'Open Walls. Walls slow down raiders.', check: () => !!document.querySelector('[data-build="wall"]') },
        { target: '[data-build="wall"]', text: 'Tap the Phase Wall to place it.', check: () => !!this.placing },
        { target: '#placeOk', text: 'Drag it where you like, then tap the tick.', check: () => d.base.length > n0 },
        { target: '#btnArmy', text: 'Every Chronarch needs an army. Open Army.', check: () => this.modalKind === 'army', enter: () => this.finishPlacing?.(false) },
        { target: '[data-train="sentinel"]', text: 'Summon a Sentinel. Troops take a few seconds to arrive through the Rift.', check: () => St.armySpace() + St.queueSpace() > q0 },
        { target: '#mClose', text: 'Good. Close this, and let\'s go to war.', check: () => $('modal').classList.contains('hidden') },
        { target: '#btnAttack', text: 'Tap Attack, then start The Shattered Path.', check: () => this.mode === 'battle' || !!document.getElementById('goCamp') },
        { target: '#goCamp', text: 'The story begins here.', check: () => this.mode === 'battle' || !!document.querySelector('.isl') },
        { target: '.isl.next', text: 'Island 1: Ember Landing.', check: () => this.mode === 'battle' || !!document.getElementById('goC') },
        { target: '#goC', text: 'Attack!', check: () => this.mode === 'battle' },
      ], () => {});
    });
  }
  tutorialBattle() {
    const s = this.sim;
    let speed0 = this.speed;
    const start = this.t;
    this.runSteps([
      { target: null, text: 'This is the scouting time. Drag one finger to pan, pinch to zoom, twist two fingers to orbit around the island.', check: () => this.t - start > 6 || this.rig.pointers.size > 0, low: true },
      { target: '#tray .card', text: 'Pick a troop, then tap or drag on the grass outside the red zone.', check: () => s.deployedAny, low: true },
      { target: '#speedSeg [data-s="0.25"]', text: 'Now the Chrono Lens. Tap ¼× to slow time and watch the defences reload.', check: () => this.speed !== speed0, low: true },
      { target: '#speedSeg [data-s="1"]', text: 'Back to normal time. Send in the rest of your army!', check: () => this.speed === 1 || s.ended, low: true },
    ], () => {
      this.whenResult = () => this.runSteps([
        { target: '#rWatch', text: 'Every battle is recorded. Open the Timeline to relive it from any angle.', check: () => this.mode === 'replay' || this.mode === 'home' },
        { target: '#rSlider', text: 'Drag the timeline back and forth. Buildings come back when you rewind.', check: () => this.mode !== 'replay' || this.scrubbed, enter: () => (this.scrubbed = false) },
        { target: '#rExit', text: 'That is the 4th dimension. Tap Done when you are ready.', check: () => this.mode === 'home' },
      ], () => { this.data.tutDone = true; this.data.welcomed = true; St.save(); this.toast('Tutorial complete! +50 Chrono Shards', 'good'); this.data.res.shard += 50; this.refreshHud(true); });
    });
  }
  welcome() {
    this.modal('Welcome, ' + this.data.name, `<p class="desc" style="font-size:17px">The old world shattered into floating Shards. Clans raid each other for <b style="color:#ffe7a3">Sunstone</b> and <b style="color:#e3cfff">Aether</b>. You are a <b>Chronarch</b>. You see every battle from outside time.</p>
      <div class="kv" style="font-size:16px"><span>Build</span><div>Tap <b>Build</b> to add defences, mines and walls. Tap a building to upgrade it.</div>
      <span>Train</span><div>Open <b>Army</b> to summon troops and Chrono Powers.</div>
      <span>Attack</span><div>Start with <b>The Shattered Path</b> campaign. Drag one finger to pan, pinch to zoom, twist with two fingers to orbit, and tilt by sliding two fingers up or down.</div>
      <span>Time</span><div>In battle, the <b>Chrono Lens</b> slows time. After a fight, the <b>Timeline</b> lets you rewind and rewatch from any angle.</div></div>
      <div class="btns"><button class="cta" id="wOk">Let's begin</button></div>`);
    $('wOk').onclick = () => { this.data.welcomed = true; St.save(); this.closeModal(); };
  }
  infoModal(b) {
    const d = BUILDINGS[b.type];
    const rows = [['Level', b.lvl || 'building'], ['Health', stat(d.hp, Math.max(1, b.lvl))]];
    if (d.dmg) rows.push(['Damage per shot', stat(d.dmg, b.lvl)], ['Reload', d.rate + ' s'], ['Range', d.range + (d.min ? ` (blind under ${d.min})` : '')], ['Targets', d.air && d.ground ? 'Ground & air' : d.air ? 'Air' : 'Ground']);
    if (d.rate && d.cap) rows.push(['Production', `${stat(d.rate, b.lvl) * 6}/hour`], ['Capacity', fmt(stat(d.cap, b.lvl))]);
    if (d.store) rows.push(['Storage', fmt(stat(d.store, Math.max(1, b.lvl)))]);
    if (d.housing) rows.push(['Army room', stat(d.housing, b.lvl)]);
    let extra = '';
    if (d.hero) { const H = HEROES[d.hero]; rows.push(['Hero', `${H.name} ${H.title}`], ['Hero level', b.lvl], ['Hero health', stat(H.hp, b.lvl)], ['Hero damage', stat(H.dmg, b.lvl)]); extra = `<p class="desc"><b style="color:var(--gold2)">${H.ability.name}</b> — ${H.ability.desc}<br><b style="color:var(--teal)">${H.passive.name}</b> — ${H.passive.desc}</p>`; }
    if (d.cat === 'trap') { rows.push(['Hidden', 'Attackers cannot see it']); if (d.dmg) rows.push(['Damage', stat(d.dmg, b.lvl)]); if (d.launch) rows.push(['Flings up to', `${stat(d.launch, b.lvl)} army room`]); }
    this.modal(d.name, `<div class="split"><div style="text-align:center"><img src="${this.thumbs[b.type]}" style="width:200px"></div><div><p class="desc">${d.desc}</p>${extra}<div class="kv">${rows.map(([k, v]) => `<span>${k}</span><div>${v}</div>`).join('')}</div></div></div>`);
  }
  shopModal(tab = 'defence') {
    this.modalKind = 'shop';
    const cats = [['defence', 'Defences'], ['trap', 'Traps'], ['economy', 'Resources'], ['army', 'Army'], ['hero', 'Heroes'], ['wall', 'Walls']];
    const items = Object.entries(BUILDINGS).filter(([k, d]) => d.cat === tab && k !== 'core');
    const html = `<div class="tabs">${cats.map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="grid">${items.map(([k, d]) => {
        const why = St.canPlace(k);
        const c = k === 'hut' ? { n: St.hutCost(), k: 'shard' } : St.costOf(k, 1);
        const lock = why && (why.startsWith('Unlocks') || why.startsWith('Limit'));
        return `<button class="tile ${lock ? 'lock' : ''}" data-build="${k}"><img src="${this.thumbs[k]}"><b>${d.name}</b><div class="meta">${lock ? why : `Built ${St.count(k)}/${St.maxCount(k)} · ${fmtT(k === 'hut' ? 0 : St.timeOf(k, 1)) || 'instant'}`}</div><div class="cost">${ico(c.k)}${fmt(c.n)}</div></button>`;
      }).join('')}</div>`;
    this.modal('Build', html);
    $('mBody').querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { this.audio.click(); this.shopModal(b.dataset.tab); }));
    $('mBody').querySelectorAll('[data-build]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.build, why = St.canPlace(k);
      if (why) { this.toast(why, 'err'); this.audio.error(); return; }
      this.audio.click();
      this.startPlacing(k);
    }));
  }
  armyModal() {
    this.modalKind = 'army';
    const d = this.data;
    const cap = St.housing(), used = St.armySpace(), q = St.queueSpace();
    const gl = St.gateLevel();
    const qhtml = d.queue.map((x, i) => {
      const start = i === 0 ? x.end - TROOPS[x.type].time * 1000 : d.queue[i - 1].end;
      const f = Math.min(1, Math.max(0, (Date.now() - start) / (x.end - start)));
      return `<button class="qi" data-un="${i}"><img src="${this.thumbs['t_' + x.type]}"><div class="bar"><em style="width:${f * 100}%"></em></div></button>`;
    }).join('') || '<span class="sub" style="margin:auto">Tap a troop below to start summoning</span>';
    const left = d.queue.length ? (d.queue[d.queue.length - 1].end - Date.now()) / 1000 : 0;
    const troops = ARMY_TROOPS.map((k) => [k, TROOPS[k]]).map(([k, t]) => {
      const lock = t.gate > gl;
      return `<button class="tile ${lock ? 'lock' : ''}" data-train="${k}"><img src="${this.thumbs['t_' + k]}"><b>${t.name}</b><div class="meta">${lock ? `Rift Gate level ${t.gate}` : `Have ${d.army.troops[k] || 0} · room ${t.space} · Lv ${St.troopLvl(k)}`}</div><div class="cost">${ico('aether')}${t.cost}</div></button>`;
    }).join('');
    const ps = Object.values(d.army.powers).reduce((a, b) => a + b, 0);
    const powers = Object.entries(POWERS).map(([k, p]) => {
      const lock = p.core > St.coreLevel();
      const c = '#' + new THREE.Color(p.color).getHexString();
      return `<button class="tile ${lock ? 'lock' : ''}" data-power="${k}"><div style="width:64px;height:64px;margin:14px 0;border-radius:50%;color:${c};background:radial-gradient(circle at 35% 30%,#fff,${c} 60%);box-shadow:0 0 24px ${c}"></div><b>${p.name}</b><div class="meta">${lock ? `Aeon Core ${p.core}` : `Have ${d.army.powers[k] || 0}`}</div><div class="cost">${ico('aether')}${p.cost}</div></button>`;
    }).join('');
    this.modal('Army', `<div class="btns" style="justify-content:flex-start;margin:0 0 10px"><button class="pillbtn gold" id="openHeroes">♛ Hero Hall</button>${St.keepLevel() ? '<button class="pillbtn" id="openKeep">Clan Keep</button>' : ''}${St.labLevel() ? '<button class="pillbtn" id="openLab">Laboratory</button>' : ''}</div><div class="split" style="align-items:end"><div><b>Army room</b> <span class="sub" style="display:inline">${used} ready + ${q} summoning / ${cap}</span><div class="capbar"><em style="width:${Math.min(100, ((used + q) / Math.max(1, cap)) * 100)}%"></em></div></div>
      <div style="text-align:right">${d.queue.length ? `<button class="pillbtn gold" id="trainNow">${ico('shard')} ${St.shardsFor(left)} · Finish now</button>` : ''}</div></div>
      <div class="queue">${qhtml}</div>
      <div class="grid">${troops}</div>
      <h3 style="font-family:Cinzel;color:var(--violet);margin:16px 0 8px">Chrono Powers <span class="sub" style="display:inline">${ps}/${St.powerSlots()} slots · Laboratory upgrades them</span></h3>
      <div class="grid">${powers}</div>`);
    const body = $('mBody');
    body.querySelectorAll('[data-train]').forEach((b) => (b.onclick = () => { const e = St.train(b.dataset.train); if (e) { this.toast(e, 'err'); this.audio.error(); } else { Prog.track('train'); this.audio.click(); St.save(); this.armyModal(); this.refreshHud(true); } }));
    body.querySelectorAll('[data-un]').forEach((b) => (b.onclick = () => { St.untrain(+b.dataset.un); St.save(); this.armyModal(); }));
    body.querySelectorAll('[data-power]').forEach((b) => (b.onclick = () => { const e = St.buyPower(b.dataset.power); if (e) { this.toast(e, 'err'); this.audio.error(); } else { this.audio.power(b.dataset.power); St.save(); this.armyModal(); this.refreshHud(true); } }));
    $('openHeroes').onclick = () => this.heroHall();
    if ($('openKeep')) $('openKeep').onclick = () => this.keepModal();
    if ($('openLab')) $('openLab').onclick = () => this.labModal();
    if ($('trainNow')) $('trainNow').onclick = () => { if (St.trainNow()) { this.audio.upgrade(); St.save(); this.armyModal(); } else { this.toast('Not enough Chrono Shards', 'err'); } };
  }
  // ------------------------------------------------------------ quests, season, achievements
  questsModal(tab = 'daily') {
    this.modalKind = 'quests';
    const tabs = [['daily', 'Daily quests'], ['season', 'Season'], ['ach', 'Achievements']].map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('');
    let body = '';
    if (tab === 'daily') {
      const left = 86400000 - (Date.now() % 86400000);
      body = Prog.quests().map((q, i) => `<div class="qrow ${q.done ? 'done' : ''}"><div class="grow"><b>${q.def.text.replace('{n}', fmt(q.need))}</b><small class="sub">+${q.def.xp} season XP · ${ico(q.def.reward[1])} ${fmt(q.def.reward[0])}</small><div class="capbar"><em style="width:${(q.have / q.need) * 100}%"></em></div></div>
        ${q.claimed ? '<span class="sub">Claimed</span>' : `<button class="pillbtn ${q.done ? 'gold' : ''}" data-q="${i}" ${q.done ? '' : 'disabled'}>${q.done ? 'Claim' : `${fmt(q.have)}/${fmt(q.need)}`}</button>`}</div>`).join('') + `<p class="sub">New quests in ${fmtT(left / 1000)}</p>`;
    } else if (tab === 'season') {
      const st = Prog.season();
      body = `<div class="kv" style="margin-bottom:10px"><span>Tier</span><div><b>${st.tier}</b> / ${Prog.SEASON_TIERS.length}</div><span>Next tier</span><div><div class="capbar" style="margin:4px 0;max-width:300px"><em style="width:${st.need ? (st.into / st.need) * 100 : 100}%"></em></div>${st.into}/${st.need} XP</div><span>Season ends</span><div>${fmtT((st.ends - Date.now()) / 1000)}</div></div>
        <div class="season">${Prog.SEASON_TIERS.map((T, i) => { const got = i < st.tier, cl = st.claimed.includes(i); return `<button class="tier ${got ? 'got' : 'lock'} ${cl ? 'claimed' : ''}" data-s="${i}"><span class="n">${i + 1}</span>${ico(T.reward[1])}<b>${fmt(T.reward[0])}</b><small>${cl ? 'Claimed' : got ? 'Claim!' : T.xp + ' XP'}</small></button>`; }).join('')}</div>
        <p class="sub">Earn season XP from quests and battles. Every reward is free.</p>`;
    } else {
      body = Prog.ACHIEVEMENTS.map((a) => { const st = Prog.achievementState(a); const done = st.got >= a.tiers.length; return `<div class="qrow ${st.ready ? 'done' : ''}"><div class="grow"><b>${a.name} ${'★'.repeat(st.got)}${'☆'.repeat(a.tiers.length - st.got)}</b><small class="sub">${a.text}: ${fmt(st.have)}${done ? '' : ' / ' + fmt(st.next)}</small>${done ? '' : `<div class="capbar"><em style="width:${Math.min(100, (st.have / st.next) * 100)}%"></em></div>`}</div>${done ? '<span class="sub">Complete</span>' : `<button class="pillbtn ${st.ready ? 'gold' : ''}" data-a="${a.id}" ${st.ready ? '' : 'disabled'}>${ico('shard')} ${st.reward}</button>`}</div>`; }).join('');
    }
    this.modal('Quests', `<div class="tabs">${tabs}</div>${body}`);
    const B = $('mBody');
    B.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { this.audio.click(); this.questsModal(b.dataset.tab); }));
    B.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { if (Prog.claimQuest(+b.dataset.q)) { this.audio.coin(); this.questsModal('daily'); this.refreshHud(true); } }));
    B.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { if (Prog.claimSeason(+b.dataset.s)) { this.audio.upgrade(); this.questsModal('season'); this.refreshHud(true); } }));
    B.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => { const a = Prog.ACHIEVEMENTS.find((x) => x.id === b.dataset.a); if (Prog.claimAchievement(a)) { this.audio.upgrade(); this.questsModal('ach'); this.refreshHud(true); } }));
  }
  profileModal(tab = 'me') {
    const d = this.data, lg = league(d.trophies);
    const tabs = [['me', 'Profile'], ['lb', 'Leaderboard'], ['lg', 'Leagues']].map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('');
    let body = '';
    if (tab === 'me') {
      const lvl = St.playerLevel(), xpNow = d.xp - 30 * (lvl - 1) ** 2, xpNext = 30 * lvl ** 2 - 30 * (lvl - 1) ** 2;
      const stats = Prog.season() && (d.prog?.stats || {});
      body = `<div class="split"><div style="text-align:center"><div class="portrait" style="width:150px;margin:auto;transform:none;animation:none">${PORTRAITS.you}</div><h3 style="font-family:Cinzel;margin:10px 0 2px">${d.name}</h3><span class="sub" style="justify-content:center">${d.clan ? EMBLEMS[d.clan.emblem] + ' ' + d.clan.name : 'No clan yet'}</span></div>
        <div><div class="kv"><span>Level</span><div><b>${lvl}</b><div class="capbar" style="margin:4px 0;max-width:260px"><em style="width:${(xpNow / xpNext) * 100}%"></em></div></div>
        <span>League</span><div style="color:${lg.color}"><b>${lg.name}</b> · ${d.trophies} trophies</div><span>Aeon Core</span><div>${St.coreLevel()}</div>
        <span>Victories</span><div>${d.wins} of ${d.attacks} attacks</div><span>Story</span><div>★ ${Object.values(d.campaign).reduce((a, b) => a + b, 0)} / ${ISLANDS.length * 3}</div>
        <span>Destroyed</span><div>${fmt(d.destroyed)} buildings · ${fmt(stats.cores || 0)} Cores</div><span>Defences won</span><div>${stats.defended || 0}</div><span>Time Echoes</span><div>${stats.echoes || 0}</div></div></div></div>`;
    } else if (tab === 'lb' && Net.isOn()) {
      body = '<div id="netLb"><p class="sub">Loading the global board…</p></div>';
    } else if (tab === 'lb') {
      // offline leaderboard: rivals around you (online boards arrive with online play)
      const rows = [];
      for (let i = 0; i < 30; i++) { const id = findRival(St.coreLevel(), d.trophies, 5000 + i); rows.push({ name: id.name, clan: id.clan, t: Math.max(0, d.trophies + Math.round((15 - i) * 38 + Math.sin(i * 7) * 25)) }); }
      rows.push({ name: d.name, clan: d.clan?.name || '', t: d.trophies, me: true });
      rows.sort((a, b) => b.t - a.t);
      body = `<p class="sub">Chronarchs near your rank. Global boards arrive with online play.</p><div class="rowlist lb">${rows.map((r, i) => `<div class="row ${r.me ? 'me' : ''}"><span class="rank">${i + 1}</span><div class="grow"><b>${r.name}</b><small>${r.clan}</small></div><span style="color:${league(r.t).color}">${ico('#i-trophy')} ${r.t}</span></div>`).join('')}</div>`;
    } else {
      body = `<div class="rowlist">${LEAGUES.map(([t, n, c], i) => `<div class="row ${lg.name === n ? 'me' : ''}" style="${lg.name === n ? 'border-color:var(--gold)' : ''}"><b style="color:${c};width:90px">${n}</b><div class="grow"><small>From ${t} trophies</small></div><span>${ico('shard')} ${[5, 15, 30, 60, 100, 160, 250][i]} every week</span></div>`).join('')}</div>`;
    }
    this.modal('Chronarch', `<div class="tabs">${tabs}</div>${body}`);
    if ($('netLb')) this.netLeaderboard($('netLb'));
    $('mBody').querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { this.audio.click(); this.profileModal(b.dataset.tab); }));
  }
  heroHall() {
    const d = this.data, H = St.heroes();
    const html = Object.entries(HEROES).map(([k, h]) => {
      const altar = d.base.find((b) => b.type === h.altar);
      const lvl = altar ? altar.lvl : 0;
      return `<div class="hero-card ${altar ? '' : 'lock'}"><img src="${this.thumbs['t_' + k]}"><div><h3 style="font-family:Cinzel;margin:0">${h.name} <small class="sub" style="display:inline">${h.title}</small></h3>
        <div class="kv" style="margin:6px 0"><span>Level</span><div>${altar ? lvl + ' / ' + BUILDINGS[h.altar].hp.length : `Build the ${BUILDINGS[h.altar].name} (Aeon Core ${St.minCoreFor(h.altar, 1)})`}</div>${lvl ? `<span>Health</span><div>${stat(h.hp, lvl)}</div><span>Damage</span><div>${stat(h.dmg, lvl)}</div>` : ''}</div>
        <p class="desc" style="margin:4px 0"><b style="color:var(--gold2)">${h.ability.name}</b> — ${h.ability.desc}<br><b style="color:var(--teal)">${h.passive.name}</b> — ${h.passive.desc}</p>
        ${altar ? `<span class="sub">${H[k] ? 'Ready for battle · upgrade the altar to level up' : altar.upg ? 'Resting while the altar is upgraded' : ''}</span>` : ''}</div></div>`;
    }).join('');
    this.modal('Hero Hall', html);
  }

  // ------------------------------------------------------------ base editor
  enterEdit() {
    this.editing = true; this.editSel = new Set(); this.editUndo = []; this.editTool = 'move';
    document.body.classList.add('editing');
    $('editBar').classList.remove('hidden');
    this.hideSel(); this.selected = null;
    this.world.grid.material.uniforms.uAlpha.value = 1;
    this.hint('Tap buildings to select them, then drag to move. Use Wall line to draw walls.', 4000);
    this.editPads = new THREE.Group(); this.scene.add(this.editPads);
    this.refreshEditBar();
  }
  exitEdit() {
    this.editing = false; document.body.classList.remove('editing'); $('editBar').classList.add('hidden');
    this.world.grid.material.uniforms.uAlpha.value = 0;
    if (this.editPads) { this.scene.remove(this.editPads); this.editPads = null; }
    St.save(); this.rebuildHome();
  }
  refreshEditBar() {
    $('editBar').querySelectorAll('[data-e]').forEach((b) => {
      const e = b.dataset.e;
      if (e === 'line') b.classList.toggle('on', this.editTool === 'line');
      if (e[0] === 'l') b.classList.toggle('off', !(this.data.layouts || [])[+e[1] - 1]);
    });
    this.drawEditPads();
  }
  drawEditPads(preview) {
    if (!this.editPads) return;
    this.editPads.clear();
    const add = (x, z, sz, ok, color) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshBasicMaterial({ color: color || (ok ? 0xf2c14e : 0xff6a5a), transparent: true, opacity: 0.45, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x + sz / 2 + OFF, 0.07, z + sz / 2 + OFF); this.editPads.add(m); };
    if (preview) { for (const p of preview.items) add(p.x, p.z, p.size, preview.ok, p.color); return; }
    for (const b of this.data.base) if (this.editSel.has(b.id)) add(b.x, b.z, BUILDINGS[b.type].size, true);
  }
  editAction(e) {
    const d = this.data;
    this.audio.click();
    if (e === 'done') return this.exitEdit();
    if (e === 'line') { this.editTool = this.editTool === 'line' ? 'move' : 'line'; this.hint(this.editTool === 'line' ? 'Drag across the island to draw a line of walls.' : 'Move mode', 2200); return this.refreshEditBar(); }
    if (e === 'undo') {
      const u = this.editUndo.pop();
      if (!u) return this.toast('Nothing to undo', '');
      if (u.moves) for (const [id, [x, z]] of Object.entries(u.moves)) { const b = d.base.find((q) => q.id === +id); if (b) { b.x = x; b.z = z; } }
      if (u.added) { for (const id of u.added) { const i = d.base.findIndex((q) => q.id === id); if (i >= 0) d.base.splice(i, 1); } St.gain('sun', u.refund || 0); }
      this.rebuildHome(); return this.refreshEditBar();
    }
    const slot = +e[1] - 1;
    d.layouts = d.layouts || [null, null, null];
    if (e[0] === 's') { d.layouts[slot] = Object.fromEntries(d.base.filter((b) => BUILDINGS[b.type].cat !== 'obstacle').map((b) => [b.id, [b.x, b.z]])); St.save(); this.toast(`Layout ${slot + 1} saved`, 'good'); return this.refreshEditBar(); }
    if (e[0] === 'l') {
      const L = d.layouts[slot];
      if (!L) return this.toast('That slot is empty', 'err');
      const placed = d.base.filter((b) => BUILDINGS[b.type].cat === 'obstacle' || !L[b.id]).map((b) => ({ ...b }));
      const moves = {};
      for (const b of d.base) if (L[b.id] && BUILDINGS[b.type].cat !== 'obstacle') {
        const [x, z] = L[b.id];
        if (!fits(placed, b.type, x, z, -1, St.islandRadius())) return this.toast('That layout no longer fits (clear obstacles or check new buildings)', 'err');
        placed.push({ ...b, x, z }); moves[b.id] = [b.x, b.z];
      }
      for (const b of d.base) if (L[b.id] && BUILDINGS[b.type].cat !== 'obstacle') [b.x, b.z] = L[b.id];
      this.editUndo.push({ moves }); St.save(); this.rebuildHome(); this.refreshEditBar(); this.toast(`Layout ${slot + 1} loaded`, 'good');
    }
  }
  editTap(x, y) {
    if (this.editTool === 'line') return;
    const b = this.pickBuilding(x, y);
    if (!b || BUILDINGS[b.type].cat === 'obstacle') return;
    if (this.editSel.has(b.id)) this.editSel.delete(b.id); else this.editSel.add(b.id);
    this.audio.click();
    this.drawEditPads();
  }
  editDragStart(x, y) {
    const g = this.rig.ground(x, y);
    if (!g) return false;
    const tx = Math.floor(g.x - OFF), tz = Math.floor(g.z - OFF);
    if (this.editTool === 'line') { this.editDrag = { line: true, sx: tx, sz: tz, tiles: [] }; return true; }
    const b = this.pickBuilding(x, y);
    if (!b || !this.editSel.has(b.id)) { if (b && BUILDINGS[b.type].cat !== 'obstacle') { this.editSel = new Set([b.id]); } else return false; }
    this.editDrag = { sx: tx, sz: tz, from: Object.fromEntries(this.data.base.filter((q) => this.editSel.has(q.id)).map((q) => [q.id, [q.x, q.z]])), dx: 0, dz: 0, ok: true };
    return true;
  }
  editDragMove(x, y) {
    const D = this.editDrag; if (!D) return;
    const g = this.rig.ground(x, y); if (!g) return;
    const tx = Math.floor(g.x - OFF), tz = Math.floor(g.z - OFF);
    if (D.line) {
      const dx = tx - D.sx, dz = tz - D.sz, horiz = Math.abs(dx) >= Math.abs(dz), n = Math.max(Math.abs(dx), Math.abs(dz));
      D.tiles = [];
      for (let i = 0; i <= n; i++) D.tiles.push(horiz ? [D.sx + Math.sign(dx) * i, D.sz] : [D.sx, D.sz + Math.sign(dz) * i]);
      const items = D.tiles.map(([px, pz]) => ({ x: px, z: pz, size: 1, color: St.fitsHome('wall', px, pz) ? 0x7fe08a : 0xff6a5a }));
      this.drawEditPads({ items, ok: true });
      return;
    }
    D.dx = tx - D.sx; D.dz = tz - D.sz;
    const others = this.data.base.filter((q) => !this.editSel.has(q.id));
    const items = []; D.ok = true;
    const placed = [...others];
    for (const q of this.data.base.filter((b) => this.editSel.has(b.id))) {
      const [fx, fz] = D.from[q.id], nx = fx + D.dx, nz = fz + D.dz, sz = BUILDINGS[q.type].size;
      const ok = fits(placed, q.type, nx, nz, -1, St.islandRadius());
      if (!ok) D.ok = false;
      placed.push({ ...q, x: nx, z: nz });
      items.push({ x: nx, z: nz, size: sz });
      const it = this.view.items.find((i) => this.data.base[i.i] === q);
      if (it) it.group.position.set(nx + sz / 2 + OFF, 0.05, nz + sz / 2 + OFF);
    }
    this.drawEditPads({ items, ok: D.ok });
  }
  editDragEnd() {
    const D = this.editDrag; this.editDrag = null;
    if (!D) return;
    const d = this.data;
    if (D.line) {
      const added = []; let refund = 0;
      for (const [x, z] of D.tiles) { if (St.canPlace('wall')) break; if (!St.fitsHome('wall', x, z)) continue; const c = St.costOf('wall', 1); const b = St.place('wall', x, z); if (b) { added.push(b.id); refund += c.n; } }
      if (added.length) { this.editUndo.push({ added, refund }); this.audio.build(); this.toast(`${added.length} walls built`, 'good'); }
      else if (St.canPlace('wall')) this.toast(St.canPlace('wall'), 'err');
      St.save(); this.rebuildHome(); return this.refreshEditBar();
    }
    if (D.ok && (D.dx || D.dz)) {
      this.editUndo.push({ moves: D.from });
      for (const q of d.base) if (this.editSel.has(q.id)) { const [fx, fz] = D.from[q.id]; q.x = fx + D.dx; q.z = fz + D.dz; }
      this.audio.build(); St.save();
    } else if (!D.ok) this.toast("Doesn't fit there", 'err');
    this.rebuildHome(); this.drawEditPads();
  }

  labModal(tab = 'troop') {
    this.modalKind = 'lab';
    const d = this.data;
    const r = d.research;
    let cur = '';
    if (r) {
      const left = (r.end - Date.now()) / 1000, f = 1 - left / ((r.end - r.start) / 1000);
      const nm = (TROOPS[r.type] || POWERS[r.type]).name;
      cur = `<div class="row"><div class="grow"><b>Studying ${nm} → level ${r.to}</b><small>${fmtT(left)} left</small><div class="capbar"><em style="width:${Math.max(0, Math.min(100, f * 100))}%"></em></div></div><button class="pillbtn gold" id="labNow">${ico('shard')} ${St.shardsFor(left)} · Finish</button></div>`;
    }
    const items = tab === 'troop' ? ARMY_TROOPS.map((k) => ['troop', k, TROOPS[k], St.troopLvl(k), 8]) : Object.keys(POWERS).map((k) => ['power', k, POWERS[k], St.powerLvl(k), POWER_MAX_LEVEL]);
    const tiles = items.map(([kind, k, def, lvl, max]) => {
      const why = St.canResearch(kind, k);
      const c = lvl < max ? St.researchCost(kind, k, lvl + 1) : null;
      const img = kind === 'troop' ? `<img src="${this.thumbs['t_' + k]}">` : `<div style="width:56px;height:56px;margin:18px 0;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#${new THREE.Color(def.color).getHexString()} 60%);box-shadow:0 0 20px #${new THREE.Color(def.color).getHexString()}"></div>`;
      return `<button class="tile ${why && why !== 'Not enough Aether' && why !== 'The Laboratory is busy' ? 'lock' : ''}" data-r="${kind}:${k}">${img}<b>${def.name}</b><div class="meta">Level ${lvl}/${max}${why && why !== 'Not enough Aether' && why !== 'The Laboratory is busy' ? ' · ' + why : ' · ' + fmtT(St.researchTime(kind, lvl + 1))}</div>${c ? `<div class="cost">${ico('aether')}${fmt(c.n)}</div>` : ''}</button>`;
    }).join('');
    this.modal('Laboratory', `${cur}<div class="tabs" style="margin-top:10px"><button data-tab="troop" class="${tab === 'troop' ? 'on' : ''}">Troops</button><button data-tab="power" class="${tab === 'power' ? 'on' : ''}">Chrono Powers</button></div><div class="grid">${tiles}</div>`);
    $('mBody').querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { this.audio.click(); this.labModal(b.dataset.tab); }));
    $('mBody').querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => {
      const [kind, k] = b.dataset.r.split(':');
      const e = St.startResearch(kind, k);
      if (e) { this.toast(e, 'err'); this.audio.error(); } else { this.audio.upgrade(); St.save(); this.labModal(tab); this.refreshHud(true); }
    }));
    if ($('labNow')) $('labNow').onclick = () => {
      const left = (d.research.end - Date.now()) / 1000;
      if (St.spend({ n: St.shardsFor(left), k: 'shard' })) { d.research.end = Date.now(); St.tick(); St.save(); this.audio.upgrade(); this.labModal(tab); } else this.toast('Not enough Chrono Shards', 'err');
    };
  }
  keepModal() {
    const d = this.data;
    const room = St.keepRoom(), used = St.armySpace(d.keep);
    const wait = d.keepReady - Date.now();
    const list = Object.entries(d.keep).filter(([, n]) => n > 0).map(([k, n]) => `<div class="qi"><img src="${this.thumbs['t_' + k]}"><span class="n" style="position:absolute;top:2px;left:4px">x${n}</span></div>`).join('') || '<span class="sub" style="margin:auto">Empty. Ask your clan for troops.</span>';
    this.modal('Clan Keep', `<p class="desc">Reinforcements wait here. Release them in battle with the Keep card. When raiders come close, they burst out to defend your citadel.</p>
      <b>Room</b> <span class="sub" style="display:inline">${used} / ${room}</span><div class="capbar"><em style="width:${(used / Math.max(1, room)) * 100}%"></em></div>
      <div class="queue">${list}</div>
      <div class="btns"><button class="pillbtn gold" id="reqK">${wait > 0 ? 'Clanmates arrive in ' + fmtT(wait / 1000) : 'Request reinforcements'}</button></div>`);
    $('reqK').onclick = async () => {
      if (Net.isOn()) {
        if (!this.netClan) return this.toast('Join a clan to ask for troops', 'err');
        try { await Net.request(Math.max(1, St.keepRoom())); this.audio.horn(); this.toast('Request sent. Clanmates fill your Keep.', 'good'); } catch (e) { this.toast(e.message, 'err'); }
        return;
      } const e = St.requestReinforcements(); if (e) { this.toast(e, 'err'); this.audio.error(); } else { this.audio.horn(); St.save(); this.keepModal(); this.toast('Your clan sent troops!', 'good'); } };
  }
  attackModal() {
    const d = this.data;
    const next = CAMPAIGN.findIndex((c, i) => !(d.campaign[i] > 0));
    const armyN = Object.values(d.army.troops).reduce((a, b) => a + b, 0);
    const cost = 50 * St.coreLevel();
    this.modal('Attack', `${armyN === 0 ? `<p class="desc" style="color:#ffb3a8">You have no troops. Open <b>Army</b> to summon some first.</p>` : ''}
      <div class="big3">
        <div class="mode b"><h3>The Shattered Path</h3><p>12 islands, each with a story. Earn stars, loot and Chrono Shards.</p><button class="pillbtn gold go" id="goCamp">${next < 0 ? 'Replay' : 'Island ' + (next + 1)}</button></div>
        <div class="mode a"><h3>Rival Clans</h3><p>${Net.isOn() ? 'Attack a real player near your trophies. Every result is checked by the server.' : 'Find a real-sized rival island your level. Steal their loot and win trophies.'}</p><button class="pillbtn gold go" id="goRival">${ico('sun')} ${cost} · Find a match</button></div>
        <div class="mode c"><h3>Friendly Challenge</h3><p>Paste a friend's base code and attack their exact layout. Nothing is lost.</p><button class="pillbtn go" id="goFriend">Enter a code</button></div>
      </div>`);
    $('goCamp').onclick = () => this.campaignModal();
    $('goRival').onclick = () => {
      if (!armyN) return this.toast('Summon troops first', 'err');
      if (!St.spend({ n: cost, k: 'sun' })) return this.toast('Not enough Sunstone', 'err');
      if (Net.isOn()) return this.netMatch();
      const r = findRival(St.coreLevel(), d.trophies, (Math.random() * 1e9) >>> 0);
      this.startBattle({ kind: 'rival', buildings: r.buildings, loot: r.loot, title: r.name, sub: `${r.clan} · ${r.trophies} trophies`, emblem: r.emblem, color: r.color, rival: r });
    };
    $('goFriend').onclick = () => this.friendModal();
  }
  campaignModal(act) {
    const d = this.data;
    const open = (i) => i === 0 || (d.campaign[i - 1] || 0) > 0;
    const nextI = ISLANDS.findIndex((c, i) => !(d.campaign[i] > 0));
    act = act || (nextI < 0 ? 3 : ISLANDS[nextI].act);
    const stars = (a) => ISLANDS.reduce((n, c, i) => n + (c.act === a ? d.campaign[i] || 0 : 0), 0);
    const tabs = ACTS.map((A) => { const tot = ISLANDS.filter((c) => c.act === A.id).length * 3; return `<button class="a${A.id} ${A.id === act ? 'on' : ''}" data-act="${A.id}"><b>Act ${['I', 'II', 'III'][A.id - 1]} · ${A.name}</b><small>★ ${stars(A.id)} / ${tot}</small></button>`; }).join('');
    const nodes = ISLANDS.map((c, i) => [c, i]).filter(([c]) => c.act === act).map(([c, i]) => {
      const st = d.campaign[i] || 0;
      return `<button class="isl ${open(i) ? '' : 'lock'} ${i === nextI ? 'next' : ''} ${c.boss ? 'boss' : ''}" data-c="${i}"><div class="num">${i + 1}</div><b>${c.name}</b>${c.mod ? `<span class="mod">${{ airOnly: 'Air only', noPowers: 'No powers', heroTrial: 'Heroes only', swift: '90 seconds' }[c.mod]}</span>` : c.boss ? '<span class="mod" style="color:#ff8a7a">Boss</span>' : ''}<div class="ministars">${[0, 1, 2].map((k) => `<svg class="${k < st ? 'on' : ''}"><use href="#i-star"/></svg>`).join('')}</div></button>`;
    }).join('');
    this.modal('The Shattered Path', `<div class="acts">${tabs}</div><p class="desc" style="margin-top:0">${ACTS[act - 1].blurb}</p><div class="path">${nodes}</div>`);
    $('mBody').querySelectorAll('[data-act]').forEach((el) => (el.onclick = () => { this.audio.click(); this.campaignModal(+el.dataset.act); }));
    $('mBody').querySelectorAll('[data-c]').forEach((el) => (el.onclick = () => {
      const i = +el.dataset.c;
      if (!open(i)) { this.audio.error(); return this.toast('Win the island before it first', 'err'); }
      this.audio.click();
      this.islandModal(i);
    }));
  }
  islandModal(i) {
    const d = this.data, c = ISLANDS[i];
    const who = c.intro[0][0];
    this.modal(`${i + 1} · ${c.name}`, `<div class="islinfo"><div class="portrait">${PORTRAITS[who]}</div><div>
      <p class="desc" style="font-size:17px;font-style:italic;margin-top:0">“${c.intro[0][1]}”</p>
      ${c.note ? `<p class="desc" style="color:var(--teal)">${c.note}</p>` : ''}${c.boss ? `<p class="desc" style="color:#ff8a7a">Boss island.</p>` : ''}
      <div class="kv"><span>Enemy strength</span><div>Aeon Core ${Math.floor(c.lvl)}</div><span>${d.campaign[i] ? 'Best' : 'First win'}</span><div>${d.campaign[i] ? '★'.repeat(d.campaign[i]) : `${ico('sun')} ${fmt(c.reward[0])} &nbsp; ${ico('aether')} ${fmt(c.reward[1])} &nbsp; ${ico('shard')} ${c.reward[2]}`}</div></div>
      <div class="btns" style="justify-content:flex-start"><button class="pillbtn" id="backC">Back</button><button class="cta" id="goC">Attack</button></div></div></div>`);
    $('backC').onclick = () => this.campaignModal(c.act);
    $('goC').onclick = () => {
      const army = St.battleArmy();
      const hasAny = Object.keys(army.troops).length || Object.keys(army.heroes).length;
      if (!hasAny && c.mod !== 'heroTrial') return this.toast('Summon troops first', 'err');
      this.startCampaign(i);
    };
  }
  startCampaign(i) {
    const c = ISLANDS[i];
    const base = campaignBase(i);
    this.startBattle({ kind: 'campaign', index: i, buildings: base.buildings, loot: base.loot, garrison: base.garrison, garrisonLvl: base.garrisonLvl, boss: base.boss, limit: base.limit, mod: c.mod, biome: biomeOf(i), title: c.name, sub: `Act ${['I', 'II', 'III'][c.act - 1]} · Island ${i + 1} of ${ISLANDS.length}`, emblem: i % 8, color: (i + 1) % 6 });
    // the intro plays over a slow flyover of the island before the fight
    this.paused = true;
    $('battle').classList.add('hidden');
    this.rig.follow = () => ({ x: Math.cos(this.t * 0.15) * 3, z: Math.sin(this.t * 0.15) * 3 });
    this.rig.set(0, 0, this.rig.want.yaw, 0.42, 34);
    this.cineSpin = true;
    this.playScene(c.intro, () => {
      this.paused = false; this.cineSpin = false; this.rig.follow = null;
      $('battle').classList.remove('hidden');
      this.rig.set(0, 0, this.rig.want.yaw, 0.62, 40);
      if (c.tutorial && !this.data.tutDone) this.tutorialBattle();
    });
  }
  // visual-novel scene: [[who, text], ...]
  playScene(lines, done) {
    if (!lines || !lines.length) { done?.(); return; }
    let k = 0, typing = null;
    const el = $('scene');
    el.classList.remove('hidden');
    const show = () => {
      const [who, raw] = lines[k];
      const text = tr(raw);
      const C = CHARACTERS[who];
      const box = el.querySelector('.sbox');
      box.classList.toggle('right', who === 'you' || who === 'riven' && false);
      $('scPor').innerHTML = PORTRAITS[who];
      $('scPor').style.animation = 'none'; void $('scPor').offsetWidth; $('scPor').style.animation = '';
      $('scName').textContent = C.name; $('scName').style.color = C.color;
      $('scTitle').textContent = C.title;
      const p = $('scText');
      p.textContent = '';
      let n = 0;
      clearInterval(typing);
      typing = setInterval(() => { n += 2; p.textContent = text.slice(0, n); if (n >= text.length) { clearInterval(typing); typing = null; } }, 22);
      this.audio.tone(who === 'king' ? 300 : who === 'ghorran' ? 160 : 520, 0.08, 'triangle', 0.05);
    };
    const next = () => {
      if (typing) { clearInterval(typing); typing = null; $('scText').textContent = tr(lines[k][1]); return; }
      k++;
      if (k >= lines.length) return end();
      show();
    };
    const end = () => { clearInterval(typing); el.classList.add('hidden'); el.onclick = null; $('scSkip').onclick = null; done?.(); };
    el.onclick = (e) => { if (e.target.id !== 'scSkip') next(); };
    $('scSkip').onclick = (e) => { e.stopPropagation(); end(); };
    show();
  }
  friendModal() {
    const code = encodeBase(this.data.base.filter((b) => b.lvl > 0));
    this.modal('Friendly Challenge', `<div class="split"><div><b>Your base code</b><p class="desc">Send it to a friend. They paste it into their game to attack your exact layout.</p><textarea id="myCode" readonly>${code}</textarea><div class="btns" style="justify-content:flex-start"><button class="pillbtn" id="copyCode">${ico('#i-copy')} Copy</button></div></div>
      <div><b>Attack a friend</b><p class="desc">Paste their code here. Friendly battles cost nothing and give no loot.</p><textarea id="theirCode" placeholder="AEON-…"></textarea><div class="btns" style="justify-content:flex-start"><button class="pillbtn gold" id="goCode">Attack</button></div></div></div>`);
    $('copyCode').onclick = () => { navigator.clipboard?.writeText(code).then(() => this.toast('Copied!', 'good'), () => { $('myCode').select(); document.execCommand('copy'); this.toast('Copied!', 'good'); }); };
    $('goCode').onclick = () => {
      const b = decodeBase($('theirCode').value);
      if (!b) return this.toast("That code doesn't look right", 'err');
      if (!Object.values(this.data.army.troops).some((n) => n > 0)) return this.toast('Summon troops first', 'err');
      this.startBattle({ kind: 'friendly', buildings: b, loot: { sun: 0, aether: 0 }, title: "Friend's citadel", sub: 'Friendly challenge', emblem: 0, color: 2 });
    };
  }
  clanModal(create) {
    if (Net.isOn() && !create) return this.clanHall();
    const d = this.data;
    const c = d.clan || { name: '', emblem: 0, color: 0 };
    this.tmpClan = { ...c };
    const draw = () => {
      const t = this.tmpClan;
      this.modal(d.clan ? 'Your Clan' : 'Found a Clan', `<div class="split"><div style="display:flex;flex-direction:column;align-items:center;gap:10px"><div class="emblem" style="width:110px;height:124px;font-size:54px;background:linear-gradient(180deg,#${new THREE.Color(CLAN_COLORS[t.color]).getHexString()},#111)">${EMBLEMS[t.emblem]}</div><b style="font-family:Cinzel;font-size:22px">${t.name || 'Unnamed clan'}</b><span class="sub">${d.clan ? `${d.wins} victories · ${d.destroyed} buildings destroyed` : 'Your banners fly over every building'}</span></div>
        <div><label class="sub">Clan name</label><input id="cName" maxlength="20" value="${t.name.replace(/"/g, '')}" style="width:100%;margin:4px 0 10px"><label class="sub">Emblem</label>
        <div class="emblems">${EMBLEMS.map((e, i) => `<button class="emblem ${i === t.emblem ? 'on' : ''}" data-em="${i}" style="background:linear-gradient(180deg,#${new THREE.Color(CLAN_COLORS[t.color]).getHexString()},#111)">${e}</button>`).join('')}</div>
        <label class="sub">Colours</label><div class="emblems">${CLAN_COLORS.map((cc, i) => `<button data-col="${i}" class="${i === t.color ? 'on' : ''}" style="width:40px;height:40px;border-radius:50%;background:#${new THREE.Color(cc).getHexString()}"></button>`).join('')}</div>
        <div class="btns" style="justify-content:flex-start"><button class="pillbtn gold" id="cSave">${d.clan ? 'Save' : 'Found clan'}</button></div></div></div>`);
      $('cName').oninput = (e) => (this.tmpClan.name = e.target.value);
      $('mBody').querySelectorAll('[data-em]').forEach((b) => (b.onclick = () => { this.tmpClan.emblem = +b.dataset.em; this.tmpClan.name = $('cName').value; draw(); }));
      $('mBody').querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { this.tmpClan.color = +b.dataset.col; this.tmpClan.name = $('cName').value; draw(); }));
      $('cSave').onclick = async () => {
        const n = $('cName').value.trim();
        if (!n) return this.toast('Give your clan a name', 'err');
        if (Net.isOn()) { try { await this.netFoundClan({ ...this.tmpClan, name: n }); } catch (e) { return this.toast(e.message, 'err'); } St.save(); this.rebuildHome(); this.makeThumbs(); this.toast(`${EMBLEMS[this.tmpClan.emblem]} ${n} rises!`, 'good'); return this.clanHall(); }
        d.clan = { ...this.tmpClan, name: n };
        St.save(); this.audio.upgrade(); this.closeModal(); this.rebuildHome(); this.makeThumbs(); this.refreshHud(true);
        this.toast(`${EMBLEMS[d.clan.emblem]} ${n} rises!`, 'good');
      };
    };
    draw();
  }
  logModal() {
    const d = this.data;
    d.log.forEach((l) => (l.seen = true));
    St.save(); this.refreshHud(true);
    const html = d.log.length ? `<div class="rowlist">${d.log.map((l, i) => `<div class="row"><div class="emblem" style="width:40px;height:46px;font-size:20px;background:linear-gradient(180deg,#${new THREE.Color(CLAN_COLORS[l.color % 6]).getHexString()},#111)">${EMBLEMS[l.emblem % 8]}</div>
      <div class="grow"><b>${l.name}</b> <span class="sub" style="display:inline">${l.clan}</span><small>${ago(l.when)} · ${l.stars ? 'they won' : 'you defended!'} · ${l.pct}% · lost ${ico('sun')}${fmt(l.lost.sun)} ${ico('aether')}${fmt(l.lost.aether)} · ${l.tro > 0 ? '+' : ''}${l.tro} trophies</small></div>
      <div class="ministars">${[0, 1, 2].map((k) => `<svg class="${k < l.stars ? 'on' : ''}"><use href="#i-star"/></svg>`).join('')}</div>
      <button class="pillbtn" data-watch="${i}">${ico('#i-play')}Watch</button><button class="pillbtn gold" data-rev="${i}">Revenge</button></div>`).join('')}</div>` : '<p class="desc">No raids yet. Rival clans will test your defences while you are away. Check back here to watch their attacks on the Timeline.</p>';
    this.modal('Defence Log', html);
    $('mBody').querySelectorAll('[data-watch]').forEach((b) => (b.onclick = () => { const l = d.log[+b.dataset.watch]; this.startReplay({ base: l.base, army: l.army, seed: l.seed, inputs: l.inputs, title: `${l.name} attacks you`, clan: this.data.clan?.color || 0 }); }));
    $('mBody').querySelectorAll('[data-rev]').forEach((b) => (b.onclick = () => {
      const l = d.log[+b.dataset.rev];
      if (!Object.values(d.army.troops).some((n) => n > 0)) return this.toast('Summon troops first', 'err');
      if (l.online && Net.isOn()) return this.netRevenge(l);
      const r = findRival(St.coreLevel(), d.trophies, l.seed);
      this.startBattle({ kind: 'rival', buildings: r.buildings, loot: r.loot, title: l.name, sub: `${l.clan} · Revenge!`, emblem: l.emblem, color: l.color, rival: r });
    }));
  }
  settingsModal() {
    const s = this.data.settings;
    this.modal('Settings', `<div class="kv" style="grid-template-columns:auto 1fr;gap:14px 18px;align-items:center;font-size:17px">
      ${this.onlineSettings()}
      <span>Name</span><div><input id="sName" maxlength="14" value="${this.data.name}" style="width:220px;font-size:17px;padding:6px 10px"></div>
      <span>Graphics</span><div class="seg" id="sQ" style="max-width:340px">${['auto', 'low', 'medium', 'high'].map((q) => `<button data-q="${q}" class="${s.quality === q ? 'on' : ''}">${q}</button>`).join('')}</div>
      <span>Sound</span><div><input type="range" id="sVol" min="0" max="1" step="0.05" value="${s.sound}" style="max-width:340px;--p:${s.sound * 100}%"></div>
      <span>Language</span><div class="seg" style="max-width:220px"><button id="lEn" class="${(s.lang || 'en') === 'en' ? 'on' : ''}">English</button><button id="lHi" class="${s.lang === 'hi' ? 'on' : ''}">हिन्दी</button></div>
      <span>Day &amp; night</span><div class="seg" style="max-width:220px"><button id="dnOn" class="${s.daynight !== false ? 'on' : ''}">Real time</button><button id="dnOff" class="${s.daynight === false ? 'on' : ''}">Always day</button></div>
      <span>Music</span><div class="seg" style="max-width:160px"><button id="mOn" class="${s.music ? 'on' : ''}">On</button><button id="mOff" class="${s.music ? '' : 'on'}">Off</button></div>
      <span>Progress</span><div><button class="pillbtn danger" id="sReset">Start over</button></div></div>
      <p class="sub" style="margin-top:18px">Graphics changes apply after restarting the game. Your citadel is saved on this device.</p>`);
    $('sName').onchange = (e) => { this.data.name = e.target.value.trim() || 'Chronarch'; St.save(); this.refreshHud(true); };
    $('sQ').querySelectorAll('button').forEach((b) => (b.onclick = () => { s.quality = b.dataset.q; St.save(); this.settingsModal(); this.toast('Restart the game to apply', ''); }));
    $('sVol').oninput = (e) => { s.sound = +e.target.value; e.target.style.setProperty('--p', s.sound * 100 + '%'); this.audio.setVolume(s.sound); St.save(); };
    this.bindOnlineSettings();
    $('dnOn').onclick = () => { s.daynight = true; St.save(); this.settingsModal(); if (this.mode === 'home') this.world.setBiome(this.homeSky()); };
    $('dnOff').onclick = () => { s.daynight = false; St.save(); this.settingsModal(); if (this.mode === 'home') this.world.setBiome(this.homeSky()); };
    $('lEn').onclick = () => { s.lang = 'en'; St.save(); location.reload(); };
    $('lHi').onclick = () => { s.lang = 'hi'; setLang('hi'); St.save(); this.settingsModal(); this.refreshHud(true); };
    $('mOn').onclick = () => { s.music = true; this.audio.setMusic(true); St.save(); this.settingsModal(); };
    $('mOff').onclick = () => { s.music = false; this.audio.setMusic(false); St.save(); this.settingsModal(); };
    $('sReset').onclick = () => {
      this.modal('Start over?', `<p class="desc">This deletes your citadel, army and progress on this device. It cannot be undone.</p><div class="btns"><button class="pillbtn" id="rNo">Keep playing</button><button class="pillbtn danger" id="rYes">Delete everything</button></div>`);
      $('rNo').onclick = () => this.closeModal();
      $('rYes').onclick = () => { St.reset(); location.reload(); };
    };
  }

  // ------------------------------------------------------------ battle
  startBattle(opts) {
    this.closeModal();
    this.hideSel();
    for (const [, c] of this.chips) c.remove();
    this.chips.clear();
    const d = this.data;
    const army = St.battleArmy();
    if (opts.mod === 'airOnly') { for (const k of Object.keys(army.troops)) if (!TROOPS[k].air) delete army.troops[k]; army.heroes = {}; army.keep = {}; }
    if (opts.mod === 'noPowers') army.powers = {};
    if (opts.mod === 'heroTrial') { army.troops = {}; army.powers = {}; army.keep = {}; if (!Object.keys(army.heroes).length) army.heroes = { kairo: 4, valka: 3 }; }
    this.world.setBiome(opts.biome || 'meadow');
    this.audio.setTheme(opts.biome && opts.biome !== 'meadow' ? opts.biome : 'battle', true);
    const seed = opts.seed ?? ((Math.random() * 1e9) >>> 0);
    const base = { buildings: opts.buildings.filter((b) => BUILDINGS[b.type]?.cat !== 'obstacle').map(({ type, lvl, x, z }) => ({ type, lvl: Math.max(1, lvl), x, z })), loot: opts.loot, garrison: opts.garrison || {}, garrisonLvl: opts.garrisonLvl || 1, boss: opts.boss, limit: opts.limit };
    this.sim = createBattle(base, army, seed);
    this.rec = { base, army: JSON.parse(JSON.stringify(army)), seed, inputs: [], title: `You vs ${opts.title}`, clan: opts.color, biome: opts.biome || 'meadow', mine: true, kind: opts.kind, index: opts.index };
    this.battleOpts = opts;
    this.mode = 'battle';
    this.acc = 0; this.speed = 1;
    this.view.setBase(base.buildings, { clan: opts.color, battle: true, boss: opts.boss?.type }); this.shadowTick = 0;
    this.showBoundary(false);
    this.world.grid.material.uniforms.uR.value = GRID / 2 + 0.5;
    this.view.battle = true;
    this.view._wallDead = 0;
    this.troops.clear();
    $('home').classList.add('hidden');
    $('battle').classList.remove('hidden');
    $('eName').textContent = opts.title;
    $('eClan').textContent = opts.sub;
    $('eEmb').textContent = EMBLEMS[opts.emblem % 8];
    $('eEmb').style.background = `linear-gradient(180deg,#${new THREE.Color(CLAN_COLORS[opts.color % 6]).getHexString()},#111)`;
    document.querySelectorAll('#score .stars svg').forEach((s) => s.classList.remove('on'));
    document.querySelectorAll('#speedSeg button').forEach((b) => b.classList.toggle('on', b.dataset.s === '1'));
    this.rig.minPitch = 0.12; this.rig.maxPitch = 1.5; this.rig.orbit = false; this.rig.follow = null; this.rig.pov = null;
    this.rig.set(0, 0, this.rig.want.yaw + 0.6, 0.62, 40);
    this.card = null;
    this.buildTray();
    this.updateMask();
    this.hint('Scout the island. Pick a troop below and tap the grass outside the red zone to attack.');
    this.audio.boom(0.4);
  }
  buildTray() {
    const s = this.sim;
    const cards = [];
    for (const [h, lvl] of Object.entries(s.army.heroes)) cards.push(`<button class="card hero" data-k="hero" data-t="${h}"><img src="${this.thumbs['t_' + h]}"><span class="n">Lv${lvl}</span><span class="nm">${HEROES[h].name}</span><i class="abil"></i></button>`);
    if (Object.values(s.army.keep).some((n) => n > 0)) cards.push(`<button class="card keepc" data-k="keep" data-t="keep"><img src="${this.thumbs.keep}"><span class="n">x${Object.values(s.army.keep).reduce((a, b) => a + b, 0)}</span><span class="nm">Keep</span></button>`);
    for (const [k, n] of Object.entries(s.army.troops)) cards.push(`<button class="card ${n ? '' : 'empty'}" data-k="troop" data-t="${k}"><img src="${this.thumbs['t_' + k]}"><span class="n">x${n}</span><span class="nm">${TROOPS[k].name}</span></button>`);
    for (const [k, n] of Object.entries(s.army.powers)) { const c = '#' + new THREE.Color(POWERS[k].color).getHexString(); cards.push(`<button class="card power ${n ? '' : 'empty'}" data-k="power" data-t="${k}" style="color:${c}"><div class="orb"></div><span class="n" style="color:#fff">x${n}</span><span class="nm" style="color:#fff">${POWERS[k].name}</span></button>`); }
    $('tray').innerHTML = cards.join('');
    $('tray').querySelectorAll('.card').forEach((el) => (el.onclick = () => {
      const k = el.dataset.k, t = el.dataset.t;
      if (k === 'hero' && s.army.used[t]) {
        // second tap on a hero on the field: their ability
        const inp = { tick: s.tick, k: 'ability', type: t };
        if (applyInput(s, inp)) { Prog.track('ability'); Prog.track('abilities'); this.rec.inputs.push(inp); this.flushEvents(); this.hint(`${HEROES[t].ability.name}! ${HEROES[t].ability.desc}`, 2500); this.refreshTray(); }
        return;
      }
      if (!this.cardCount(k, t)) return;
      this.audio.click();
      this.card = this.card && this.card.t === t ? null : { k, t };
      this.refreshTray();
      if (this.card) {
        this.mask.visible = this.card.k === 'troop';
        this.mask.visible = this.card.k !== 'power';
        this.hint(this.card.k === 'troop' ? `${TROOPS[t].desc} Tap or drag on the grass to deploy.` : this.card.k === 'hero' ? `${HEROES[t].name} ${HEROES[t].title}. Tap the grass to send them in, then tap the card again for ${HEROES[t].ability.name}.` : this.card.k === 'keep' ? 'Tap the grass to release your Clan Keep reinforcements.' : `${POWERS[t].desc} Tap where to cast it.`);
        this.rig.pov = null;
      } else this.mask.visible = false;
    }));
    // auto-pick the first troop
    if (!this.card) { const first = Object.keys(s.army.troops).find((k) => s.army.troops[k] > 0); if (first) { this.card = { k: 'troop', t: first }; this.mask.visible = true; } }
    this.refreshTray();
  }
  cardCount(k, t) {
    const s = this.sim;
    if (k === 'troop') return s.army.troops[t] || 0;
    if (k === 'power') return s.army.powers[t] || 0;
    if (k === 'hero') return s.army.used[t] ? 0 : 1;
    if (k === 'keep') return s.army.used.keep ? 0 : Object.values(s.army.keep).reduce((a, b) => a + b, 0);
    return 0;
  }
  refreshTray() {
    const s = this.sim;
    $('tray').querySelectorAll('.card').forEach((el) => {
      const k = el.dataset.k, t = el.dataset.t;
      const n = this.cardCount(k, t);
      if (k === 'hero') {
        const h = s.troops.find((q) => q.type === t && q.team === 'atk' && q.hero);
        const ready = h && !h.dead && !s.army.abilities[t];
        el.classList.toggle('ready', !!ready);
        el.classList.toggle('empty', !!(h && (h.dead || s.army.abilities[t])));
        el.classList.toggle('on', !!(this.card && this.card.t === t && n));
        return;
      }
      if (k !== 'hero') el.querySelector('.n').textContent = 'x' + n;
      el.classList.toggle('empty', !n);
      el.classList.toggle('on', !!(this.card && this.card.t === t && n));
    });
    if (this.card) {
      const n = this.cardCount(this.card.k, this.card.t);
      if (!n) { this.card = null; this.mask.visible = false; const next = Object.keys(s.army.troops).find((k) => s.army.troops[k] > 0); if (next) { this.card = { k: 'troop', t: next }; this.mask.visible = true; this.refreshTray(); } }
    }
  }
  hint(txt, ms = 5000) {
    const el = $('hint');
    el.textContent = txt; el.classList.remove('hidden');
    clearTimeout(this._hintT);
    this._hintT = setTimeout(() => el.classList.add('hidden'), ms);
  }
  deployAt(g, drag) {
    const s = this.sim;
    if (!this.card || s.ended) return;
    const x = g.x - OFF, z = g.z - OFF;
    const inp = { tick: s.tick, k: this.card.k, type: this.card.t, x: +x.toFixed(3), z: +z.toFixed(3) };
    if (applyInput(s, inp)) {
      this.rec.inputs.push(inp);
      this.dragDeployAt = g.clone();
      this.flushEvents();
      this.refreshTray();
      if (inp.k === 'power') Prog.track('power');
      if (this.card && this.card.k !== 'troop') { this.card = null; this.mask.visible = false; this.refreshTray(); }
    } else if (!drag) {
      this.hint(this.card.k === 'troop' ? 'Too close to the buildings — deploy on the grass outside the red zone' : 'Cast it on the island', 2500);
      this.audio.error();
      this.view.fx.burst(g.x, 0.2, g.z, 10, { speed: 1.5, life: 0.4, size: 0.3, color: [1, 0.3, 0.25], up: 0.3 });
    }
  }
  battleTap(x, y) {
    const g = this.rig.ground(x, y);
    if (this.card && g) return this.deployAt(g);
    if (!this.card) {
      // tap a defence: look through its sights
      const ray = this.rig.ray(x, y);
      const hits = ray.intersectObjects(this.view.items.filter((i) => !i.dead && BUILDINGS[i.type].cat === 'defence').map((i) => i.group), true);
      if (hits.length) {
        let o = hits[0].object; while (o.parent && !this.view.items.find((i) => i.group === o)) o = o.parent;
        const it = this.view.items.find((i) => i.group === o);
        if (it) this.povOn(it);
      }
    }
  }
  povOn(it) {
    const s = () => this.sim;
    this.rig.pov = () => {
      const b = s()?.buildings[it.i];
      if (!b || b.dead) return null;
      const h = it.group.userData.height + 0.8;
      const dir = new THREE.Vector3(Math.sin(b.aim), -0.28, Math.cos(b.aim));
      return { pos: new THREE.Vector3(it.group.position.x - dir.x * 1.2, h, it.group.position.z - dir.z * 1.2), dir };
    };
    this.hint(`Looking through the ${BUILDINGS[it.type].name}. Drag to leave.`, 3000);
  }
  updateMask() {
    const s = this.sim;
    const data = this.maskData;
    for (let z = 0; z < GRID; z++) for (let x = 0; x < GRID; x++) {
      const bad = onIsland(x + 0.5, z + 0.5) && !canDeploy(s, x + 0.5, z + 0.5);
      data[(z * GRID + x)] = bad ? 255 : 0;
    }
    this.maskTex.needsUpdate = true;
  }
  buildMask() {
    this.maskData = new Uint8Array(GRID * GRID);
    this.maskTex = new THREE.DataTexture(this.maskData, GRID, GRID, THREE.RedFormat);
    this.maskTex.magFilter = THREE.LinearFilter; this.maskTex.minFilter = THREE.LinearFilter;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTex: { value: this.maskTex }, uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D uTex; uniform float uTime;
        void main(){ float m = texture2D(uTex, vec2(vUv.x, 1.0-vUv.y)).r; float e = smoothstep(0.35, 0.6, m);
          float stripes = 0.5 + 0.5*sin((vUv.x+vUv.y)*120.0 + uTime*2.0);
          gl_FragColor = vec4(1.0, 0.22, 0.18, e*(0.26 + stripes*0.16)); }`,
    });
    const g = new THREE.PlaneGeometry(GRID, GRID);
    g.rotateX(-Math.PI / 2);
    this.mask = new THREE.Mesh(g, mat);
    this.mask.position.y = 0.04; this.mask.renderOrder = 2; this.mask.visible = false;
    this.scene.add(this.mask);
  }
  flushEvents() {
    const s = this.sim;
    for (const ev of s.events) {
      this.view.event(ev, s, this.troops);
      if (!this.view.quiet) this.dramatic(ev, s);
      if (ev.e === 'destroyed') { if (this.mode === 'battle') this.updateMask(); }
      if (ev.e === 'star' && this.mode === 'battle') { this.audio.star(ev.n); document.querySelectorAll('#score .stars svg')[ev.n - 1]?.classList.add('on'); this.flash(); }
      if (ev.e === 'start' && this.mode === 'battle') { $('clock').classList.remove('scout'); this.hint('The siege has begun!', 1800); }
      if (ev.e === 'end' && this.mode === 'battle') setTimeout(() => this.endBattle(), 1600);
      if (ev.e === 'power' && ev.type === 'rewind') this.flash();
    }
    s.events.length = 0;
  }
  flash() { const f = $('flash'); f.style.opacity = 1; setTimeout(() => (f.style.opacity = 0), 150); }
  battleFrame(dt) {
    const s = this.sim;
    if (!s.ended && !this.paused) {
      this.acc += dt * this.speed;
      let n = 0;
      while (this.acc >= TICK && n < 12) { step(s); this.flushEvents(); this.acc -= TICK; n++; }
    }
    const scout = s.phase === 'scout';
    $('clock').classList.toggle('scout', scout);
    $('phase').textContent = scout ? 'Scout' : 'Battle';
    $('timer').textContent = clock(scout ? s.scoutT : s.limit - s.battleT);
    $('pct').textContent = s.pct + '%';
    $('lSun').textContent = fmt(s.loot.sun);
    $('lAe').textContent = fmt(s.loot.aether);
    this.mask.material.uniforms.uTime.value = this.t;
  }
  endBattle() {
    if (this.mode !== 'battle' || this.endShown) return;
    this.endShown = true;
    const s = this.sim, d = this.data, o = this.battleOpts;
    if (!s.ended) applyInput(s, { k: 'end' });
    const r = s.result;
    this.rec.ticks = s.tick;
    // army: deployed troops are spent, the rest go home
    d.army.troops = { ...s.army.troops };
    if (s.army.used.keep) d.keep = {};
    d.army.powers = { ...s.army.powers };
    d.attacks++;
    let lootSun = 0, lootAe = 0, shards = 0, tro = 0, msg = '';
    if (o.kind !== 'friendly') {
      lootSun = St.gain('sun', r.loot.sun); lootAe = St.gain('aether', r.loot.aether);
    }
    if (o.kind === 'campaign') {
      const prev = d.campaign[o.index] || 0;
      if (r.stars > prev) d.campaign[o.index] = r.stars;
      if (r.stars > 0 && prev === 0) {
        const c = ISLANDS[o.index];
        lootSun += St.gain('sun', c.reward[0]); lootAe += St.gain('aether', c.reward[1]);
        shards = c.reward[2]; d.res.shard += shards;
        msg = 'First victory bonus!';
      }
    } else if (o.kind === 'online') {
      tro = this.netTrophies(o, r.stars, d.trophies);
      d.trophies = Math.max(0, d.trophies + tro);
      if (r.stars === 3) { shards = 5; d.res.shard += 5; }
      this.netSubmit(o, r, tro);
    } else if (o.kind === 'war') {
      this.netSubmit(o, r, 0);
    } else if (o.kind === 'rival') {
      tro = r.stars ? 8 + r.stars * 6 : -10;
      d.trophies = Math.max(0, d.trophies + tro);
      if (r.stars === 3) { shards = 5; d.res.shard += 5; }
    }
    if (r.stars) d.wins++;
    d.destroyed += s.destroyed;
    if (o.kind !== 'friendly') {
      if (r.stars) Prog.track('win'); Prog.track('wins', r.stars ? 1 : 0);
      Prog.track('stars', r.stars);
      Prog.track('defences', s.buildings.filter((b) => b.dead && b.def).length);
      Prog.track('destroyed', s.destroyed);
      if (s.coreDown) Prog.track('cores');
      Prog.addSeasonXp(10 + r.stars * 6);
    }
    d.xp += 5 + r.stars * 10;
    St.save();
    r.stars ? this.audio.victory() : this.audio.defeat();
    const win = r.stars > 0;
    const firstWin = o.kind === 'campaign' && msg;
    const showResult = () => this.resultModal(r, s, o, { lootSun, lootAe, shards, tro, msg, win });
    if (firstWin) { $('battle').classList.add('hidden'); this.playScene(ISLANDS[o.index].outro, () => { showResult(); if (o.index === ISLANDS.length - 1) this.toast('The Aeon is free. Thank you for playing the story!', 'good'); }); }
    else showResult();
  }
  resultModal(r, s, o, extra) {
    this.lastResult = [r, s, o, extra];
    const { lootSun, lootAe, shards, tro, msg, win } = extra;
    this.modal(win ? 'Victory' : 'Defeat', `<div class="result"><h1 class="${win ? 'win' : 'lose'}">${win ? 'Victory' : 'Defeat'}</h1>
      <div class="stars">${[0, 1, 2].map((k) => `<svg class="${k < r.stars ? 'on' : ''}" style="animation-delay:${k * 0.25}s"><use href="#i-star"/></svg>`).join('')}</div>
      <p class="sub" style="justify-content:center;font-size:16px">${r.pct}% destroyed${s.coreDown ? ' · Aeon Core fell' : ''}${msg ? ' · ' + msg : ''}</p>
      <div class="loot"><span>${ico('sun')}<b>${fmt(lootSun)}</b></span><span>${ico('aether')}<b>${fmt(lootAe)}</b></span>${shards ? `<span>${ico('shard')}<b>${shards}</b></span>` : ''}${o.kind === 'rival' || o.kind === 'online' ? `<span>${ico('#i-trophy')}<b>${tro > 0 ? '+' : ''}${tro}</b></span>` : ''}</div>
      <div class="btns"><button class="pillbtn" id="rWatch">${ico('#i-rewind')} Relive on the Timeline</button><button class="cta" id="rHome">Return home</button></div></div>`);
    $('mClose').classList.add('hidden');
    if (o.kind === 'campaign' && ISLANDS[o.index + 1] && win) {
      const nx = document.createElement('button'); nx.className = 'pillbtn gold'; nx.textContent = 'Next island ▸';
      nx.onclick = () => { $('mClose').classList.remove('hidden'); this.endShown = false; this.enterHome(); this.islandModal(o.index + 1); };
      $('mBody').querySelector('.btns').appendChild(nx);
    }
    { const hl = document.createElement('button'); hl.className = 'pillbtn'; hl.innerHTML = ico('#i-film') + ' Highlights';
      hl.onclick = () => { $('mClose').classList.remove('hidden'); this.closeModal(); const L = this.lastResult; this.startHighlights(this.rec, () => { this.mode = 'battle'; this.paused = true; $('replay').classList.add('hidden'); this.endShown = true; this.resultModal(...L); }); };
      $('mBody').querySelector('.btns').prepend(hl); }
    if (this.whenResult) { const f = this.whenResult; this.whenResult = null; setTimeout(f, 300); }
    $('rWatch').onclick = () => { $('mClose').classList.remove('hidden'); this.startReplay(this.rec); };
    $('rHome').onclick = () => { $('mClose').classList.remove('hidden'); this.endShown = false; this.enterHome(); };
  }

  applyEcho(echo, before, after) {
    const d = this.data;
    const better = after.stars > before.stars || after.pct > before.pct;
    this.toast(`Time Echo: ${after.stars}★ ${after.pct}% (was ${before.stars}★ ${before.pct}%)`, better ? 'good' : '');
    if (echo.kind === 'campaign' && after.stars > (d.campaign[echo.index] || 0)) {
      const prev = d.campaign[echo.index] || 0;
      d.campaign[echo.index] = after.stars;
      if (!prev) { const c = ISLANDS[echo.index]; St.gain('sun', c.reward[0]); St.gain('aether', c.reward[1]); d.res.shard += c.reward[2]; this.toast(`${c.name} conquered through time!`, 'good'); }
      St.save();
    }
  }
  // big moments feel big: a tiny freeze on heavy hits, slow motion when the Core falls, battle cries
  dramatic(ev, s) {
    if (ev.e === 'destroyed') {
      const b = s.buildings[ev.id];
      if (b.type === 'core') { this.slowmo = 1.6; this.hitStop = 0.12; this.rig.shake(0.8); this.bark('The Core has fallen!', b.cx + OFF, 5, b.cz + OFF, '#ffe7a3'); }
      else if (!b.wall && b.size >= 3) this.hitStop = Math.max(this.hitStop || 0, 0.05);
    }
    if (ev.e === 'phase2') { this.slowmo = 2.2; this.hitStop = 0.2; this.bark('Time obeys ME!', 0, 4.5, 0, '#c9d8ff'); }
    if (ev.e === 'bossdown') { this.slowmo = 2.4; this.hitStop = 0.2; }
    if (ev.e === 'ability') {
      this.hitStop = 0.08;
      const lines = { kairo: ['Time, stand still!', 'Hold your breath, towers.'], valka: ['For the Aeon!', 'Come and face me!'], gear: ['Target locked.', 'Fire everything!'] };
      const L = lines[ev.type]; if (L) this.bark(L[(s.tick >> 3) % L.length], ev.x + OFF, 2.6, ev.z + OFF, '#fff');
    }
    if (ev.e === 'deploy' && ev.hero) {
      const lines = { kairo: 'The hour is mine.', valka: 'Valka rides!', gear: 'Gears turning.' };
      this.bark(lines[ev.type] || '', ev.x + OFF, 2.6, ev.z + OFF, '#fff');
      this.audio.tone(ev.type === 'valka' ? 330 : 220, 0.25, 'sawtooth', 0.06, 1.3);
    }
  }
  bark(text, x, y, z, color) {
    if (!text || this.noRender) return;
    const p = this.screenOf(x, y, z);
    if (!p) return;
    const el = document.createElement('div');
    el.className = 'bark'; el.textContent = text; el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    if (color && color !== '#fff') { el.style.background = color; }
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  // ------------------------------------------------------------ replay (the timeline)
  startReplay(rec, opts = {}) {
    if (!opts.highlights) Prog.track('replay');
    this.closeModal();
    $('mClose').classList.remove('hidden');
    this.endShown = false;
    for (const id of ['home', 'battle']) $(id).classList.add('hidden');
    $('replay').classList.remove('hidden');
    this.mode = 'replay';
    this.rec = rec;
    this.mask.visible = false;
    this.view.setBase(rec.base.buildings, { clan: rec.clan || 0, battle: true, boss: rec.base.boss?.type }); this.shadowTick = 0;
    this.world.setBiome(rec.biome || 'meadow');
    this.audio.setTheme(rec.biome && rec.biome !== 'meadow' ? rec.biome : 'battle', true);
    this.view.battle = true; this.view._wallDead = 0;
    this.troops.clear();
    this.rStatic = createBattle(rec.base, rec.army, rec.seed).static;
    // figure out the length (and cache snapshots on the way)
    const s = createBattle(rec.base, rec.army, rec.seed);
    this.snaps = [snapshot(s)];
    let k = 0;
    const inputs = rec.inputs;
    while (!s.ended && s.tick < 30 * 200) {
      while (k < inputs.length && inputs[k].tick === s.tick) applyInput(s, inputs[k++]);
      step(s); s.events.length = 0;
      if (s.tick % SNAP_EVERY === 0) this.snaps.push(snapshot(s));
      if (k >= inputs.length && s.phase === 'battle' && s.troops.every((t) => t.dead) && Object.values(s.army.troops).every((n) => !n)) break;
    }
    this.rLen = s.tick + 30;
    this.sim = restore(this.snaps[0], this.rStatic);
    this.rPlaying = true; this.speed = 1; this.acc = 0;
    $('rName').textContent = rec.title;
    $('rPlay').innerHTML = ico('#i-pause');
    document.querySelectorAll('#rSpeed button').forEach((b) => b.classList.toggle('on', b.dataset.s === '1'));
    // star / destruction markers on the track
    const an = this.analyzeReplay(rec);
    this.moments = an.moments;
    this.rLen = Math.max(this.rLen, an.len);
    this.renderMarks();
    this.director = !!opts.highlights;
    $('rCam').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.c === 'director' && this.director));
    $('rEcho').classList.toggle('hidden', !rec.mine || !!rec.echoed);
    this.rig.minPitch = 0.12; this.rig.maxPitch = 1.5;
    this.rig.set(0, 0, this.rig.want.yaw, 0.55, 36);
    this.hint('Drag the timeline to move through time. Tap a defence to look through it.', 4000);
  }
  seek(tick) {
    tick = Math.max(0, Math.min(this.rLen, Math.round(tick)));
    const si = Math.min(this.snaps.length - 1, Math.floor(tick / SNAP_EVERY));
    const from = tick >= this.sim.tick && tick - this.sim.tick < SNAP_EVERY * 2 ? null : this.snaps[si];
    if (from) this.sim = restore(from, this.rStatic);
    runTo(this.sim, this.rec.inputs, tick);
    // rebuild visuals quietly at the new moment
    this.view.fx.clear(); this.view.smoke.clear(); this.view.bolts.clear(); this.view.projs.clear(); this.view.debris.clear(); this.view.scorch.count = 0;
    this.view.quiet = true;
    this.troops.ghosts = [];
    this.acc = 0;
  }
  replayFrame(dt) {
    const s = this.sim;
    if (this.rPlaying && s.tick < this.rLen) {
      this.acc += dt * this.speed;
      let n = 0;
      const k0 = s.tick;
      while (this.acc >= TICK && n < 40 && s.tick < this.rLen) {
        const ins = this.rec.inputs;
        for (const inp of ins) if (inp.tick === s.tick) applyInput(s, inp);
        if (!s.ended) step(s); else s.tick++;
        this.flushEvents();
        this.acc -= TICK; n++;
      }
    }
    if (s.tick >= this.rLen) { this.rPlaying = false; $('rPlay').innerHTML = ico('#i-play'); if (this.recorder) this.recorder.stop(); }
    this.directorUpdate(dt);
    this.reelFrame();
    if (!this.scrubbing) {
      const v = (s.tick / this.rLen) * 1000;
      $('rSlider').value = v;
      $('rSlider').style.setProperty('--p', v / 10 + '%');
    }
    $('rTime').textContent = clock(Math.max(0, s.tick * TICK - (s.t - s.battleT)));
  }
  replayTap(x, y) {
    if (this.echoPick) { this.echoPlace(this.rig.ground(x, y)); return; }
    const ray = this.rig.ray(x, y);
    const hits = ray.intersectObjects(this.view.items.filter((i) => !i.dead && BUILDINGS[i.type].cat === 'defence').map((i) => i.group), true);
    if (hits.length) {
      let o = hits[0].object; while (o.parent && !this.view.items.find((i) => i.group === o)) o = o.parent;
      const it = this.view.items.find((i) => i.group === o);
      if (it) this.povOn(it);
    }
  }

  // ------------------------------------------------------------ raids on you
  checkRaid() {
    const d = this.data;
    if (Net.isOn()) return; // online: real players raid you instead
    if (this.mode !== 'home' || Date.now() < d.nextRaid || d.base.length < 6 || Prog.shieldLeft() > 0) return;
    const strength = Math.max(1, Math.min(10, St.coreLevel() - 0.3 + Math.random() * 0.8 + d.trophies / 4000));
    const seed = (Math.random() * 1e9) >>> 0;
    const pool = { sun: Math.floor(d.res.sun * 0.2), aether: Math.floor(d.res.aether * 0.2) };
    const raid = simulateRaid(d.base.filter((b) => b.lvl > 0), pool, strength, seed, { garrison: d.keep, garrisonLvl: 2 });
    const r = raid.result;
    const lost = { sun: Math.min(d.res.sun, r.loot.sun), aether: Math.min(d.res.aether, r.loot.aether) };
    d.res.sun -= lost.sun; d.res.aether -= lost.aether;
    const tro = r.stars ? -(6 + r.stars * 4) : 9;
    d.trophies = Math.max(0, d.trophies + tro);
    const { findRival: _f, ...rest } = {};
    const who = findRival(St.coreLevel(), d.trophies, seed);
    d.log.unshift({ when: Date.now(), name: who.name, clan: who.clan, emblem: who.emblem, color: who.color, stars: r.stars, pct: r.pct, lost, tro, seen: false, base: raid.base, army: raid.army, seed: raid.seed, inputs: raid.inputs });
    d.log = d.log.slice(0, 12);
    d.nextRaid = Date.now() + (12 + Math.random() * 18) * 60 * 1000;
    const sh = Prog.giveShield(r.stars);
    if (!r.stars) Prog.track('defended');
    if (sh) setTimeout(() => this.toast(`A shield protects you for ${sh} hours`, 'good'), 2800);
    St.save();
    this.toast(r.stars ? `${who.name} of the ${who.clan} raided your citadel!` : `Your defences drove off ${who.name}!`, r.stars ? 'err' : 'good');
    this.refreshHud(true);
  }

  // ------------------------------------------------------------ UI wiring
  bindUI() {
    $('btnBegin').onclick = () => this.begin();
    $('btnAttack').onclick = () => { this.audio.start(); this.audio.click(); this.attackModal(); };
    $('btnShop').onclick = () => { this.audio.click(); this.shopModal(); };
    $('btnArmy').onclick = () => { this.audio.click(); this.armyModal(); };
    $('btnClan').onclick = () => { this.audio.click(); this.clanModal(); };
    $('btnLog').onclick = () => { this.audio.click(); this.logModal(); };
    $('btnSettings').onclick = () => { this.audio.click(); this.settingsModal(); };
    $('btnQuests').onclick = () => { this.audio.click(); this.questsModal(); };
    $('btnEdit').onclick = () => { this.audio.click(); this.enterEdit(); };
    $('profile').onclick = () => { this.audio.click(); this.profileModal(); };
    $('editBar').onclick = (e) => { const b = e.target.closest('[data-e]'); if (b) this.editAction(b.dataset.e); };
    $('mClose').onclick = () => { this.audio.click(); this.closeModal(); };
    $('modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal' && !$('mClose').classList.contains('hidden')) this.closeModal(); });
    $('selBtns').onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) this.selAction(b.dataset.a); };
    $('placeOk').onclick = () => this.finishPlacing(true);
    $('placeNo').onclick = () => this.finishPlacing(false);
    $('btnEnd').onclick = () => {
      if (this.sim.phase === 'scout' && !this.sim.deployedAny) { this.enterHome(); return; }
      this.modal('End the battle?', `<p class="desc">Your remaining troops go home. Destruction so far counts.</p><div class="btns"><button class="pillbtn" id="eNo">Keep fighting</button><button class="pillbtn danger" id="eYes">End battle</button></div>`);
      $('eNo').onclick = () => this.closeModal();
      $('eYes').onclick = () => { this.closeModal(); applyInput(this.sim, { k: 'end' }); this.rec.inputs.push({ tick: this.sim.tick, k: 'end' }); this.flushEvents(); };
    };
    const segSpeed = (el, cb) => el.querySelectorAll('button').forEach((b) => (b.onclick = () => { el.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); cb(+b.dataset.s); this.audio.click(); }));
    segSpeed($('speedSeg'), (v) => { this.speed = v; this.hint(v < 1 ? 'Chrono Lens: time slowed' : v > 1 ? 'Time sped up' : 'Normal time', 1200); });
    segSpeed($('rSpeed'), (v) => (this.speed = v));
    const cams = (el) => el.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const c = b.dataset.c;
      this.audio.click();
      if (c === 'photo') return this.photoOn();
      if (c === 'director') { this.director = !this.director; b.classList.toggle('on', this.director); this.dirT = 99; this.hint(this.director ? 'Director camera: it finds the action for you' : 'Director camera off', 1800); return; }
      this.director = false; el.querySelector('[data-c="director"]')?.classList.remove('on');
      this.rig.pov = null;
      if (c === 'free') { this.rig.orbit = !this.rig.orbit; b.classList.toggle('on', this.rig.orbit); this.hint(this.rig.orbit ? 'Free camera: one finger now orbits around the island' : 'One finger pans again', 2200); }
      if (c === 'top') { this.rig.follow = null; this.rig.set(0, 0, this.rig.want.yaw, 1.45, 44); }
      if (c === 'follow') {
        const alive = this.sim.troops.filter((t) => !t.dead);
        if (!alive.length) return this.hint('No troops on the field yet', 1500);
        this.followIdx = ((this.followIdx || 0) + 1) % alive.length;
        const id = alive[this.followIdx].id;
        this.rig.follow = () => { const t = this.sim.troops.find((q) => q.id === id); return t && !t.dead ? { x: t.x + OFF, z: t.z + OFF } : null; };
        this.rig.set(alive[this.followIdx].x + OFF, alive[this.followIdx].z + OFF, this.rig.want.yaw, 0.35, 12);
        this.hint(`Following ${(TROOPS[alive[this.followIdx].type] || HEROES[alive[this.followIdx].type]).name}. Tap again for the next troop.`, 2000);
      }
    }));
    cams($('camSeg')); cams($('rCam'));
    $('rPlay').onclick = () => { this.rPlaying = !this.rPlaying; if (this.rPlaying && this.sim.tick >= this.rLen) this.seek(0); $('rPlay').innerHTML = ico(this.rPlaying ? '#i-pause' : '#i-play'); };
    const sl = $('rSlider');
    sl.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.scrubbing = true; });
    sl.addEventListener('input', () => { this.scrubbed = true; sl.style.setProperty('--p', sl.value / 10 + '%'); this.seek((sl.value / 1000) * this.rLen); });
    sl.addEventListener('change', () => (this.scrubbing = false));
    addEventListener('pointerup', () => (this.scrubbing = false));
    $('rExit').onclick = () => { if (this.recorder) this.recorder.stop(); if (this.reel) { const f = this.reel.after; this.reel = null; $('replay').classList.remove('reel'); this.director = false; if (f) return f(); } this.enterHome(); };
    $('rEcho').onclick = () => { this.audio.click(); this.echoOpen(); };
    $('rRec').onclick = () => { this.audio.click(); this.recToggle(); };
    document.querySelectorAll('.hud, #modal, #toasts').forEach((el) => el.addEventListener('pointerdown', (e) => { if (e.target !== el) e.stopPropagation(); }));
  }
  // Android back button
  back() {
    if (this.photo) { this.photoOff(); return 'ok'; }
    if (this.editing) { this.exitEdit(); return 'ok'; }
    if (!$('modal').classList.contains('hidden') && !$('mClose').classList.contains('hidden')) { this.closeModal(); return 'ok'; }
    if (this.placing) { this.finishPlacing(false); return 'ok'; }
    if (this.mode === 'replay') { this.enterHome(); return 'ok'; }
    if (this.mode === 'battle') { $('btnEnd').click(); return 'ok'; }
    if (this.selected) { this.selected = null; this.hideSel(); return 'ok'; }
    return 'exit';
  }
  onHide() { St.save(); }

  // ------------------------------------------------------------ main loop
  // Auto graphics tier: watch the real frame rate and step quality down on slow phones.
  autoTier(ms) {
    if (this.data.settings.quality !== 'auto' || this.noRender || document.hidden || ms > 250 || (this.mode !== 'home' && this.mode !== 'battle' && this.mode !== 'replay')) { this.fpsAcc = null; return; }
    const A = (this.fpsAcc ||= { t: 0, n: 0, warm: 0 });
    if (A.warm < 2000) { A.warm += ms; return; }
    A.t += ms; A.n++;
    if (A.t < 4000) return;
    const fps = (A.n * 1000) / A.t; A.t = 0; A.n = 0;
    this.fpsSeen = fps;
    if (fps < 40 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.5); this.renderer.setPixelRatio(this.pr); this.resize(); }
    else if (fps < 45 && this.post) { this.post = null; }
    else if (fps < 34 && this.world.sun.castShadow) { this.world.sun.castShadow = false; this.toast('Graphics lowered for smooth play', ''); }
  }
  homeSky() {
    if (this.data.settings.daynight === false) return 'meadow';
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h >= 6.5 && h < 17.5 ? 'meadow' : (h >= 17.5 && h < 19.5) || (h >= 5 && h < 6.5) ? 'dusk' : 'night';
  }
  frame() {
    const now = performance.now();
    this.autoTier(now - this.last);
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    if (this.titleSpin) { this.rig.want.yaw += dt * 0.06; }
    let vdt = dt;
    if (this.mode === 'home') {
      if (this._tickT === undefined || now - this._tickT > 500) {
        this._tickT = now;
        const done = St.tick();
        if (done.length) { for (const b of done) this.toast(b.research ? `${(TROOPS[b.research.type] || POWERS[b.research.type]).name} researched to level ${b.research.to}!` : b.cleared ? `Cleared! ${b.upg?.reward ? '+' + b.upg.reward + ' Chrono Shards' : ''}` : `${BUILDINGS[b.type].name} ${b.lvl === 1 && !b.upg ? 'built' : 'reached level ' + b.lvl}!`, 'good'); this.audio.upgrade(); St.save(); this.rebuildHome(); }
        if (this.modalKind === 'army' && this.data.queue.length && now - (this._armyT || 0) > 1000) { this._armyT = now; this.armyModal(); }
        if (now - (this._raidT || 0) > 30000) { this._raidT = now; this.checkRaid(); }
      }
      this.refreshHud();
      this.view.update(dt, this.t, null, this.camera);
      // under construction: scaffolding feel (sink + hammer dust)
      for (const it of this.view.items) {
        const b = this.data.base[it.i];
        if (b?.upg && Math.random() < dt * 3) this.view.smoke.add({ x: it.group.position.x + (Math.random() - 0.5) * it.size, y: 0.5, z: it.group.position.z + (Math.random() - 0.5) * it.size, vx: 0, vy: 0.6, vz: 0, life: 1, size: 0.6, grow: 1, color: [0.75, 0.68, 0.56], alpha: 0.5 });
        if (b) it.fill = b.type === 'vault' ? Math.min(1, this.data.res.sun / St.capacity('sun')) : b.type === 'tank' ? Math.min(1, this.data.res.aether / St.capacity('aether')) : 0.7;
      }
    } else if (this.mode === 'battle' || this.mode === 'replay') {
      const baseSpeed = this.speed;
      if (this.hitStop > 0) { this.hitStop -= dt; this.speed = 0; }
      else if (this.slowmo > 0) { this.slowmo -= dt; this.speed = baseSpeed * 0.3; }
      if (this.mode === 'battle') this.battleFrame(dt); else this.replayFrame(dt);
      vdt = dt * Math.min(1, this.speed);
      this.speed = baseSpeed;
      if (this.mode === 'replay' && !this.rPlaying) vdt = 0;
      if (this.view.quiet) { this.view.quietSync = true; }
      this.view.update(vdt, this.t, this.sim, this.camera);
      this.view.quiet = false;
      this.troops.sync(this.sim, vdt, this.t, this.camera, this.view.fx);
      if (this.view.shake > 0) { this.rig.shake(this.view.shake); this.view.shake = 0; }
      if (this.mode === 'battle' && this._tr !== this.sim.tick && this.sim.tick % 15 === 0) { this._tr = this.sim.tick; this.refreshTray(); }
    } else {
      this.view.update(dt, this.t, null, this.camera);
    }
    this.view.endBars();
    this.world.update(dt, this.t);
    this.rig.update(dt);
    this.updateChips();
    if (this.tutCheck) { this.tutCheck(); this.spotPlace?.(); }
    if (this.cineSpin) this.rig.want.yaw += dt * 0.12;
    if (!this.renderer.shadowMap.autoUpdate && ((this.shadowTick = (this.shadowTick || 0) + 1) % (this.mode === 'battle' || this.mode === 'replay' ? 4 : 15) === 0 || this.shadowTick < 3)) this.renderer.shadowMap.needsUpdate = true;
    if (!this.noRender) { if (this.post) this.post.render(this.scene, this.camera); else this.renderer.render(this.scene, this.camera); }
  }
}

function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  return Math.floor(s / 86400) + ' d ago';
}

installFourD(Game.prototype);
installNet(Game.prototype, EMBLEMS);
const game = new Game();
window.game = game;
game.boot();
