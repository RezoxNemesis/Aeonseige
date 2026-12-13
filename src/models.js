// Procedural 3D models. Every building is merged into a few meshes (fast on phones)
// but also keeps a list of "chunks" (its blocks) so it can shatter into real debris.
import * as THREE from '../vendor/three.js';
import { BUILDINGS } from './data.js';

export const C = {
  sand: 0xe8cfa0, sandDark: 0xc9a874, sandDeep: 0xa8865a, stone: 0x9a8f80, stoneDark: 0x6e665c,
  marble: 0xf2ece0, brass: 0xc9973a, bronze: 0x8a5a2b, gold: 0xf2c14e, iron: 0x3a3d45, wood: 0x7a4e2d,
  teal: 0x2fc4b2, tealDark: 0x1b7f78, roof: 0x2f5d8a, terracotta: 0xc0603a, violet: 0x8e5bd6, cloth: 0xd94f4f,
  leaf: 0x4f9a3a, glass: 0xa8e6ff,
};
export const CLAN_COLORS = [0x3f7fd9, 0xd94f4f, 0x2fa36b, 0x8e5bd6, 0xf2a541, 0x1fb5c9];

// ---------------------------------------------------------------- shared materials
export const MAT = {
  body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.75 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.35, depthWrite: false }),
};

// ---------------------------------------------------------------- geometry kit
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
const col = new THREE.Color();

