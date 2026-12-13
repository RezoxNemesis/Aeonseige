// Draws a base (home or enemy) and a battle on top of it.
import * as THREE from '../vendor/three.js';
import { BUILDINGS, TROOPS, HEROES, POWERS, GRID } from './data.js';
import { buildingModel, TroopRig, Blobs, Walls, CLAN_COLORS, C } from './models.js';
import { Particles, Debris, Bolts, Projectiles, Bars, ringMesh } from './fx.js';

export const OFF = -GRID / 2; // tile -> world offset
const camQ = new THREE.Quaternion();

export class BaseView {
  constructor(world, audio) {
    this.world = world;
    this.scene = world.scene;
    this.audio = audio;
    this.items = [];
    this.walls = new Walls(this.scene);
    this.fx = new Particles(this.scene, 2500, true);
    this.smoke = new Particles(this.scene, 1500, false);
    this.debris = new Debris(this.scene);
    this.bolts = new Bolts(this.scene);
    this.beams = new Bolts(this.scene, 0xff8a30, 0.05);
    this.projs = new Projectiles(this.scene);
    this.bars = new Bars(this.scene);
    // scorch marks stay on the ground for the whole battle
    const sc = document.createElement('canvas'); sc.width = sc.height = 64;
    const sx = sc.getContext('2d'); const gr = sx.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(20,12,8,0.85)'); gr.addColorStop(0.55, 'rgba(30,20,12,0.5)'); gr.addColorStop(1, 'rgba(30,20,12,0)');
    sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    this.scorch = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }), 240);
    this.scorch.count = 0; this.scorch.renderOrder = 1; this.scorch.frustumCulled = false;
    this.scene.add(this.scorch);
    this.rubble = new THREE.Group();
    this.scene.add(this.rubble);
    this.zones = [];
    this.shake = 0;
    this.clan = 0;
  }

  // records: [{type,lvl,x,z}] ; opts.clan colour index
  setBase(records, opts = {}) {
    this.clear();
    this.clan = opts.clan || 0;
    this.records = records;
    records.forEach((r, i) => {
      if (r.type === 'wall') return;
      const g = buildingModel(r.type, r.lvl, this.clan);
      const size = BUILDINGS[r.type].size;
      g.position.set(r.x + size / 2 + OFF, 0, r.z + size / 2 + OFF);
      this.scene.add(g);
      const it = { i, rec: r, group: g, anim: g.userData.anim, size, type: r.type, stage: 0, smokeT: Math.random(), recoil: 0, flash: 0, dead: false, trap: BUILDINGS[r.type].cat === 'trap' };
      if (it.trap && opts.battle) g.visible = false;
      if (r.type === 'core' && opts.boss === 'crawler') {
        // the Crawling Keep stands on four iron legs
        it.legs = [];
        for (let k = 0; k < 4; k++) {
          const leg = new THREE.Group();
          const a = k * Math.PI / 2 + Math.PI / 4;
          leg.position.set(Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1);
          const upper = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.6, 0.35), new THREE.MeshStandardMaterial({ color: 0x3a3d45, metalness: 0.7, roughness: 0.4 }));
          upper.position.y = 0.8; leg.add(upper);
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, metalness: 0.6, roughness: 0.5 }));
          foot.position.y = 0.1; leg.add(foot);
          g.add(leg); it.legs.push(leg);
        }
        g.children.forEach((c) => { if (!it.legs.includes(c)) c.position.y += 1.2; });
        g.userData.height += 1.2;
      }
      if (BUILDINGS[r.type].cat === 'defence') {
        it.ring = ringMesh(0x6ff6e6, size / 2 + 0.25, { inner: 0.9 });
        it.ring.position.set(g.position.x, 0.06, g.position.z);
        this.scene.add(it.ring);
      }
      this.items.push(it);
    });
    this.refreshWalls();
    this.scatter(records);
    this.byIndex = new Map(this.items.map((it) => [it.i, it]));
    this.shadowLod();
  }
  // Shadow level of detail: below High, small parts (lamps, flags, gems, trim) do not cast shadows,
  // which roughly halves the shadow pass on a full base without changing how it looks from play distance.
  shadowLod() {
    if (this.world.quality === 'high') return;
    const minR = this.world.quality === 'low' ? 1.2 : 0.55;
    for (const it of this.items) it.group.traverse((m) => {
      if (!m.isMesh || !m.castShadow || !m.geometry) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const sc = Math.max(m.scale.x, m.scale.y, m.scale.z) * Math.max(it.group.scale.x, 1);
      if (m.geometry.boundingSphere.radius * sc < minR) m.castShadow = false;
    });
  }
  // grass tufts and flowers on every free tile
  scatter(records) {
    if (!this.tufts) {
      const g = new THREE.ConeGeometry(0.06, 0.32, 3);
      g.translate(0, 0.16, 0);
      this.tufts = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 2600);
      this.tufts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2600 * 3), 3);
      this.tufts.receiveShadow = true;
      this.scene.add(this.tufts);
    }
    const occ = new Set();
    for (const r of records) { const s = BUILDINGS[r.type].size; for (let x = r.x - 0; x < r.x + s; x++) for (let z = r.z; z < r.z + s; z++) occ.add(x + ',' + z); }
    let n = 0, seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < 4000 && n < 2600; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (GRID / 2 + 0.6);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (occ.has(Math.floor(x - OFF) + ',' + Math.floor(z - OFF))) continue;
      const flower = rnd() < 0.08;
      for (let k = 0; k < (flower ? 1 : 3) && n < 2600; k++) {
        m.compose(v.set(x + (rnd() - 0.5) * 0.25, 0, z + (rnd() - 0.5) * 0.25), q.setFromEuler(e.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5)), sc.setScalar(flower ? 0.7 : 0.6 + rnd() * 0.8));
        this.tufts.setMatrixAt(n, m);
        if (flower) c.set([0xf06fa4, 0xf2d64b, 0xffffff, 0xc9a2ff][Math.floor(rnd() * 4)]);
        else c.setRGB(0.25 + rnd() * 0.15, 0.45 + rnd() * 0.15, 0.12);
        this.tufts.instanceColor.setXYZ(n++, c.r, c.g, c.b);
      }
    }
    this.tufts.count = n;
    this.tufts.instanceMatrix.needsUpdate = true; this.tufts.instanceColor.needsUpdate = true;
  }
  refreshWalls(states) {
    const walls = [];
    this.records.forEach((r, i) => { if (r.type === 'wall') walls.push({ x: r.x, z: r.z, lvl: r.lvl, dead: states ? states[i].dead : false }); });
    this.walls.set(walls, OFF);
  }
  clear() {
    for (const it of this.items) { this.scene.remove(it.group); if (it.ring) this.scene.remove(it.ring); disposeGroup(it.group); }
    this.items = [];
    for (const z of this.zones) this.scene.remove(z.mesh);
    this.zones = [];
    this.rubble.clear();
    if (this.scorch) this.scorch.count = 0;
    this.fx.clear(); this.smoke.clear(); this.debris.clear(); this.bolts.clear(); this.beams.clear(); this.projs.clear();
    this.bars.begin(); this.bars.end();
  }
  item(i) { return this.byIndex?.get(i); }

  // idle animation everywhere (spinning crystals, rift, fire...)
  animate(dt, t, it, b) {
    const a = it.anim;
    if (a.spin) { a.spin.rotation.y = t * 0.8; a.spin.position.y = 4.6 + Math.sin(t * 1.5) * 0.15; }
    if (a.wheel) a.wheel.rotation.x = t * 1.5;
    if (a.orbs) { a.orbs.rotation.y = t * 0.8; a.orbs.position.y = 1.1 + ((t * 0.4) % 1) * 0.8; }
    if (a.rift) a.rift.rotation.z = t * 1.2;
    if (a.fire) { a.fire.scale.y = 1 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.1; if (Math.random() < dt * 8) this.fx.add({ x: it.group.position.x, y: 0.9, z: it.group.position.z, vx: (Math.random() - 0.5) * 0.3, vy: 1.2, vz: (Math.random() - 0.5) * 0.3, life: 0.7, size: 0.18, color: [1, 0.6, 0.2] }); }
    if (a.liquid) a.liquid.scale.y = it.fill ?? 0.8;
    if (a.fill) a.fill.scale.setScalar(0.4 + (it.fill ?? 0.6) * 0.8);
    if (a.atom) { a.atom.rotation.y = t * 2; a.atom.rotation.x = Math.sin(t) * 0.6; }
    if (a.gem) { a.gem.rotation.y = t * 2; a.gem.position.y = 3.8 + Math.sin(t * 2) * 0.12; }
    if (a.crown) { a.crown.rotation.y = t * 0.8; }
    if (a.clock) a.clock.forEach((r, k) => { r.rotation.x = Math.PI / 2 + Math.sin(t * 0.7 + k) * 0.3; r.rotation.z = t * (k ? -1.4 : 0.9); });
    if (!b) {
      // home: defences slowly scan the horizon, fully charged
      if (a.turret) a.turret.rotation.y = Math.sin(t * 0.3 + it.i) * 1.2;
      this.reload(it, 1, t, false);
    }
  }

  // show how charged a defence is: rings, glow, crystals, heat
  reload(it, frac, t, frozen) {
    const a = it.anim;
    if (it.ring) {
      const u = it.ring.material.uniforms;
      u.uFrac.value = frac;
      u.uColor.value.set(frozen ? 0x7fd8ff : frac >= 1 ? 0xffd36a : 0x6ff6e6);
      u.uAlpha.value = this.battle ? 0.95 : 0.35;
    }
    if (a.rings) a.rings.forEach((r, k) => {
      const on = frac >= (k + 1) / 3;
      r.material.opacity = on ? 1 : 0.15;
      r.rotation.z = t * (k % 2 ? -2 : 2);
      r.scale.setScalar(on ? 1 + it.flash * 0.6 : 0.85);
    });
    if (it.type === 'beam' && it.anim.turret) it.anim.turret.children.forEach((m) => { if (m.material === undefined) return; });
    if (a.heat) a.heat.emissiveIntensity = Math.max(0, 1 - frac) * 2.2;
    if (a.barrel) a.barrel.position.z = 0.1 - it.recoil * 0.35;
    if (a.lances) a.lances.forEach((l, k) => { l.visible = frac >= 0.33 * (k + 1) - 0.01 || it.burstShown > k; l.position.y = 0.75 + (frac >= 1 ? Math.sin(t * 4 + k) * 0.03 : 0); });
    if (a.comet) { a.comet.scale.setScalar(Math.max(0.05, frac)); a.comet.rotation.y = t * 3; }
    if (a.orbMat) { a.orbMat.color.setRGB(0.4 + frac * 0.6, 0.6 + frac * 0.4, 1); it.anim.orb.scale.setScalar(0.6 + frac * 0.5 + (frac >= 1 ? Math.sin(t * 20) * 0.05 : 0)); }
  }

  // ---------------------------------------------------------------- battle sync
  syncBattle(s, dt, t, camera) {
    this.battle = true;
    camQ.copy(camera.quaternion);
    this.bars.begin();
    for (const it of this.items) {
      const b = s.buildings[it.i];
      if (it.trap) { it.group.visible = false; continue; }
      if (b.dead) {
        if (!it.dead) this.destroy(it, b);
        continue;
      }
      if (it.dead) this.revive(it); // timeline went backwards
      if (this.quiet && b.hp >= b.maxHp * 0.7 && it.stage) { it.stage = 0; it.group.rotation.z = 0; this.tint(it, 1); }
      const d = BUILDINGS[b.type];
      it.recoil = Math.max(0, it.recoil - dt * 4);
      it.flash = Math.max(0, it.flash - dt * 3);
      if (it.anim.turret && !b.frozen) it.anim.turret.rotation.y = b.aim;
      if (b.mover) {
        it.group.position.x = b.cx + OFF; it.group.position.z = b.cz + OFF;
        it.group.rotation.y = b.aim;
        if (it.legs) it.legs.forEach((l, k) => { l.rotation.x = Math.sin(t * 3 + k * Math.PI / 2) * 0.35; l.position.y = Math.max(0, Math.sin(t * 3 + k * Math.PI / 2)) * 0.3; });
        if (Math.random() < dt * 6) this.smoke.add({ x: it.group.position.x + (Math.random() - 0.5) * 3, y: 0.2, z: it.group.position.z + (Math.random() - 0.5) * 3, vx: 0, vy: 0.4, vz: 0, life: 1.2, size: 0.8, grow: 1.5, color: [0.75, 0.6, 0.42], alpha: 0.5 });
      }
      if (!b.frozen || !this.frozenAnim) this.animate(b.frozen ? 0 : dt, b.frozen ? it.frozenT ?? t : t, it, b);
      if (!b.frozen) it.frozenT = t;
      if (d.cat === 'defence') this.reload(it, d.rate ? Math.min(1, 1 - Math.max(0, b.cool) / d.rate) : 1, t, b.frozen);
      if (b.frozen && Math.random() < dt * 6) this.fx.add({ x: it.group.position.x + (Math.random() - 0.5) * it.size, y: Math.random() * 2.5, z: it.group.position.z + (Math.random() - 0.5) * it.size, vx: 0, vy: 0.1, vz: 0, life: 0.8, size: 0.2, color: [0.6, 0.9, 1] });
      // damage states: shake when hit, cracks and smoke, chunks falling off
      const frac = b.hp / b.maxHp;
      it.group.position.y = b.hitT > 0 ? (Math.random() - 0.5) * 0.06 : 0;
      const stage = frac < 0.35 ? 2 : frac < 0.7 ? 1 : 0;
      if (stage !== it.stage && this.quiet) { it.stage = stage; it.group.rotation.z = stage === 2 ? 0.03 : stage ? 0.012 : 0; this.tint(it, [1, 0.8, 0.6][stage]); }
      if (stage > it.stage) {
        it.stage = stage;
        // the roof goes first: the highest blocks break away
        const ch = it.group.userData.chunks, top = [...ch].sort((a, b) => b.y - a.y).slice(0, Math.max(2, Math.ceil(ch.length * (stage === 2 ? 0.3 : 0.12))));
        this.debris.shatter(top, it.group.position.x, it.group.position.z, it.group.rotation.y, stage === 2 ? 0.7 : 0.45, 0.8, stage === 2 ? 16 : 8);
        this.tint(it, [1, 0.8, 0.6][stage]);
        this.dust(it.group.position.x, it.group.position.z, it.size * 0.6, 14);
        it.group.rotation.z = stage === 2 ? 0.03 : 0.012;
      }
      if (stage > 0) {
        it.smokeT -= dt;
        if (it.smokeT <= 0) {
          it.smokeT = stage === 2 ? 0.12 : 0.3;
          const h = it.group.userData.height * 0.7;
          this.smoke.add({ x: it.group.position.x + (Math.random() - 0.5) * it.size * 0.5, y: h, z: it.group.position.z + (Math.random() - 0.5) * it.size * 0.5, vx: 0.4, vy: 1.0, vz: 0.1, life: 2.4, size: 0.9, grow: 2.5, color: stage === 2 ? [0.18, 0.16, 0.16] : [0.45, 0.42, 0.4], alpha: 0.55, drag: 0.98 });
          if (stage === 2) this.fx.add({ x: it.group.position.x + (Math.random() - 0.5) * it.size * 0.4, y: h * 0.8, z: it.group.position.z + (Math.random() - 0.5) * it.size * 0.4, vx: 0, vy: 1.4, vz: 0, life: 0.5, size: 0.5, color: [1, 0.45, 0.12], alpha: 0.9 });
        }
      }
      if (frac < 1 && !b.wall) this.bars.push(it.group.position.x, it.group.userData.height + 0.6, it.group.position.z, it.size * 0.55, frac, frac > 0.5 ? 0x7fe08a : frac > 0.25 ? 0xf2c14e : 0xe0603a, camQ);
    }
    // walls
    if (this._wallDead !== s.buildings.filter((b) => b.wall && b.dead).length) {
      this._wallDead = s.buildings.filter((b) => b.wall && b.dead).length;
      this.refreshWalls(s.buildings);
    }
    for (const b of s.buildings) if (b.wall && !b.dead && b.hp < b.maxHp) this.bars.push(b.cx + OFF, 1.5, b.cz + OFF, 0.7, b.hp / b.maxHp, 0xf2c14e, camQ);
  }

  destroy(it, b) {
    it.dead = true;
    it.group.visible = false;
    if (it.ring) it.ring.visible = false;
    const x = it.group.position.x, z = it.group.position.z;
    if (!this.quiet) {
      this.addScorch(x, z, it.size * 0.75);
      this.debris.shatter(it.group.userData.chunks, x, z, it.group.rotation.y, 1.1, 1, it.size >= 4 ? 70 : 36);
      this.dust(x, z, it.size, 40);
      this.fx.burst(x, 1, z, 30, { speed: 6, life: 0.6, size: 0.35, color: [1, 0.7, 0.3], grav: 6 });
    }
    // rubble pile stays behind
    const pile = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x5e5248, roughness: 1, flatShading: true }));
    pile.scale.set(it.size * 0.42, 0.28, it.size * 0.42);
    pile.position.set(x, 0.05, z);
    pile.rotation.y = Math.random() * 3;
    pile.receiveShadow = true;
    pile.userData.i = it.i;
    this.rubble.add(pile);
    if (this.quiet) return;
    this.shake = Math.max(this.shake, it.size >= 4 ? 0.6 : 0.35);
    this.audio?.collapse(it.size);
  }
  revive(it) {
    it.dead = false; it.group.visible = true; it.stage = 0; it.group.rotation.z = 0; this.tint(it, 1);
    if (it.ring) it.ring.visible = true;
    for (const r of [...this.rubble.children]) if (r.userData.i === it.i) this.rubble.remove(r);
  }

  addScorch(x, z, r) {
    if (this.quiet) return;
    const i = this.scorch.count < 240 ? this.scorch.count++ : Math.floor(Math.random() * 240);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0.035 + i * 0.00005, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6), new THREE.Vector3(r * 2, 1, r * 2));
    this.scorch.setMatrixAt(i, m);
    this.scorch.instanceMatrix.needsUpdate = true;
  }
  // buildings darken as they break
  tint(it, k) {
    it.group.traverse((o) => {
      if (!o.isMesh || !o.material || o.material.isMeshBasicMaterial || o.material.isShaderMaterial) return;
      if (!o.userData.ownMat) { o.material = o.material.clone(); o.userData.ownMat = true; }
      o.material.color.setScalar(k);
    });
  }
  dust(x, z, r, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.6;
      this.smoke.add({ x: x + Math.cos(a) * d, y: 0.3 + Math.random(), z: z + Math.sin(a) * d, vx: Math.cos(a) * (1 + Math.random() * 2), vy: 0.4 + Math.random() * 1.2, vz: Math.sin(a) * (1 + Math.random() * 2), life: 1.6 + Math.random(), size: 1.0 + Math.random(), grow: 1.6, color: [0.62, 0.55, 0.46], alpha: 0.6, drag: 0.95 });
    }
  }

  // battle events -> effects (+ sounds)
  event(ev, s, troopView) {
    const A = this.audio;
    switch (ev.e) {
      case 'shot': {
        const it = this.item(ev.id); if (!it) break;
        it.flash = 1;
        if (ev.type === 'cannon') { it.recoil = 1; this.puff(it, 1.2, [0.55, 0.5, 0.45]); }
        if (ev.type === 'mortar') this.puff(it, 1.4, [0.5, 0.45, 0.4]);
        if (ev.type === 'lance') it.burstShown = 0;
        A?.shot(ev.type);
        break;
      }
      case 'impact': {
        const x = ev.x + OFF, z = ev.z + OFF;
        if (ev.kind === 'comet') { this.addScorch(x, z, 1.2); this.fx.burst(x, 0.3, z, 30, { speed: 5, life: 0.5, size: 0.5, color: [1, 0.5, 0.15] }); this.dust(x, z, 1.5, 8); A?.boom(0.6); this.shake = Math.max(this.shake, 0.15); }
        else if (ev.kind === 'ball') { this.fx.burst(x, 0.3, z, 12, { speed: 3, life: 0.35, size: 0.3, color: [1, 0.8, 0.4] }); this.dust(x, z, 0.8, 4); }
        else if (ev.kind === 'arrow') this.fx.burst(x, ev.y, z, 5, { speed: 2, life: 0.25, size: 0.18, color: [1, 0.6, 0.2] });
        else this.fx.burst(x, ev.y, z, 8, { speed: 2.5, life: 0.3, size: 0.2, color: [0.5, 1, 0.95] });
        break;
      }
      case 'chain': {
        const it = this.item(ev.id); if (it) it.flash = 1;
        this.bolts.add(ev.pts.map(([x, y, z]) => [x + OFF, y, z + OFF]));
        for (const [x, y, z] of ev.pts.slice(1)) this.fx.burst(x + OFF, y, z + OFF, 6, { speed: 2, life: 0.25, size: 0.2, color: [0.7, 0.95, 1] });
        A?.zap();
        break;
      }
      case 'destroyed': {
        const b = s.buildings[ev.id];
        if (b.wall) {
          const x = b.cx + OFF, z = b.cz + OFF;
          // the wall section topples outward, away from the citadel's centre
          const d = Math.hypot(x, z) || 1;
          for (const c of WALL_CHUNKS) for (let n = 0; n < 2; n++) this.debris.add({ x: x + (Math.random() - 0.5) * 0.3, y: c.y, z: z + (Math.random() - 0.5) * 0.3, vx: (x / d) * (1.5 + Math.random() * 2), vy: 1 + Math.random() * 2, vz: (z / d) * (1.5 + Math.random() * 2), sx: c.sx * 0.7, sy: c.sy * 0.55, sz: c.sz * 0.7, color: c.color });
          this.debris.add({ x: x + x / d * 0.5, y: 0.4, z: z + z / d * 0.5, vx: (x / d) * 2.5, vy: 1.5, vz: (z / d) * 2.5, sx: 0.4, sy: 0.7, sz: 1.0, color: 0xc9a874 });
          this.dust(x, z, 1, 6);
          A?.crumble();
        }
        break;
      }
      case 'death': troopView?.death(ev.id, s); A?.death(ev.type); break;
      case 'deploy': {
        const x = ev.x + OFF, z = ev.z + OFF;
        this.fx.burst(x, 0.2, z, 12, { speed: 2, life: 0.5, size: 0.3, color: [0.7, 0.5, 1], up: 0.4 });
        A?.deploy(); A?.unit?.(ev.type);
        break;
      }
      case 'power': this.addZone(ev); A?.power(ev.type); break;
      case 'meteor': {
        const x = ev.x + OFF, z = ev.z + OFF;
        for (let k = 0; k < 8; k++) this.fx.add({ x: x - 3 + k * 0.4, y: 9 - k * 1.1, z: z - 2 + k * 0.25, vx: 0, vy: 0, vz: 0, life: 0.25, size: 0.9 - k * 0.06, color: [1, 0.6, 0.25] });
        this.fx.burst(x, 0.4, z, 18, { speed: 5, life: 0.45, size: 0.45, color: [1, 0.55, 0.2] });
        this.dust(x, z, 1.2, 5);
        this.addScorch(x, z, 0.9);
        this.shake = Math.max(this.shake, 0.12);
        A?.boom(0.4);
        break;
      }
      case 'blast': {
        const x = ev.x + OFF, z = ev.z + OFF;
        this.addScorch(x, z, 1.4);
        this.fx.burst(x, 0.5, z, 40, { speed: 6, life: 0.5, size: 0.5, color: [0.75, 0.5, 1] });
        this.fx.burst(x, 0.5, z, 20, { speed: 3, life: 0.6, size: 0.6, color: [1, 0.85, 0.5] });
        this.dust(x, z, 1.5, 10);
        this.shake = Math.max(this.shake, 0.3);
        A?.boom(0.9);
        break;
      }
      case 'heal': { const t = troopView?.pos(ev.id); if (t) this.fx.burst(t.x, 0.6, t.z, 10, { speed: 2.5, life: 0.6, size: 0.25, color: [0.5, 1, 0.6], up: 0.3, spread: 3 }); break; }
      case 'revive': case 'rewound': { const t = troopView?.pos(ev.id); if (t) for (let k = 0; k < 14; k++) { const a = k * 0.9; this.fx.add({ x: t.x + Math.cos(a) * 0.5, y: k * 0.1, z: t.z + Math.sin(a) * 0.5, vx: -Math.sin(a), vy: 1, vz: Math.cos(a), life: 0.8, size: 0.25, color: [0.8, 0.6, 1] }); } break; }
      case 'trap': {
        const x = ev.x + OFF, z = ev.z + OFF;
        if (ev.type === 'airbomb') { this.fx.burst(x, 2.6, z, 40, { speed: 6, life: 0.5, size: 0.5, color: [0.5, 0.85, 1] }); A?.boom(0.7); }
        else if (ev.type === 'amine') { this.fx.burst(x, 0.3, z, 45, { speed: 6, life: 0.55, size: 0.5, color: [0.75, 0.45, 1] }); this.dust(x, z, 2, 10); A?.boom(0.8); this.shake = Math.max(this.shake, 0.3); }
        else { this.fx.burst(x, 0.3, z, 14, { speed: 3, life: 0.4, size: 0.3, color: [1, 0.9, 0.6] }); A?.spring?.(); }
        break;
      }
      case 'launch': for (const id of ev.ids) troopView?.fling(id); break;
      case 'garrison': { const it = this.item(ev.id); if (it) this.fx.burst(it.group.position.x, 1.5, it.group.position.z, 30, { speed: 4, life: 0.6, size: 0.4, color: [1, 0.4, 0.35] }); A?.horn?.(); break; }
      case 'beam': {
        const it = this.item(ev.id); const t = troopView?.pos(ev.target);
        if (it && t) {
          const sx = it.group.position.x, sz = it.group.position.z;
          this.beams.add([[sx, 1.9, sz], [t.x, (t.y || 0) + 0.6, t.z]], 0.24);
          this.fx.add({ x: t.x, y: (t.y || 0) + 0.6, z: t.z, vx: 0, vy: 0.5, vz: 0, life: 0.3, size: 0.3 + ev.heat * 0.6, color: [1, 0.5 + ev.heat * 0.3, 0.2] });
          this.beams.mat.color.setRGB(1, 0.55 - ev.heat * 0.3, 0.2 + ev.heat * 0.2);
        }
        if (Math.random() < 0.3) A?.zap();
        break;
      }
      case 'erase': {
        const pts = [];
        for (let k = 0; k <= 10; k++) { const f = k / 10; pts.push({ x: ev.fx + (ev.tx - ev.fx) * f + OFF, z: ev.fz + (ev.tz - ev.fz) * f + OFF }); }
        for (const q of pts) this.fx.add({ x: q.x, y: 0.6, z: q.z, vx: 0, vy: 0.3, vz: 0, life: 0.8, size: 0.35, color: [0.8, 0.6, 1] });
        A?.power('rewind');
        break;
      }
      case 'ability': {
        const x = ev.x + OFF, z = ev.z + OFF, c = new THREE.Color(HEROES[ev.type].color);
        for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; this.fx.add({ x: x + Math.cos(a) * 0.5, y: 0.3, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * 6, vy: 0.5, vz: Math.sin(a) * 6, life: 0.6, size: 0.4, color: [c.r, c.g, c.b] }); }
        this.shake = Math.max(this.shake, 0.25);
        A?.power(ev.type === 'kairo' ? 'stasis' : 'starfall');
        this.onAbility?.(ev);
        break;
      }
      case 'whirl': { const t = troopView?.pos(ev.id); if (t) for (let k = 0; k < 10; k++) { const a = Math.random() * 6.28; this.fx.add({ x: t.x + Math.cos(a) * 1.5, y: 0.6, z: t.z + Math.sin(a) * 1.5, vx: -Math.sin(a) * 5, vy: 0.2, vz: Math.cos(a) * 5, life: 0.3, size: 0.3, color: [1, 0.35, 0.3] }); } A?.hit(); break; }
      case 'summon': case 'echo': case 'fade': { const t = troopView?.pos(ev.id) || troopView?.pos(ev.from); if (t) this.fx.burst(t.x, 0.5, t.z, 10, { speed: 2, life: 0.5, size: 0.25, color: ev.e === 'echo' ? [0.9, 0.95, 1] : [0.8, 0.6, 1], up: 0.5 }); break; }
      case 'pulse': {
        const x = ev.x + OFF, z = ev.z + OFF;
        for (let k = 0; k < 24; k++) { const a = Math.random() * 6.28, r = ev.r; this.fx.add({ x: x + Math.cos(a) * r, y: 0.4, z: z + Math.sin(a) * r, vx: -Math.cos(a) * r * 2, vy: 0.3, vz: -Math.sin(a) * r * 2, life: 0.5, size: 0.35, color: [0.4, 0.45, 1] }); }
        this.shake = Math.max(this.shake, 0.15);
        A?.boom(0.5);
        break;
      }
      case 'rewindbase': {
        for (const it of this.items) if (!it.dead && !it.trap) for (let k = 0; k < 4; k++) this.fx.add({ x: it.group.position.x + (Math.random() - 0.5) * it.size, y: 0.3, z: it.group.position.z + (Math.random() - 0.5) * it.size, vx: 0, vy: 2.5, vz: 0, life: 0.9, size: 0.35, color: [0.75, 0.55, 1] });
        A?.power('rewind');
        this.onBossEvent?.(ev);
        break;
      }
      case 'phase2': {
        for (let k = 0; k < 120; k++) { const a = (k / 120) * Math.PI * 2; this.fx.add({ x: Math.cos(a) * 0.5, y: 0.5, z: Math.sin(a) * 0.5, vx: Math.cos(a) * 14, vy: 1, vz: Math.sin(a) * 14, life: 1.0, size: 0.6, color: [0.8, 0.9, 1] }); }
        this.dust(0, 0, 6, 40);
        this.shake = Math.max(this.shake, 1);
        A?.collapse(4); A?.power('stasis');
        this.onBossEvent?.(ev);
        break;
      }
      case 'slam': { const x = ev.x + OFF, z = ev.z + OFF; for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.28; this.fx.add({ x, y: 0.2, z, vx: Math.cos(a) * 6, vy: 0.3, vz: Math.sin(a) * 6, life: 0.4, size: 0.4, color: [0.8, 0.9, 1] }); } this.dust(x, z, 2, 6); this.shake = Math.max(this.shake, 0.3); A?.boom(0.6); break; }
      case 'bossdown': { const t = troopView?.pos(ev.id); if (t) { this.fx.burst(t.x, 1.5, t.z, 80, { speed: 8, life: 1.2, size: 0.6, color: [0.85, 0.92, 1] }); this.dust(t.x, t.z, 4, 30); } this.shake = 1; A?.collapse(4); this.onBossEvent?.(ev); break; }
      case 'clash': if (Math.random() < 0.5) { const t = troopView?.pos(ev.id); if (t) this.fx.burst(t.x + Math.sin(t.face) * 0.4, 0.5, t.z + Math.cos(t.face) * 0.4, 3, { speed: 1.5, life: 0.2, size: 0.15, color: [1, 0.9, 0.6] }); A?.hit(); } break;
      case 'tshot': A?.tshot?.(ev.kind); break;
      case 'strike': {
        if (ev.heavy) { A?.heavy?.(); this.shake = Math.max(this.shake, 0.08); } const b = s.buildings[ev.b]; const t = troopView?.pos(ev.id); if (b && t && Math.random() < 0.6) this.fx.burst(t.x + Math.sin(t.face) * 0.5, 0.5, t.z + Math.cos(t.face) * 0.5, 3, { speed: 1.5, life: 0.2, size: 0.15, color: [1, 0.9, 0.6] }); A?.hit(); break; }
    }
  }
  puff(it, h, c) {
    const a = it.anim.turret ? it.anim.turret.rotation.y : 0;
    const x = it.group.position.x + Math.sin(a) * 1.4, z = it.group.position.z + Math.cos(a) * 1.4;
    for (let k = 0; k < 6; k++) this.smoke.add({ x, y: h, z, vx: Math.sin(a) * 2 + (Math.random() - 0.5), vy: 0.5, vz: Math.cos(a) * 2 + (Math.random() - 0.5), life: 0.9, size: 0.6, grow: 1.5, color: c, alpha: 0.6, drag: 0.9 });
    this.fx.burst(x, h, z, 6, { speed: 1.5, life: 0.15, size: 0.4, color: [1, 0.8, 0.4] });
  }

  addZone(ev) {
    const p = POWERS[ev.type];
    const m = ringMesh(p.color, ev.r, { fill: 1, inner: 0.93 });
    m.position.set(ev.x + OFF, 0.08, ev.z + OFF);
    this.scene.add(m);
    let dome = null;
    if (ev.type === 'stasis') {
      dome = new THREE.Mesh(new THREE.SphereGeometry(ev.r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      dome.position.copy(m.position); this.scene.add(dome);
    }
    this.zones.push({ mesh: m, dome, t: 0, dur: p.dur || 0.6, type: ev.type, x: ev.x + OFF, z: ev.z + OFF, r: ev.r, color: new THREE.Color(p.color) });
  }
  updateZones(dt, t) {
    for (const z of this.zones) {
      z.t += dt;
      const k = z.t / z.dur;
      const u = z.mesh.material.uniforms;
      u.uTime.value = t; u.uAlpha.value = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
      if (z.dome) { z.dome.material.opacity = 0.18 * u.uAlpha.value; z.dome.scale.y = 0.9 + Math.sin(t * 3) * 0.05; }
      if (Math.random() < dt * 30) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * z.r;
        const c = z.color;
        this.fx.add({ x: z.x + Math.cos(a) * r, y: 0.2, z: z.z + Math.sin(a) * r, vx: 0, vy: z.type === 'stasis' ? 0.2 : 1.2, vz: 0, life: 0.9, size: 0.28, color: [c.r, c.g, c.b], alpha: 0.9 });
      }
    }
    for (const z of this.zones.filter((q) => q.t >= q.dur)) { this.scene.remove(z.mesh); if (z.dome) this.scene.remove(z.dome); }
    this.zones = this.zones.filter((q) => q.t < q.dur);
  }

  update(dt, t, s, camera) {
    if (s) {
      this.syncBattle(s, dt, t, camera);
      this.projs.sync(s.projs, dt > 0 ? this.fx : null, OFF, dt);
    } else {
      this.battle = false;
      this.bars.begin();
      for (const it of this.items) this.animate(dt, t, it, null);
    }
    this.updateZones(dt, t);
    this.fx.update(dt); this.smoke.update(dt); this.debris.update(dt); this.bolts.update(dt); this.beams.update(dt);
  }
  endBars() { this.bars.end(); }
}