export class Kit {
  constructor() { this.parts = { body: [], metal: [], glow: [] }; this.chunks = []; }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], o = {}) {
    const g = geo.index ? geo.clone() : geo.clone();
    tmpM.compose(tmpV.set(...p), tmpQ.setFromEuler(tmpE.set(...r)), tmpS.set(...s));
    g.applyMatrix4(tmpM);
    col.set(color);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    // tiny per-vertex value shift gives blocks a hand-made, painted feel
    for (let i = 0; i < n; i++) {
      const y = g.attributes.position.getY(i);
      const k = o.flat ? 1 : 0.9 + 0.1 * Math.min(1, Math.max(0, (y - p[1] + s[1]) / (s[1] * 2 + 0.001)));
      c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (!g.index) g.setIndex([...Array(n).keys()]);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    this.parts[o.mat || 'body'].push(g);
    if (o.chunk !== false) {
      g.computeBoundingBox();
      const bb = g.boundingBox, size = bb.getSize(new THREE.Vector3()), c0 = bb.getCenter(new THREE.Vector3());
      this.chunks.push({ x: c0.x, y: c0.y, z: c0.z, sx: Math.max(0.08, size.x), sy: Math.max(0.08, size.y), sz: Math.max(0.08, size.z), color, glow: o.mat === 'glow' });
    }
    return this;
  }
  box(color, p, s, r, o) { return this.add(BOX, color, p, r, s, o); }
  cyl(color, p, rad, h, seg = 12, r, o) { return this.add(cylGeo(seg), color, p, r, [rad, h, rad], o); }
  cone(color, p, rad, h, seg = 12, r, o) { return this.add(coneGeo(seg), color, p, r, [rad, h, rad], o); }
  dome(color, p, rad, h = rad, r, o) { return this.add(DOME, color, p, r, [rad, h, rad], o); }
  sphere(color, p, rad, o) { return this.add(SPHERE, color, p, [0, 0, 0], [rad, rad, rad], o); }
  build(group) {
    for (const [k, list] of Object.entries(this.parts)) {
      if (!list.length) continue;
      const m = new THREE.Mesh(THREE.mergeGeometries(list, false), MAT[k]);
      m.castShadow = k !== 'glow';
      m.receiveShadow = k === 'body';
      m.name = k;
      group.add(m);
    }
    return group;
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPHERE = new THREE.IcosahedronGeometry(1, 1);
const DOME = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
const CYL = {}, CONE = {};
function cylGeo(n) { return CYL[n] || (CYL[n] = new THREE.CylinderGeometry(1, 1, 1, n)); }
function coneGeo(n) { return CONE[n] || (CONE[n] = new THREE.ConeGeometry(1, 1, n)); }

// little pavilion with a dome on four pillars (Indian chhatri)
function chhatri(k, x, y, z, s, roof) {
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(C.marble, [x + dx * 0.32 * s, y + 0.35 * s, z + dz * 0.32 * s], [0.1 * s, 0.7 * s, 0.1 * s]);
  k.box(C.sand, [x, y + 0.75 * s, z], [0.9 * s, 0.1 * s, 0.9 * s]);
  k.dome(roof, [x, y + 0.8 * s, z], 0.38 * s, 0.42 * s);
  k.cone(C.gold, [x, y + 1.3 * s, z], 0.05 * s, 0.25 * s, 6);
}
function banner(k, x, y, z, color, h = 1.6) {
  k.cyl(C.wood, [x, y + h / 2, z], 0.04, h, 6);
  k.box(color, [x + 0.22, y + h - 0.25, z], [0.4, 0.38, 0.03], [0, 0, 0], { chunk: false });
  k.sphere(C.gold, [x, y + h + 0.05, z], 0.06, { chunk: false });
}

// ---------------------------------------------------------------- building models
// returns { group, chunks, height, anim: {...named sub-objects for animation} }
export function buildingModel(type, lvl = 1, clan = 0) {
  const g = new THREE.Group();
  const k = new Kit();
  const clanC = CLAN_COLORS[clan % CLAN_COLORS.length];
  const trim = lvl >= 5 ? C.gold : lvl >= 3 ? C.brass : C.sandDark;
  const anim = {};
  let h = 2;
  let turret = null;
  const tk = new Kit();
  const plinth = (s, hh = 0.3, color = C.sandDark) => {
    k.box(color, [0, hh / 2, 0], [s - 0.15, hh, s - 0.15]);
    k.box(trim, [0, hh + 0.03, 0], [s - 0.3, 0.06, s - 0.3]);
  };
  switch (type) {
    case 'core': {
      plinth(4, 0.4, C.sandDeep);
      k.box(C.sand, [0, 0.7, 0], [3.2, 0.6, 3.2]);
      k.box(trim, [0, 1.02, 0], [3.3, 0.08, 3.3]);
      k.cyl(C.marble, [0, 1.65, 0], 1.05, 1.2, 16);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(C.sandDeep, [Math.sin(a) * 1.06, 1.55, Math.cos(a) * 1.06], [0.28, 0.8, 0.08], [0, a, 0]); }
      k.cyl(trim, [0, 2.3, 0], 1.12, 0.12, 16);
      k.dome(lvl >= 4 ? C.gold : C.teal, [0, 2.35, 0], 1.0, 1.15);
      k.cone(C.gold, [0, 3.7, 0], 0.08, 0.5, 6);
      for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) chhatri(k, x, 1.05, z, 0.8, lvl >= 4 ? C.gold : C.teal);
      // doorway arches
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; k.box(C.iron, [Math.sin(a) * 1.0, 1.4, Math.cos(a) * 1.0], [0.42, 0.7, 0.1], [0, a, 0], { chunk: false }); }
      banner(k, -1.85, 0.4, 0, clanC, 2.2); banner(k, 1.85, 0.4, 0, clanC, 2.2);
      // floating Aeon crystal
      const ck = new Kit();
      ck.add(new THREE.OctahedronGeometry(1, 0), 0x8fe9ff, [0, 0, 0], [0, 0, 0], [0.32, 0.55, 0.32], { mat: 'glow' });
      const crystal = ck.build(new THREE.Group());
      crystal.position.y = 4.6;
      g.add(crystal);
      anim.spin = crystal;
      h = 4.6;
      break;
    }
    case 'mine': {
      plinth(3, 0.2, C.stoneDark);
      k.add(new THREE.DodecahedronGeometry(1, 0), C.stone, [0, 0.55, 0.15], [0.3, 0.5, 0], [1.1, 0.75, 0.95]);
      k.add(new THREE.DodecahedronGeometry(1, 0), C.stoneDark, [-0.7, 0.4, -0.4], [0, 1, 0.3], [0.55, 0.45, 0.5]);
      for (let i = 0; i < 6; i++) k.add(new THREE.OctahedronGeometry(1, 0), C.gold, [Math.sin(i * 2.1) * 0.7, 0.75 + (i % 3) * 0.2, Math.cos(i * 2.1) * 0.6], [i, i * 0.7, 0], [0.12, 0.28, 0.12], { mat: 'glow' });
      // hoist frame
      k.box(C.wood, [0.95, 1.1, -0.9], [0.12, 2.2, 0.12]); k.box(C.wood, [0.95, 1.1, 0.9], [0.12, 2.2, 0.12]);
      k.box(C.wood, [0.95, 2.2, 0], [0.14, 0.14, 1.95]);
      const wk = new Kit();
      wk.cyl(C.bronze, [0, 0, 0], 0.32, 0.08, 10, [0, 0, Math.PI / 2], { mat: 'metal' });
      for (let i = 0; i < 4; i++) wk.box(C.wood, [0, 0, 0], [0.06, 0.6, 0.05], [i * Math.PI / 4, 0, 0]);
      const wheel = wk.build(new THREE.Group()); wheel.position.set(1.06, 2.2, 0); g.add(wheel); anim.wheel = wheel;
      k.box(C.wood, [-0.9, 0.35, 0.85], [0.6, 0.3, 0.42]);
      k.box(C.gold, [-0.9, 0.55, 0.85], [0.5, 0.14, 0.34], [0, 0, 0], { mat: 'glow', chunk: false });
      h = 2.3; break;
    }
    case 'well': {
      plinth(3, 0.2, C.stoneDark);
      k.cyl(C.sand, [0, 0.55, 0], 1.05, 0.7, 16);
      k.cyl(trim, [0, 0.92, 0], 1.1, 0.08, 16);
      k.cyl(C.violet, [0, 0.86, 0], 0.88, 0.04, 16, [0, 0, 0], { mat: 'glow', chunk: false });
      k.box(C.sandDark, [-0.95, 1.6, 0], [0.18, 1.5, 0.18]); k.box(C.sandDark, [0.95, 1.6, 0], [0.18, 1.5, 0.18]);
      k.add(new THREE.TorusGeometry(0.95, 0.1, 6, 16, Math.PI), C.sand, [0, 2.35, 0], [0, 0, 0], [1, 0.6, 1]);
      k.sphere(C.gold, [0, 2.95, 0], 0.12);
      const ok = new Kit();
      for (let i = 0; i < 3; i++) ok.sphere(0xc9a2ff, [Math.sin(i * 2.1) * 0.4, i * 0.3, Math.cos(i * 2.1) * 0.4], 0.09, { mat: 'glow' });
      const orbs = ok.build(new THREE.Group()); orbs.position.y = 1.1; g.add(orbs); anim.orbs = orbs;
      h = 3; break;
    }
    case 'vault': {
      plinth(3, 0.25);
      k.box(C.sand, [0, 0.85, 0], [2.3, 1.2, 2.3]);
      k.box(trim, [0, 1.5, 0], [2.45, 0.12, 2.45]);
      k.box(C.bronze, [0, 0.75, 1.16], [0.8, 0.95, 0.05], [0, 0, 0], { mat: 'metal' });
      k.cyl(C.gold, [0, 0.8, 1.2], 0.16, 0.05, 10, [Math.PI / 2, 0, 0], { mat: 'metal', chunk: false });
      k.dome(C.gold, [0, 1.55, 0], 0.95, 0.75, [0, 0, 0], { mat: 'metal' });
      for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) k.cyl(C.sandDark, [x, 1.0, z], 0.16, 1.6, 8);
      const pk = new Kit();
      for (let i = 0; i < 7; i++) pk.add(new THREE.OctahedronGeometry(1, 0), C.gold, [Math.sin(i * 2.4) * 0.35, (i % 3) * 0.12, Math.cos(i * 2.4) * 0.35], [i, i, 0], [0.16, 0.2, 0.16], { mat: 'glow' });
      const pile = pk.build(new THREE.Group()); pile.position.y = 2.25; g.add(pile); anim.fill = pile;
      h = 2.4; break;
    }
    case 'tank': {
      plinth(3, 0.25);
      k.cyl(C.bronze, [0, 0.45, 0], 1.1, 0.4, 16, [0, 0, 0], { mat: 'metal' });
      k.cyl(C.bronze, [0, 2.15, 0], 1.1, 0.2, 16, [0, 0, 0], { mat: 'metal' });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.box(C.brass, [Math.sin(a) * 1.02, 1.3, Math.cos(a) * 1.02], [0.1, 1.6, 0.1], [0, 0, 0], { mat: 'metal' }); }
      k.dome(trim, [0, 2.25, 0], 0.7, 0.4, [0, 0, 0], { mat: 'metal' });
      const lk = new Kit();
      lk.cyl(0x9b5cff, [0, 0.5, 0], 0.92, 1, 16, [0, 0, 0], { mat: 'glow' });
      const liquid = lk.build(new THREE.Group()); liquid.position.y = 0.65; g.add(liquid); anim.liquid = liquid;
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.5, 20, 1, true), MAT.glass);
      glass.position.y = 1.4; g.add(glass);
      h = 2.5; break;
    }
    case 'hut': {
      k.box(C.sandDark, [0, 0.1, 0], [1.8, 0.2, 1.8]);
      k.cyl(C.sand, [0, 0.6, 0], 0.7, 0.8, 10);
      k.cone(C.terracotta, [0, 1.35, 0], 0.95, 0.75, 10);
      k.box(C.wood, [0, 0.45, 0.68], [0.36, 0.55, 0.06], [0, 0, 0], { chunk: false });
      k.box(C.wood, [0.75, 0.3, 0.4], [0.06, 0.6, 0.06], [0, 0, 0.3]);
      k.box(C.iron, [0.86, 0.62, 0.4], [0.24, 0.12, 0.12], [0, 0, 0.3], { mat: 'metal' });
      h = 1.8; break;
    }
    case 'gate': {
      plinth(3, 0.25, C.stoneDark);
      k.box(C.sand, [-1.05, 1.3, 0], [0.45, 2.2, 0.6]); k.box(C.sand, [1.05, 1.3, 0], [0.45, 2.2, 0.6]);
      k.add(new THREE.TorusGeometry(1.05, 0.25, 6, 18, Math.PI), C.sand, [0, 2.35, 0], [0, 0, 0], [1, 0.8, 1.1]);
      k.box(trim, [0, 3.35, 0], [0.3, 0.3, 0.3], [0, 0, Math.PI / 4]);
      for (const x of [-1.25, 1.25]) k.cone(C.stone, [x, 0.9, 1.1], 0.18, 1.5, 4);
      const rk = new Kit();
      rk.add(new THREE.CircleGeometry(0.9, 24), 0x9a6bff, [0, 0, 0], [0, 0, 0], [1, 1.25, 1], { mat: 'glow' });
      rk.add(new THREE.RingGeometry(0.35, 0.55, 24), 0x7fd8ff, [0, 0, 0.01], [0, 0, 0], [1, 1.25, 1], { mat: 'glow' });
      const rift = rk.build(new THREE.Group()); rift.position.set(0, 1.55, 0); g.add(rift);
      MAT.glow.side = THREE.DoubleSide;
      anim.rift = rift;
      h = 3.5; break;
    }
    case 'camp': {
      k.box(C.sandDark, [0, 0.06, 0], [3.8, 0.12, 3.8], [0, 0, 0], { chunk: false });
      k.cyl(C.stone, [0, 0.15, 0], 0.45, 0.15, 10);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const x = Math.sin(a) * 1.25, z = Math.cos(a) * 1.25;
        k.cone(i % 2 ? clanC : C.marble, [x, 0.65, z], 0.65, 1.1, 4, [0, a, 0]);
        k.cyl(C.wood, [x, 1.25, z], 0.03, 0.3, 5);
      }
      banner(k, 0, 0.1, -1.7, clanC, 2.2);
      for (let i = 0; i < 3; i++) k.box(C.iron, [1.6, 0.6, -0.4 + i * 0.4], [0.05, 1.1, 0.05], [0.2, 0, 0], { mat: 'metal' });
      const fk = new Kit(); fk.cone(0xffa040, [0, 0, 0], 0.22, 0.5, 6, [0, 0, 0], { mat: 'glow' }); fk.cone(0xffe080, [0, -0.05, 0], 0.12, 0.35, 6, [0, 0, 0], { mat: 'glow' });
      const fire = fk.build(new THREE.Group()); fire.position.y = 0.5; g.add(fire); anim.fire = fire;
      h = 2.2; break;
    }
    case 'pulse': {
      plinth(3, 0.3);
      k.cyl(C.sand, [0, 1.0, 0], 0.85, 1.4, 8);
      k.cyl(trim, [0, 1.75, 0], 0.95, 0.12, 8);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(C.sandDark, [Math.sin(a) * 0.9, 1.95, Math.cos(a) * 0.9], [0.22, 0.3, 0.22]); }
      tk.cyl(C.iron, [0, 0.15, 0], 0.32, 0.3, 8, [0, 0, 0], { mat: 'metal' });
      tk.add(new THREE.OctahedronGeometry(1, 0), 0x6ff6e6, [0, 0.75, 0], [0, 0, 0], [0.26, 0.5, 0.26], { mat: 'glow' });
      tk.box(C.brass, [0, 0.35, 0.3], [0.12, 0.12, 0.5], [0, 0, 0], { mat: 'metal' });
      turret = tk; h = 3.2;
      // three charge rings
      anim.rings = [];
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5 + i * 0.12, 0.035, 6, 28), new THREE.MeshBasicMaterial({ color: 0x6ff6e6, toneMapped: false, transparent: true }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 2.25 + i * 0.28;
        g.add(ring); anim.rings.push(ring);
      }
      break;
    }
    case 'cannon': {
      plinth(3, 0.3, C.stoneDark);
      k.cyl(C.stone, [0, 0.55, 0], 1.25, 0.5, 14);
      k.cyl(trim, [0, 0.82, 0], 1.3, 0.06, 14);
      tk.box(C.wood, [0, 0.25, 0], [0.9, 0.35, 1.0]);
      for (const x of [-0.5, 0.5]) tk.cyl(C.iron, [x, 0.2, 0.15], 0.24, 0.08, 10, [0, 0, Math.PI / 2], { mat: 'metal' });
      const bk = new Kit();
      bk.cyl(C.brass, [0, 0, 0.45], 0.2, 1.3, 12, [Math.PI / 2, 0, 0], { mat: 'metal' });
      bk.cyl(C.brass, [0, 0, 1.12], 0.25, 0.14, 12, [Math.PI / 2, 0, 0], { mat: 'metal' });
      bk.sphere(C.bronze, [0, 0, -0.25], 0.26, { mat: 'metal' });
      anim.barrelKit = bk;
      turret = tk; h = 1.9; break;
    }
    case 'lance': {
      plinth(3, 0.3);
      k.cyl(C.sandDark, [0, 0.7, 0], 1.0, 0.8, 6);
      k.cyl(trim, [0, 1.12, 0], 1.05, 0.08, 6);
      tk.box(C.iron, [0, 0.2, 0], [1.1, 0.3, 0.8], [0, 0, 0], { mat: 'metal' });
      for (const x of [-0.35, 0, 0.35]) tk.box(C.brass, [x, 0.55, 0], [0.12, 0.12, 1.3], [-0.6, 0, 0], { mat: 'metal' });
      turret = tk; h = 2.6;
      anim.lances = [];
      break;
    }
    case 'coil': {
      k.box(C.sandDark, [0, 0.2, 0], [1.8, 0.4, 1.8]);
      k.box(trim, [0, 0.43, 0], [1.6, 0.06, 1.6]);
      k.cyl(C.iron, [0, 0.75, 0], 0.4, 0.6, 10, [0, 0, 0], { mat: 'metal' });
      for (let i = 0; i < 7; i++) k.add(new THREE.TorusGeometry(0.26, 0.05, 5, 14), C.bronze, [0, 1.15 + i * 0.16, 0], [Math.PI / 2, 0, 0], [1, 1, 1], { mat: 'metal' });
      k.cyl(C.iron, [0, 1.65, 0], 0.08, 1.3, 6, [0, 0, 0], { mat: 'metal' });
      const ok = new Kit(); ok.sphere(0x9fe8ff, [0, 0, 0], 0.32, { mat: 'glow' });
      const orb = ok.build(new THREE.Group()); orb.position.y = 2.5; g.add(orb); anim.orb = orb;
      k.add(new THREE.TorusGeometry(0.5, 0.06, 6, 20), C.brass, [0, 2.5, 0], [Math.PI / 2, 0, 0], [1, 1, 1], { mat: 'metal' });
      h = 2.9; break;
    }
    case 'mortar': {
      plinth(3, 0.3, C.stoneDark);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.box(C.stone, [Math.sin(a) * 1.0, 0.6, Math.cos(a) * 1.0], [0.8, 0.6, 0.35], [0, a, 0]); }
      tk.cyl(C.iron, [0, 0.4, 0], 0.62, 0.7, 12, [0, 0, 0], { mat: 'metal' });
      tk.cyl(C.brass, [0, 0.82, 0], 0.7, 0.14, 12, [0, 0, 0], { mat: 'metal' });
      tk.cyl(0x15161a, [0, 0.9, 0], 0.5, 0.04, 12, [0, 0, 0], { chunk: false });
      turret = tk; h = 1.9;
      break;
    }
    case 'lab': {
      plinth(3, 0.25);
      k.cyl(C.marble, [0, 0.9, 0], 1.05, 1.3, 10);
      k.cyl(trim, [0, 1.6, 0], 1.12, 0.1, 10);
      k.dome(0x9fe8ff, [0, 1.62, 0], 0.95, 0.8, [0, 0, 0], { mat: 'metal' });
      for (let i = 0; i < 3; i++) { const a = i * 2.1; k.cyl(C.brass, [Math.sin(a) * 1.2, 0.7, Math.cos(a) * 1.2], 0.18, 1.0, 8, [0, 0, 0], { mat: 'metal' }); k.sphere(i % 2 ? 0x7fe08a : 0xc9a2ff, [Math.sin(a) * 1.2, 1.3, Math.cos(a) * 1.2], 0.16, { mat: 'glow' }); }
      k.box(C.bronze, [0, 2.5, 0], [0.08, 0.6, 0.08], [0, 0, 0], { mat: 'metal' });
      const ok = new Kit(); ok.add(new THREE.TorusGeometry(0.35, 0.04, 6, 20), 0x6ff6e6, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1], { mat: 'glow' }); ok.sphere(0x6ff6e6, [0, 0, 0], 0.1, { mat: 'glow' });
      const atom = ok.build(new THREE.Group()); atom.position.y = 2.9; g.add(atom); anim.atom = atom;
      h = 3.2; break;
    }
    case 'keep': {
      plinth(3, 0.3, C.stoneDark);
      k.box(C.sand, [0, 1.0, 0], [2.2, 1.6, 2.2]);
      for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) { k.cyl(C.sandDark, [x, 1.2, z], 0.38, 2.2, 8); k.cone(clanC, [x, 2.6, z], 0.45, 0.6, 8); }
      for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) { const a = i * Math.PI / 2; k.box(C.sandDark, [Math.sin(a) * 1.05 + Math.cos(a) * j * 0.42, 1.95, Math.cos(a) * 1.05 - Math.sin(a) * j * 0.42], [0.22, 0.28, 0.22]); }
      k.box(C.wood, [0, 0.65, 1.12], [0.7, 0.9, 0.06], [0, 0, 0], { chunk: false });
      banner(k, 0, 1.8, 0, clanC, 1.4);
      h = 3.3; break;
    }
    case 'altar_kairo': case 'altar_valka': case 'altar_gear': {
      const col = type === 'altar_kairo' ? 0x7f6bff : type === 'altar_valka' ? 0xd94f4f : 0x46c3d6;
      k.cyl(C.sandDeep, [0, 0.15, 0], 1.45, 0.3, 16);
      k.cyl(C.marble, [0, 0.4, 0], 1.25, 0.2, 16);
      k.cyl(trim, [0, 0.52, 0], 1.3, 0.05, 16);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.box(C.marble, [Math.sin(a) * 1.15, 1.1, Math.cos(a) * 1.15], [0.16, 1.2, 0.16]); k.sphere(col, [Math.sin(a) * 1.15, 1.8, Math.cos(a) * 1.15], 0.09, { mat: 'glow' }); }
      k.add(new THREE.RingGeometry(0.6, 0.9, 32), col, [0, 0.56, 0], [-Math.PI / 2, 0, 0], [1, 1, 1], { mat: 'glow', chunk: false });
      h = 2.2; break;
    }
    case 'beam': {
      k.box(C.stoneDark, [0, 0.25, 0], [1.8, 0.5, 1.8]);
      k.cyl(C.iron, [0, 0.9, 0], 0.55, 0.9, 8, [0, 0, 0], { mat: 'metal' });
      tk.cyl(C.bronze, [0, 0.3, 0], 0.4, 0.5, 8, [0, 0, 0], { mat: 'metal' });
      tk.cone(C.brass, [0, 0.62, 0.45], 0.22, 0.7, 10, [Math.PI / 2, 0, 0], { mat: 'metal' });
      tk.sphere(0xff6a20, [0, 0.62, 0.85], 0.12, { mat: 'glow' });
      turret = tk; h = 2.4; break;
    }
    case 'hydra': {
      plinth(3, 0.3, C.stoneDark);
      k.cyl(C.sandDark, [0, 0.9, 0], 1.0, 1.2, 10);
      k.cyl(trim, [0, 1.52, 0], 1.08, 0.08, 10);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        tk.cyl(C.tealDark, [Math.sin(a) * 0.45, 0.6, Math.cos(a) * 0.45], 0.14, 1.2, 8, [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3], { mat: 'metal' });
        tk.add(new THREE.OctahedronGeometry(1, 0), 0x6ff6e6, [Math.sin(a) * 0.7, 1.25, Math.cos(a) * 0.7], [0, a, 0], [0.18, 0.26, 0.3], { mat: 'glow' });
      }
      turret = tk; h = 3.0; break;
    }
    case 'bastion': {
      plinth(4, 0.35, C.sandDeep);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(C.marble, [Math.sin(a) * 1.45, 1.4, Math.cos(a) * 1.45], [0.3, 2.2, 0.3]); }
      k.cyl(C.sand, [0, 1.2, 0], 1.0, 1.8, 12);
      k.cyl(C.gold, [0, 2.6, 0], 1.6, 0.14, 16, [0, 0, 0], { mat: 'metal' });
      k.add(new THREE.TorusGeometry(1.6, 0.08, 6, 32), C.gold, [0, 2.65, 0], [Math.PI / 2, 0, 0], [1, 1, 1], { mat: 'metal' });
      tk.cyl(C.marble, [0, 0.5, 0], 0.5, 1.0, 8);
      tk.add(new THREE.OctahedronGeometry(1, 0), 0xc9a2ff, [0, 1.7, 0], [0, 0, 0], [0.45, 0.9, 0.45], { mat: 'glow' });
      tk.box(C.gold, [0, 1.0, 0.6], [0.12, 0.12, 0.9], [0, 0, 0], { mat: 'metal' });
      turret = tk; h = 5.2;
      anim.clock = [];
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2 + i * 0.35, 0.035, 6, 40), new THREE.MeshBasicMaterial({ color: 0xc9a2ff, toneMapped: false, transparent: true, opacity: 0.8 }));
        ring.position.y = 3.4 + i * 0.5; g.add(ring); anim.clock.push(ring);
      }
      break;
    }
    case 'anchor': {
      k.box(C.stoneDark, [0, 0.2, 0], [1.8, 0.4, 1.8]);
      k.add(new THREE.OctahedronGeometry(1, 0), 0x9a6bff, [0, 2.0, 0], [0, 0.4, 0], [0.55, 1.6, 0.55], { mat: 'glow' });
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; k.box(C.iron, [Math.sin(a) * 0.75, 1.0, Math.cos(a) * 0.75], [0.08, 1.8, 0.08], [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35], { mat: 'metal' }); }
      anim.clock = [];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 6, 32), new THREE.MeshBasicMaterial({ color: 0xc9a2ff, toneMapped: false, transparent: true, opacity: 0.8 }));
      ring.position.y = 2; g.add(ring); anim.clock.push(ring);
      h = 3.8; break;
    }
    case 'spring': {
      k.cyl(C.iron, [0, 0.04, 0], 0.4, 0.08, 10, [0, 0, 0], { mat: 'metal' });
      k.box(C.wood, [0, 0.1, 0], [0.7, 0.05, 0.7]);
      h = 0.3; break;
    }
    case 'amine': {
      k.cyl(C.stoneDark, [0, 0.03, 0], 0.3, 0.06, 8);
      k.sphere(0xb07bff, [0, 0.08, 0], 0.12, { mat: 'glow' });
      h = 0.3; break;
    }
    case 'airbomb': {
      k.sphere(C.iron, [0, 1.6, 0], 0.25, { mat: 'metal' });
      k.sphere(0x7fd8ff, [0, 1.6, 0.24], 0.07, { mat: 'glow' });
      k.cyl(C.iron, [0, 0.8, 0], 0.03, 1.6, 5);
      h = 2; break;
    }
    case 'tree': {
      k.cyl(C.wood, [0, 0.9, 0], 0.22, 1.8, 7);
      k.add(new THREE.IcosahedronGeometry(1, 0), 0x3f8a3a, [0, 2.2, 0], [0.3, 0.5, 0], [1.1, 1.0, 1.1]);
      k.add(new THREE.IcosahedronGeometry(1, 0), 0x5f9a3a, [0.4, 2.8, 0.2], [0, 0.4, 0.3], [0.7, 0.6, 0.7]);
      h = 3.2; break;
    }
    case 'rock': {
      k.add(new THREE.DodecahedronGeometry(1, 0), C.stone, [0, 0.55, 0], [0.4, 0.7, 0], [0.95, 0.7, 0.85]);
      k.add(new THREE.DodecahedronGeometry(1, 0), C.stoneDark, [0.5, 0.3, 0.4], [0, 1, 0.5], [0.45, 0.35, 0.4]);
      h = 1.3; break;
    }
    case 'spire': {
      k.box(C.sandDark, [0, 0.2, 0], [1.8, 0.4, 1.8]);
      k.cyl(C.marble, [0, 1.6, 0], 0.32, 2.6, 4, [0, Math.PI / 4, 0]);
      k.cone(trim, [0, 3.2, 0], 0.32, 0.6, 4, [0, Math.PI / 4, 0]);
      const ok = new Kit(); ok.add(new THREE.OctahedronGeometry(1, 0), 0xc9a2ff, [0, 0, 0], [0, 0, 0], [0.22, 0.3, 0.22], { mat: 'glow' });
      const gem = ok.build(new THREE.Group()); gem.position.y = 3.8; g.add(gem); anim.gem = gem;
      anim.clock = [];
      for (let i = 0; i < 2; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65 + i * 0.2, 0.03, 6, 32), new THREE.MeshBasicMaterial({ color: 0xc9a2ff, toneMapped: false, transparent: true, opacity: 0.85 }));
        ring.position.y = 2.2 + i * 0.7; g.add(ring); anim.clock.push(ring);
      }
      h = 4; break;
    }
  }
  // Level dressing shared by every building: obsidian corner studs at 6+, glowing crystal studs at 8+,
  // and a slowly turning crystal crown at 10, so a maxed base is recognisable at a glance.
  const bd = BUILDINGS[type];
  if (bd && bd.size >= 2 && !['wall', 'obstacle', 'trap', 'boss'].includes(bd.cat) && lvl >= 6) {
    const e = bd.size / 2 - 0.22;
    for (const [x, z] of [[-e, -e], [e, -e], [-e, e], [e, e]]) {
      k.box(C.iron, [x, 0.25, z], [0.26, 0.5, 0.26]);
      if (lvl >= 8) k.add(new THREE.OctahedronGeometry(1, 0), 0x9fe8ff, [x, 0.66, z], [0, 0.6, 0], [0.11, 0.18, 0.11], { mat: 'glow', chunk: false });
    }
    if (lvl >= 10) {
      const ck = new Kit();
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; ck.add(new THREE.OctahedronGeometry(1, 0), 0xffe7a3, [Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32], [0, a, 0], [0.09, 0.2, 0.09], { mat: 'glow' }); }
      const crown = ck.build(new THREE.Group()); crown.position.y = h + 0.9; g.add(crown); anim.crown = crown;
    }
  }
  k.build(g);
  g.userData.chunks = k.chunks;
  if (turret) {
    const tg = new THREE.Group();
    tg.position.y = type === 'pulse' ? 1.85 : type === 'cannon' ? 0.85 : type === 'lance' ? 1.15 : type === 'beam' ? 1.3 : type === 'hydra' ? 1.55 : type === 'bastion' ? 2.7 : 0.6;
    turret.build(tg);
    g.add(tg);
    anim.turret = tg;
    for (const c of turret.chunks) g.userData.chunks.push({ ...c, y: c.y + tg.position.y });
    if (anim.barrelKit) {
      const bg = new THREE.Group(); bg.position.set(0, 0.55, 0.1); anim.barrelKit.build(bg); tg.add(bg); anim.barrel = bg;
      for (const m of bg.children) if (m.material === MAT.metal) { m.material = MAT.metal.clone(); m.material.emissive = new THREE.Color(0xff5a10); m.material.emissiveIntensity = 0; anim.heat = m.material; }
    }
    if (type === 'lance') {
      for (const x of [-0.35, 0, 0.35]) {
        const l = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, toneMapped: false }));
        l.scale.set(0.07, 0.45, 0.07); l.rotation.x = -0.6 + Math.PI / 2;
        l.position.set(x, 0.75, 0.1); tg.add(l); anim.lances.push(l);
      }
    }
    if (type === 'mortar') {
      const comet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshBasicMaterial({ color: 0xff7a30, toneMapped: false }));
      comet.position.y = 0.98; tg.add(comet); anim.comet = comet;
    }
  }
  if (type === 'coil') { anim.orb.children[0].material = MAT.glow.clone(); anim.orbMat = anim.orb.children[0].material; }
  g.userData.anim = anim;
  g.userData.height = h;
  return g;
}

// ---------------------------------------------------------------- troops (instanced rigs)
// Each troop type is a list of parts. A part has a geometry, colour, a rest transform
// and an animation function giving extra rotation/offset from (walk phase, attack phase).
const sw = (ph, a = 1) => Math.sin(ph) * a;
export const RIGS = {
  sentinel: (c) => [
    { g: 'box', col: C.iron, p: [0.09, 0.17, 0], s: [0.1, 0.3, 0.12], walk: (w) => [sw(w, 0.6), 0, 0], pivot: 0.3 },
    { g: 'box', col: C.iron, p: [-0.09, 0.17, 0], s: [0.1, 0.3, 0.12], walk: (w) => [-sw(w, 0.6), 0, 0], pivot: 0.3 },
    { g: 'box', col: c, p: [0, 0.45, 0], s: [0.3, 0.32, 0.2] },
    { g: 'box', col: C.brass, p: [0, 0.6, 0], s: [0.34, 0.06, 0.22], metal: 1 },
    { g: 'sph', col: 0xe0b48a, p: [0, 0.72, 0], s: [0.11, 0.12, 0.11] },
    { g: 'cone', col: C.brass, p: [0, 0.84, 0], s: [0.13, 0.14, 0.13], metal: 1 },
    { g: 'box', col: C.marble, p: [0.22, 0.45, 0.05], s: [0.05, 0.03, 0.52], atk: (a) => [-0.5 + a * 1.6, 0, 0], pivot: 0, metal: 1 },
    { g: 'cyl', col: c, p: [-0.21, 0.42, 0.05], s: [0.16, 0.04, 0.16], r: [0, 0, Math.PI / 2] },
  ],
  archer: (c) => [
    { g: 'box', col: C.wood, p: [0.07, 0.15, 0], s: [0.08, 0.28, 0.1], walk: (w) => [sw(w, 0.7), 0, 0], pivot: 0.28 },
    { g: 'box', col: C.wood, p: [-0.07, 0.15, 0], s: [0.08, 0.28, 0.1], walk: (w) => [-sw(w, 0.7), 0, 0], pivot: 0.28 },
    { g: 'cone', col: c, p: [0, 0.42, 0], s: [0.17, 0.34, 0.14] },
    { g: 'sph', col: 0xd9a77e, p: [0, 0.66, 0], s: [0.1, 0.11, 0.1] },
    { g: 'cone', col: 0x7a2b1f, p: [0, 0.76, -0.02], s: [0.12, 0.16, 0.12] },
    { g: 'tor', col: C.wood, p: [-0.16, 0.48, 0.12], s: [0.22, 0.22, 0.22], r: [0, Math.PI / 2, 0], atk: (a) => [0, 0, a * 0.3] },
    { g: 'box', col: 0xff8a3a, p: [-0.16, 0.48, 0.12], s: [0.02, 0.02, 0.3], glow: 1, atk: (a) => [0, 0, 0], show: (a) => a < 0.6 },
  ],
  raider: (c) => [
    { g: 'box', col: 0x2a2a2a, p: [0.07, 0.14, 0], s: [0.08, 0.26, 0.1], walk: (w) => [sw(w, 0.9), 0, 0], pivot: 0.26 },
    { g: 'box', col: 0x2a2a2a, p: [-0.07, 0.14, 0], s: [0.08, 0.26, 0.1], walk: (w) => [-sw(w, 0.9), 0, 0], pivot: 0.26 },
    { g: 'box', col: c, p: [0, 0.38, 0.02], s: [0.22, 0.24, 0.16], r: [0.25, 0, 0] },
    { g: 'sph', col: 0xc58a5e, p: [0, 0.58, 0.05], s: [0.09, 0.1, 0.09] },
    { g: 'box', col: 0x1a1a1a, p: [0, 0.6, 0.12], s: [0.16, 0.04, 0.03] },
    { g: 'sph', col: C.wood, p: [0, 0.42, -0.14], s: [0.12, 0.14, 0.1] },
    { g: 'box', col: C.marble, p: [0.16, 0.38, 0.1], s: [0.03, 0.03, 0.26], metal: 1, atk: (a) => [-0.6 + a * 1.8, 0, 0], pivot: 0 },
  ],
  sapper: (c) => [
    { g: 'box', col: C.wood, p: [0.07, 0.12, 0], s: [0.09, 0.22, 0.1], walk: (w) => [sw(w, 1.0), 0, 0], pivot: 0.22 },
    { g: 'box', col: C.wood, p: [-0.07, 0.12, 0], s: [0.09, 0.22, 0.1], walk: (w) => [-sw(w, 1.0), 0, 0], pivot: 0.22 },
    { g: 'sph', col: c, p: [0, 0.34, 0], s: [0.17, 0.15, 0.15] },
    { g: 'sph', col: 0xd9a77e, p: [0, 0.5, 0.04], s: [0.09, 0.09, 0.09] },
    { g: 'sph', col: 0x2a1a3a, p: [0, 0.48, -0.18], s: [0.18, 0.18, 0.18] },
    { g: 'sph', col: 0xb07bff, p: [0, 0.6, -0.18], s: [0.06, 0.06, 0.06], glow: 1, pulse: 1 },
  ],
  colossus: (c) => [
    { g: 'box', col: C.stoneDark, p: [0.22, 0.32, 0], s: [0.26, 0.6, 0.3], walk: (w) => [sw(w, 0.35), 0, 0], pivot: 0.6 },
    { g: 'box', col: C.stoneDark, p: [-0.22, 0.32, 0], s: [0.26, 0.6, 0.3], walk: (w) => [-sw(w, 0.35), 0, 0], pivot: 0.6 },
    { g: 'dod', col: c, p: [0, 0.95, 0], s: [0.5, 0.45, 0.38] },
    { g: 'dod', col: C.stone, p: [0, 1.42, 0.05], s: [0.2, 0.2, 0.2] },
    { g: 'box', col: 0x6ff6e6, p: [0, 1.44, 0.22], s: [0.18, 0.04, 0.02], glow: 1 },
    { g: 'dod', col: C.stone, p: [0.55, 0.95, 0], s: [0.2, 0.4, 0.2], walk: (w) => [-sw(w, 0.4), 0, 0], atk: (a) => [-1.6 * a, 0, 0], pivot: 0.35 },
    { g: 'dod', col: C.stone, p: [-0.55, 0.95, 0], s: [0.2, 0.4, 0.2], walk: (w) => [sw(w, 0.4), 0, 0], atk: (a) => [-1.6 * a, 0, 0], pivot: 0.35 },
    { g: 'oct', col: 0x6ff6e6, p: [0, 1.0, 0.3], s: [0.09, 0.14, 0.05], glow: 1 },
  ],
  skyray: (c) => [
    { g: 'oct', col: c, p: [0, 0, 0], s: [0.7, 0.1, 0.45] },
    { g: 'oct', col: 0x0d3a52, p: [0, 0.03, -0.05], s: [0.6, 0.08, 0.38] },
    { g: 'box', col: c, p: [0, 0, -0.55], s: [0.03, 0.03, 0.6] },
    { g: 'sph', col: 0x9ff8ff, p: [0.1, 0.05, 0.3], s: [0.04, 0.04, 0.04], glow: 1 },
    { g: 'sph', col: 0x9ff8ff, p: [-0.1, 0.05, 0.3], s: [0.04, 0.04, 0.04], glow: 1 },
    { g: 'oct', col: 0x5ff0ff, p: [0.42, 0, 0], s: [0.3, 0.04, 0.22], glow: 1, flap: 1 },
    { g: 'oct', col: 0x5ff0ff, p: [-0.42, 0, 0], s: [0.3, 0.04, 0.22], glow: 1, flap: -1 },
  ],
  king: (c) => [
    { g: 'box', col: 0x8fa8c8, p: [0.2, 0.4, 0], s: [0.24, 0.8, 0.28], walk: (w) => [Math.sin(w) * 0.4, 0, 0], pivot: 0.8, metal: 1 },
    { g: 'box', col: 0x8fa8c8, p: [-0.2, 0.4, 0], s: [0.24, 0.8, 0.28], walk: (w) => [-Math.sin(w) * 0.4, 0, 0], pivot: 0.8, metal: 1 },
    { g: 'box', col: 0xdfe9f2, p: [0, 1.15, 0], s: [0.7, 0.8, 0.42], metal: 1 },
    { g: 'cone', col: 0x3a4a7a, p: [0, 0.85, -0.18], s: [0.6, 1.2, 0.12], r: [0.15, 0, 0] },
    { g: 'sph', col: 0xc9d8ff, p: [0, 1.75, 0], s: [0.22, 0.25, 0.22], metal: 1 },
    { g: 'box', col: 0x9ff8ff, p: [0, 1.76, 0.2], s: [0.22, 0.04, 0.03], glow: 1 },
    { g: 'cyl', col: C.gold, p: [0, 2.02, 0], s: [0.2, 0.12, 0.2], metal: 1 },
    { g: 'tor', col: 0xc9d8ff, p: [0, 1.9, -0.25], s: [0.55, 0.55, 0.55], glow: 1, spin: 1 },
    { g: 'box', col: 0xe8f4ff, p: [0.5, 1.2, 0.3], s: [0.1, 0.1, 1.4], metal: 1, atk: (a) => [-1.0 + a * 2.2, 0, 0], pivot: 1.2 },
    { g: 'box', col: 0xdfe9f2, p: [-0.45, 1.3, 0], s: [0.22, 0.5, 0.22], metal: 1 },
  ],
  phantom: (c) => [
    { g: 'cone', col: 0x2a2540, p: [0, 0.35, 0], s: [0.2, 0.6, 0.2], walk: (w) => [0, 0, Math.sin(w) * 0.08] },
    { g: 'sph', col: 0x1a1830, p: [0, 0.72, 0], s: [0.12, 0.13, 0.12] },
    { g: 'box', col: 0xb8a8ff, p: [0, 0.73, 0.1], s: [0.14, 0.03, 0.02], glow: 1 },
    { g: 'box', col: c, p: [0.2, 0.42, 0.08], s: [0.03, 0.03, 0.4], glow: 1, atk: (a) => [-0.7 + a * 1.8, 0, 0], pivot: 0.42 },
    { g: 'box', col: c, p: [-0.2, 0.42, 0.08], s: [0.03, 0.03, 0.4], glow: 1, atk: (a) => [-0.7 + a * 1.8, 0, 0], pivot: 0.42 },
  ],
  weaver: (c) => [
    { g: 'cone', col: c, p: [0, 0.45, 0], s: [0.26, 0.85, 0.26] },
    { g: 'sph', col: 0xe0c0a0, p: [0, 0.95, 0], s: [0.12, 0.13, 0.12] },
    { g: 'cone', col: 0x3a2a6a, p: [0, 1.1, 0], s: [0.17, 0.28, 0.17] },
    { g: 'cyl', col: C.wood, p: [0.24, 0.6, 0.05], s: [0.025, 1.1, 0.025], atk: (a) => [-0.4 * a, 0, 0], pivot: 0.3 },
    { g: 'oct', col: 0xc9a2ff, p: [0.24, 1.2, 0.05], s: [0.08, 0.12, 0.08], glow: 1, pulse: 1 },
    { g: 'tor', col: 0xc9a2ff, p: [0, 0.5, 0], s: [0.4, 0.4, 0.4], r: [Math.PI / 2, 0, 0], glow: 1, spin: 1 },
  ],
  wisp: (c) => [
    { g: 'sph', col: c, p: [0, 0.35, 0], s: [0.13, 0.15, 0.13], glow: 1, pulse: 1 },
    { g: 'cone', col: 0xe6dcff, p: [0, 0.18, -0.05], s: [0.08, 0.22, 0.08], r: [Math.PI, 0, 0], glow: 1 },
  ],
  ram: (c) => [
    { g: 'box', col: C.wood, p: [0, 0.55, 0], s: [0.9, 0.55, 1.7] },
    { g: 'box', col: c, p: [0, 1.0, -0.1], s: [0.95, 0.12, 1.5] },
    { g: 'cyl', col: C.iron, p: [0, 0.6, 1.1], s: [0.2, 0.8, 0.2], r: [Math.PI / 2, 0, 0], metal: 1, atk: (a) => [0, 0, 0] },
    { g: 'sph', col: C.brass, p: [0, 0.6, 1.5], s: [0.28, 0.28, 0.28], metal: 1 },
    { g: 'cyl', col: C.iron, p: [0.5, 0.28, 0.5], s: [0.28, 0.1, 0.28], r: [0, 0, Math.PI / 2], metal: 1 },
    { g: 'cyl', col: C.iron, p: [-0.5, 0.28, 0.5], s: [0.28, 0.1, 0.28], r: [0, 0, Math.PI / 2], metal: 1 },
    { g: 'cyl', col: C.iron, p: [0.5, 0.28, -0.5], s: [0.28, 0.1, 0.28], r: [0, 0, Math.PI / 2], metal: 1 },
    { g: 'cyl', col: C.iron, p: [-0.5, 0.28, -0.5], s: [0.28, 0.1, 0.28], r: [0, 0, Math.PI / 2], metal: 1 },
  ],
  aegis: (c) => [
    { g: 'box', col: C.iron, p: [0.12, 0.22, 0], s: [0.14, 0.42, 0.16], walk: (w) => [Math.sin(w) * 0.5, 0, 0], pivot: 0.42 },
    { g: 'box', col: C.iron, p: [-0.12, 0.22, 0], s: [0.14, 0.42, 0.16], walk: (w) => [-Math.sin(w) * 0.5, 0, 0], pivot: 0.42 },
    { g: 'box', col: c, p: [0, 0.65, 0], s: [0.46, 0.46, 0.3], metal: 1 },
    { g: 'sph', col: C.brass, p: [0, 0.98, 0], s: [0.15, 0.16, 0.15], metal: 1 },
    { g: 'box', col: C.gold, p: [0, 0.6, 0.26], s: [0.55, 0.7, 0.06], metal: 1, atk: (a) => [-0.3 * a, 0, 0], pivot: 0.6 },
    { g: 'sph', col: 0xffe7a3, p: [0, 0.6, 0.3], s: [0.09, 0.09, 0.03], glow: 1 },
  ],
  hawk: (c) => [
    { g: 'oct', col: c, p: [0, 0, 0], s: [0.22, 0.18, 0.55], metal: 1 },
    { g: 'cone', col: C.brass, p: [0, 0, 0.55], s: [0.08, 0.25, 0.08], r: [Math.PI / 2, 0, 0], metal: 1 },
    { g: 'box', col: C.brass, p: [0.45, 0.02, -0.05], s: [0.7, 0.03, 0.26], metal: 1, flap: 1 },
    { g: 'box', col: C.brass, p: [-0.45, 0.02, -0.05], s: [0.7, 0.03, 0.26], metal: 1, flap: -1 },
    { g: 'sph', col: 0x9ff8ff, p: [0, 0.08, 0.4], s: [0.05, 0.05, 0.05], glow: 1 },
    { g: 'box', col: c, p: [0, 0.03, -0.5], s: [0.25, 0.02, 0.25], r: [0, Math.PI / 4, 0] },
  ],
  kairo: (c) => [
    { g: 'cone', col: c, p: [0, 0.5, 0], s: [0.3, 1.0, 0.3], walk: (w) => [0, 0, Math.sin(w) * 0.05] },
    { g: 'box', col: C.gold, p: [0, 0.85, 0], s: [0.36, 0.06, 0.26], metal: 1 },
    { g: 'sph', col: 0xe0b48a, p: [0, 1.08, 0], s: [0.14, 0.15, 0.14] },
    { g: 'box', col: 0xf2ece0, p: [0, 1.03, 0.1], s: [0.14, 0.12, 0.05] },
    { g: 'cone', col: 0x2a1f5a, p: [0, 1.32, -0.02], s: [0.2, 0.42, 0.2] },
    { g: 'cyl', col: C.gold, p: [0.3, 0.7, 0.08], s: [0.03, 1.4, 0.03], metal: 1, atk: (a) => [-0.5 * a, 0, 0], pivot: 0.4 },
    { g: 'tor', col: 0x9ff8ff, p: [0.3, 1.45, 0.08], s: [0.14, 0.14, 0.14], glow: 1, spin: 1 },
    { g: 'sph', col: 0xc9a2ff, p: [0.3, 1.45, 0.08], s: [0.06, 0.06, 0.06], glow: 1, pulse: 1 },
  ],
  valka: (c) => [
    { g: 'box', col: C.iron, p: [0.1, 0.24, 0], s: [0.12, 0.46, 0.14], walk: (w) => [Math.sin(w) * 0.6, 0, 0], pivot: 0.46 },
    { g: 'box', col: C.iron, p: [-0.1, 0.24, 0], s: [0.12, 0.46, 0.14], walk: (w) => [-Math.sin(w) * 0.6, 0, 0], pivot: 0.46 },
    { g: 'box', col: c, p: [0, 0.68, 0], s: [0.38, 0.42, 0.24], metal: 1 },
    { g: 'cone', col: c, p: [0, 0.4, -0.12], s: [0.32, 0.6, 0.06], r: [0.25, 0, 0] },
    { g: 'sph', col: 0xd9a77e, p: [0, 0.98, 0], s: [0.13, 0.14, 0.13] },
    { g: 'cone', col: C.gold, p: [0, 1.14, 0], s: [0.15, 0.14, 0.15], metal: 1 },
    { g: 'box', col: C.marble, p: [0.3, 0.7, 0.15], s: [0.05, 0.05, 0.8], metal: 1, atk: (a) => [-0.8 + a * 2, 0, 0], pivot: 0.7 },
    { g: 'cyl', col: C.gold, p: [-0.28, 0.66, 0.06], s: [0.24, 0.05, 0.24], r: [0, 0, Math.PI / 2], metal: 1 },
  ],
  gear: (c) => [
    { g: 'box', col: C.iron, p: [0.09, 0.22, 0], s: [0.1, 0.42, 0.12], walk: (w) => [Math.sin(w) * 0.6, 0, 0], pivot: 0.42, metal: 1 },
    { g: 'box', col: C.iron, p: [-0.09, 0.22, 0], s: [0.1, 0.42, 0.12], walk: (w) => [-Math.sin(w) * 0.6, 0, 0], pivot: 0.42, metal: 1 },
    { g: 'box', col: C.brass, p: [0, 0.65, 0], s: [0.32, 0.4, 0.22], metal: 1 },
    { g: 'tor', col: C.bronze, p: [0, 0.65, -0.14], s: [0.16, 0.16, 0.16], metal: 1, spin: 1 },
    { g: 'box', col: C.brass, p: [0, 0.98, 0], s: [0.2, 0.2, 0.2], metal: 1 },
    { g: 'box', col: c, p: [0, 0.99, 0.1], s: [0.16, 0.05, 0.02], glow: 1 },
    { g: 'tor', col: C.bronze, p: [-0.22, 0.72, 0.15], s: [0.32, 0.32, 0.32], r: [0, Math.PI / 2, 0], metal: 1, atk: (a) => [0, 0, a * 0.3] },
  ],
  mender: (c) => [
    { g: 'sph', col: C.marble, p: [0, 0, 0], s: [0.2, 0.15, 0.2], metal: 1 },
    { g: 'cone', col: c, p: [0.2, 0.08, 0], s: [0.12, 0.28, 0.06], r: [0, 0, -1.1] },
    { g: 'cone', col: c, p: [-0.2, 0.08, 0], s: [0.12, 0.28, 0.06], r: [0, 0, 1.1] },
    { g: 'cone', col: c, p: [0, 0.08, 0.2], s: [0.06, 0.28, 0.12], r: [1.1, 0, 0] },
    { g: 'cone', col: c, p: [0, 0.08, -0.2], s: [0.06, 0.28, 0.12], r: [-1.1, 0, 0] },
    { g: 'sph', col: 0x9dffb0, p: [0, 0.16, 0], s: [0.08, 0.08, 0.08], glow: 1, pulse: 1 },
    { g: 'tor', col: C.gold, p: [0, -0.12, 0], s: [0.24, 0.24, 0.24], r: [Math.PI / 2, 0, 0], metal: 1, spin: 1 },
  ],
};