const WALL_CHUNKS = [
  { x: 0, y: 0.45, z: 0, sx: 0.56, sy: 0.9, sz: 0.56, color: C.sand },
  { x: 0, y: 0.95, z: 0, sx: 0.66, sy: 0.12, sz: 0.66, color: C.sandDark },
];

function disposeGroup(g) {
  g.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
}

// ---------------------------------------------------------------- troops
export class TroopView {
  constructor(scene, bars) {
    this.scene = scene;
    this.bars = bars;
    this.rigs = {};
    this.state = new Map(); // id -> {walk, x, z, deadT}
    this.ghosts = []; // dying troops fading out
  }
  rig(type, variant = '') {
    const k = type + ':' + variant;
    if (!this.rigs[k]) {
      const def = TROOPS[type] || HEROES[type];
      const color = variant === 'def' ? 0x9a2f2f : def.color;
      this.rigs[k] = new TroopRig(this.scene, type, color, HEROES[type] ? 4 : 160, variant === 'ghost' ? 'ghost' : '');
    }
    return this.rigs[k];
  }
  fling(id) { for (const g of this.ghosts) if (g.id === id) g.flung = true; }
  pos(id) { return this.state.get(id); }
  death(id, s) {
    const st = this.state.get(id);
    if (st) this.ghosts.push({ ...st, id, t: 0 });
  }
  sync(s, dt, t, camera, fx) {
    camQ.copy(camera.quaternion);
    for (const r of Object.values(this.rigs)) r.begin();
    const blobs = TroopRig.shadows ? null : (this.blobs ||= new Blobs(this.scene));
    blobs?.begin();
    for (const tr of s.troops) {
      let st = this.state.get(tr.id);
      const x = tr.x + OFF, z = tr.z + OFF;
      if (!st) { st = { walk: 0, x, z, face: tr.face, type: tr.type, y: tr.y, variant: '' }; this.state.set(tr.id, st); }
      st.variant = tr.echo || tr.hidden ? 'ghost' : tr.team === 'def' && !tr.hero && !tr.boss ? 'def' : '';
      const moved = Math.hypot(x - st.x, z - st.z);
      st.walk += moved * ((TROOPS[tr.type]?.space ?? 3) >= 5 ? 3 : 7);
      st.x = x; st.z = z; st.face = tr.face; st.y = tr.y; st.type = tr.type;
      if (tr.dead) continue;
      const d = TROOPS[tr.type] || HEROES[tr.type];
      const atk = tr.attacking ? Math.max(0, Math.min(1, 1 - tr.cool / d.rate)) : 0;
      const bob = tr.air ? Math.sin(t * 2 + tr.id) * 0.15 : 0;
      const sc = tr.boss ? 1.9 : tr.hero ? 1.3 : tr.type === 'wisp' ? 0.9 : 1.05;
      const spin = tr.whirlT > 0 ? t * 18 : 0;
      this.rig(tr.type, st.variant).push(x, tr.y + bob, z, tr.face + spin, tr.moving ? st.walk : 0, atk, t + tr.id, sc);
      if (blobs && !tr.hidden) blobs.push(x, z, (tr.boss ? 2.6 : tr.hero ? 1.3 : tr.type === 'colossus' || tr.type === 'ram' ? 1.4 : 0.85) * (tr.air ? 0.7 : 1));
      const top = tr.boss ? 4.4 : tr.hero ? 1.9 : tr.type === 'colossus' || tr.type === 'ram' ? 1.9 : tr.air ? 0.6 : 1.15;
      if (tr.hp < tr.maxHp || tr.hero || tr.boss) this.bars.push(x, tr.y + top, z, tr.boss ? 2.4 : tr.hero ? 0.9 : tr.type === 'colossus' ? 0.9 : 0.5, tr.hp / tr.maxHp, tr.hero ? 0xf2c14e : tr.team === 'def' ? 0xff6a5a : 0x7fe08a, camQ);
      if (tr.hero && tr.team === 'atk' && fx && Math.random() < dt * 4) { const c = new THREE.Color(d.color); fx.add({ x, y: 0.1, z, vx: 0, vy: 0.4, vz: 0, life: 0.6, size: 0.25, color: [c.r, c.g, c.b], alpha: 0.6 }); }
      if (tr.hasted && fx && Math.random() < dt * 10) fx.add({ x, y: 0.3, z, vx: 0, vy: 0.6, vz: 0, life: 0.4, size: 0.2, color: [1, 0.4, 0.8] });
      if (tr.slowed && fx && Math.random() < dt * 4) fx.add({ x, y: 0.8, z, vx: 0, vy: 0.2, vz: 0, life: 0.6, size: 0.2, color: [0.8, 0.6, 1] });
    }
    // dying: sink and fade with a soul wisp
    this.ghosts = this.ghosts.filter((g) => (g.t += dt) < (g.flung ? 1.6 : 0.8));
    for (const g of this.ghosts) {
      if (g.flung) { const f = g.t; this.rig(g.type, g.variant).push(g.x + Math.sin(g.face + 3) * f * 6, (g.y || 0) + f * 7 - f * f * 6, g.z + Math.cos(g.face + 3) * f * 6, g.face + f * 10, 0, 0, t, 1); continue; }
      this.rig(g.type, g.variant).push(g.x, g.y - g.t * 0.6, g.z, g.face, 0, 0, t, Math.max(0.01, 1 - g.t * 1.2));
      if (fx && Math.random() < dt * 10) fx.add({ x: g.x, y: g.y + 0.5, z: g.z, vx: 0, vy: 1.5, vz: 0, life: 0.6, size: 0.25, color: [0.85, 0.8, 1], alpha: 0.7 });
    }
    for (const r of Object.values(this.rigs)) r.end();
    blobs?.end();
  }
  clear() {
    this.state.clear(); this.ghosts = []; this.blobs?.begin(); this.blobs?.end();
    for (const r of Object.values(this.rigs)) { r.begin(); r.end(); }
  }
}