const PART_GEO = {
  box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.IcosahedronGeometry(1, 1), cone: new THREE.ConeGeometry(1, 1, 8),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10), tor: new THREE.TorusGeometry(0.8, 0.12, 6, 16), oct: new THREE.OctahedronGeometry(1, 0),
  dod: new THREE.DodecahedronGeometry(1, 0),
};

// A pool of instanced troops of one type (and one team colour).
export class TroopRig {
  constructor(scene, type, color, max = 200, variant = '') {
    this.type = type;
    const ghost = variant === 'ghost';
    this.parts = RIGS[type](color).map((p) => {
      const mat = p.glow || ghost ? new THREE.MeshBasicMaterial({ color: ghost ? new THREE.Color(p.col).lerp(new THREE.Color(0xc9d8ff), 0.6) : p.col, toneMapped: false, transparent: ghost, opacity: ghost ? 0.45 : 1, depthWrite: !ghost })
        : new THREE.MeshStandardMaterial({ color: p.col, roughness: p.metal ? 0.35 : 0.75, metalness: p.metal ? 0.7 : 0.05, flatShading: true });
      const m = new THREE.InstancedMesh(PART_GEO[p.g], mat, max);
      m.castShadow = !p.glow && TroopRig.shadows;
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
      const rest = new THREE.Matrix4().compose(new THREE.Vector3(...p.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.r || [0, 0, 0]))), new THREE.Vector3(...p.s));
      return { ...p, mesh: m, rest };
    });
    this.n = 0;
  }
  begin() { this.n = 0; }
  // add one troop instance: x,y,z world, yaw, walk phase, attack (0..1), time, scale
  push(x, y, z, yaw, walk, atk, time, scale = 1, flash = 0) {
    const i = this.n++;
    root.compose(v0.set(x, y, z), q0.setFromAxisAngle(UP, yaw), v1.set(scale, scale, scale));
    for (const p of this.parts) {
      let rx = 0, ry = 0, rz = 0, dy = 0;
      if (p.walk) { const w = p.walk(walk); rx += w[0]; ry += w[1]; rz += w[2]; }
      if (p.atk) { const a = p.atk(atk); rx += a[0]; ry += a[1]; rz += a[2]; }
      if (p.flap) rz += Math.sin(time * 6) * 0.5 * p.flap;
      if (p.spin) ry += time * 3;
      let s = 1;
      if (p.pulse) s = 1 + Math.sin(time * 8) * 0.25;
      if (p.show && !p.show(atk)) s = 0.0001;
      if (rx || ry || rz || p.pivot !== undefined) {
        // rotate around a pivot height (hip/shoulder)
        const pv = p.pivot ?? p.p[1];
        m0.makeTranslation(p.p[0], pv, p.p[2]);
        m1.makeRotationFromEuler(e0.set(rx, ry, rz));
        m0.multiply(m1);
        m1.makeTranslation(-p.p[0], -pv, -p.p[2]);
        m0.multiply(m1).multiply(p.rest);
      } else m0.copy(p.rest);
      if (s !== 1) m0.multiply(m1.makeScale(s, s, s));
      m2.multiplyMatrices(root, m0);
      p.mesh.setMatrixAt(i, m2);
    }
  }
  end() {
    for (const p of this.parts) { p.mesh.count = this.n; p.mesh.instanceMatrix.needsUpdate = true; }
  }
  dispose(scene) { for (const p of this.parts) { scene.remove(p.mesh); p.mesh.dispose(); } }
}
TroopRig.shadows = true; // High tier: real cast shadows. Below High: soft blob shadows (one draw call for every troop).

// Soft round shadows under troops, used below High so the shadow map can be cached.
export class Blobs {
  constructor(scene, max = 600) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }), max);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.count = 0;
    scene.add(this.mesh); this.n = 0; this.max = max;
  }
  begin() { this.n = 0; }
  push(x, z, r, y = 0) { if (this.n >= this.max) return; m2.makeScale(r, 1, r).setPosition(x, 0.04 + y * 0, z); this.mesh.setMatrixAt(this.n++, m2); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
}
const root = new THREE.Matrix4(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- walls (instanced)
export class Walls {
  constructor(scene, max = 220) {
    const post = new Kit();
    post.box(C.sand, [0, 0.45, 0], [0.56, 0.9, 0.56]);
    post.box(C.sandDark, [0, 0.95, 0], [0.66, 0.12, 0.66]);
    this.post = new THREE.InstancedMesh(THREE.mergeGeometries(post.parts.body), MAT.body, max);
    const bar = new Kit();
    bar.box(C.sandDark, [0, 0.38, 0.5], [0.44, 0.76, 1.0]);
    this.bar = new THREE.InstancedMesh(THREE.mergeGeometries(bar.parts.body), MAT.body, max * 2);
    const light = new Kit();
    light.box(0x7ff6ea, [0, 1.02, 0], [0.2, 0.04, 0.2], [0, 0, 0], { mat: 'glow', flat: true });
    this.light = new THREE.InstancedMesh(THREE.mergeGeometries(light.parts.glow), MAT.glow, max);
    for (const m of [this.post, this.bar, this.light]) { m.castShadow = m !== this.light; m.receiveShadow = true; m.count = 0; scene.add(m); m.instanceColor = null; }
    this.post.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    this.bar.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 6).fill(1), 3);
    this.scene = scene;
  }
  // walls: [{x, z, lvl, dead}] in tile coords; off: world offset
  set(walls, off) {
    const map = new Map();
    walls.forEach((w, i) => { if (!w.dead) map.set(w.x + ',' + w.z, w); });
    let np = 0, nb = 0;
    const tint = (l) => [1, 0.95, 0.88, 0.8, 0.74, 0.68][l - 1] || 1;
    for (const w of walls) {
      if (w.dead) continue;
      const x = w.x + 0.5 + off, z = w.z + 0.5 + off;
      const t = tint(w.lvl);
      m2.makeTranslation(x, 0, z); this.post.setMatrixAt(np, m2); this.light.setMatrixAt(np, m2);
      this.post.instanceColor.setXYZ(np, t, t * (w.lvl >= 5 ? 0.97 : 1), t * (w.lvl >= 5 ? 0.85 : 1));
      np++;
      for (const [dx, dz, rot] of [[1, 0, Math.PI / 2], [0, 1, 0]]) {
        if (!map.has(w.x + dx + ',' + (w.z + dz))) continue;
        m2.makeRotationY(rot).setPosition(x, 0, z); this.bar.setMatrixAt(nb, m2);
        this.bar.instanceColor.setXYZ(nb, t, t, t); nb++;
      }
    }
    this.post.count = this.light.count = np; this.bar.count = nb;
    for (const m of [this.post, this.bar, this.light]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  dispose() { for (const m of [this.post, this.bar, this.light]) this.scene.remove(m); }
}
