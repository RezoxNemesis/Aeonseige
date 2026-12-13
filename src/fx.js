// Visual effects: particles, physical debris, lightning, projectiles, health bars, ground rings.
import * as THREE from '../vendor/three.js';

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler();
const col = new THREE.Color();

// ---------------------------------------------------------------- particles
export class Particles {
  constructor(scene, max = 3000, additive = true) {
    this.max = max;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.colr = new Float32Array(max * 4); this.size = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.colr, 4));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 300 } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale;
        void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d); float a = smoothstep(0.5, 0.1, r); gl_FragColor = vec4(vC.rgb, vC.a*a); }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.list = [];
    this.additive = additive;
  }
  // p: {x,y,z, vx,vy,vz, life, size, grow, color:[r,g,b], alpha, drag, grav}
  add(p) {
    if (this.list.length >= this.max) this.list.shift();
    p.age = 0; p.drag ??= 1; p.grav ??= 0; p.grow ??= 0; p.alpha ??= 1;
    this.list.push(p);
  }
  burst(x, y, z, n, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = (o.speed || 3) * (0.4 + Math.random() * 0.6);
      const r = Math.sqrt(1 - u * u);
      this.add({
        x: x + (Math.random() - 0.5) * (o.spread || 0), y: y + Math.random() * (o.rise || 0), z: z + (Math.random() - 0.5) * (o.spread || 0),
        vx: Math.cos(a) * r * sp, vy: Math.abs(u) * sp * (o.up ?? 1) + (o.lift || 0), vz: Math.sin(a) * r * sp,
        life: (o.life || 0.6) * (0.6 + Math.random() * 0.6), size: (o.size || 0.3) * (0.6 + Math.random() * 0.8), grow: o.grow || 0,
        color: o.color, alpha: o.alpha ?? 1, drag: o.drag ?? 0.9, grav: o.grav ?? 0,
      });
    }
  }
  update(dt) {
    let n = 0;
    const keep = [];
    for (const p of this.list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      keep.push(p);
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d; p.vy = p.vy * d - p.grav * dt; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02 && p.grav > 0) { p.y = 0.02; p.vy *= -0.3; }
      const k = p.age / p.life;
      this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z;
      const c = p.color;
      this.colr[n * 4] = c[0]; this.colr[n * 4 + 1] = c[1]; this.colr[n * 4 + 2] = c[2];
      this.colr[n * 4 + 3] = p.alpha * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      this.size[n] = p.size * (1 + p.grow * k);
      n++;
    }
    this.list = keep;
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true;
  }
  clear() { this.list = []; this.points.geometry.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------- debris
// Real blocks that fly, tumble, bounce and settle into rubble.
export class Debris {
  constructor(scene, max = 900) {
    this.max = max;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, flatShading: true });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.list = [];
  }
  // spawn chunks of a building. chunks are local boxes; (ox,oz) world centre; power = blast strength
  shatter(chunks, ox, oz, rot, power = 1, frac = 1, limit = 60) {
    const cr = Math.cos(rot), sr = Math.sin(rot);
    let n = 0;
    for (const c of chunks) {
      if (Math.random() > frac) continue;
      // split big blocks into a few smaller pieces
      const pieces = Math.min(4, Math.max(1, Math.round((c.sx * c.sy * c.sz) / 0.15)));
      for (let i = 0; i < pieces && n < limit; i++, n++) {
        const lx = c.x + (Math.random() - 0.5) * c.sx * 0.6, lz = c.z + (Math.random() - 0.5) * c.sz * 0.6;
        const x = ox + lx * cr + lz * sr, z = oz - lx * sr + lz * cr;
        const y = c.y + (Math.random() - 0.5) * c.sy * 0.6;
        const dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz) + 0.3;
        const s = Math.min(0.75, Math.cbrt((c.sx * c.sy * c.sz) / pieces));
        this.add({
          x, y, z, vx: (dx / d) * (1.5 + Math.random() * 3) * power, vy: (2 + Math.random() * 4.5) * power, vz: (dz / d) * (1.5 + Math.random() * 3) * power,
          sx: Math.min(c.sx, 0.85, s * (0.7 + Math.random() * 0.5)), sy: Math.min(c.sy, 0.7, s * (0.6 + Math.random() * 0.5)), sz: Math.min(c.sz, 0.85, s * (0.7 + Math.random() * 0.5)),
          color: c.color, glow: c.glow,
        });
      }
    }
  }
  add(o) {
    if (this.list.length >= this.max) {
      // recycle the oldest resting piece
      const i = this.list.findIndex((d) => d.rest);
      this.list.splice(i >= 0 ? i : 0, 1);
    }
    o.rx = Math.random() * 6; o.ry = Math.random() * 6; o.rz = Math.random() * 6;
    o.wx = (Math.random() - 0.5) * 12; o.wy = (Math.random() - 0.5) * 12; o.wz = (Math.random() - 0.5) * 12;
    o.rest = false; o.age = 0;
    col.set(o.color);
    if (!o.glow) col.multiplyScalar(0.75 + Math.random() * 0.25);
    o.c = [col.r, col.g, col.b];
    this.list.push(o);
  }
  update(dt) {
    let n = 0;
    for (const d of this.list) {
      d.age += dt;
      if (!d.rest) {
        d.vy -= 18 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        d.rx += d.wx * dt; d.ry += d.wy * dt; d.rz += d.wz * dt;
        const floor = d.sy * 0.5;
        if (d.y < floor) {
          d.y = floor;
          if (Math.abs(d.vy) < 1.2) {
            d.vy = 0; d.vx *= 0.6; d.vz *= 0.6; d.wx *= 0.5; d.wy *= 0.5; d.wz *= 0.5;
            if (Math.hypot(d.vx, d.vz) < 0.15) {
              d.rest = true;
              // settle flat-ish on the ground
              d.rx = Math.round(d.rx / (Math.PI / 2)) * (Math.PI / 2); d.rz = Math.round(d.rz / (Math.PI / 2)) * (Math.PI / 2);
            }
          } else { d.vy = -d.vy * 0.35; d.vx *= 0.7; d.vz *= 0.7; d.wx *= 0.7; d.wz *= 0.7; }
        }
        // the island has an edge: off you go
        if (Math.hypot(d.x, d.z) > 22.5 && d.y <= d.sy) d.y -= 0.01;
      }
      // settled rubble slowly crumbles to a low pile, so a ruined base reads as ruins, not a heap of crates
      const k = d.rest && d.age > 4 ? Math.max(0.42, 1 - (d.age - 4) * 0.12) : 1;
      tmpM.compose(tmpV.set(d.x, d.rest ? d.sy * 0.5 * k : d.y, d.z), tmpQ.setFromEuler(tmpE.set(d.rx, d.ry, d.rz)), tmpS.set(d.sx * k, d.sy * k, d.sz * k));
      this.mesh.setMatrixAt(n, tmpM);
      this.mesh.instanceColor.setXYZ(n, d.c[0], d.c[1], d.c[2]);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { this.list = []; this.mesh.count = 0; }
}

// ---------------------------------------------------------------- lightning
export class Bolts {
  constructor(scene, color = 0xbff4ff, jitter = 0.35) {
    this.jitter = jitter;
    this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(6000 * 3);
    this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.lines = new THREE.LineSegments(this.g, this.mat);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
    this.list = [];
  }
  add(pts, life = 0.22) { this.list.push({ pts, life, age: 0 }); }
  update(dt) {
    let n = 0;
    this.list = this.list.filter((b) => (b.age += dt) < b.life);
    for (const b of this.list) {
      for (let k = 0; k + 1 < b.pts.length; k++) {
        const [ax, ay, az] = b.pts[k], [bx, by, bz] = b.pts[k + 1];
        let px = ax, py = ay, pz = az;
        const segs = 7;
        for (let s = 1; s <= segs; s++) {
          const t = s / segs, j = s === segs ? 0 : this.jitter;
          const x = ax + (bx - ax) * t + (Math.random() - 0.5) * j, y = ay + (by - ay) * t + (Math.random() - 0.5) * j, z = az + (bz - az) * t + (Math.random() - 0.5) * j;
          if (n < 5990) { this.pos.set([px, py, pz, x, y, z], n * 3); n += 2; }
          px = x; py = y; pz = z;
        }
      }
    }
    this.g.setDrawRange(0, n);
    this.g.attributes.position.needsUpdate = true;
  }
  clear() { this.list = []; }
}

// ---------------------------------------------------------------- projectiles (instanced glowing shapes)
const PROJ = {
  bolt: { color: 0x7ffff0, s: [0.1, 0.1, 0.45] }, lance: { color: 0xbff4ff, s: [0.08, 0.08, 0.7] }, arrow: { color: 0xffa040, s: [0.05, 0.05, 0.4] },
  ball: { color: 0x2a2a30, s: [0.22, 0.22, 0.22], solid: true }, comet: { color: 0xff7a30, s: [0.32, 0.32, 0.32] },
};
export class Projectiles {
  constructor(scene) {
    this.kinds = {};
    for (const [k, p] of Object.entries(PROJ)) {
      const mat = p.solid ? new THREE.MeshStandardMaterial({ color: p.color, metalness: 0.6, roughness: 0.4 }) : new THREE.MeshBasicMaterial({ color: p.color, toneMapped: false });
      const m = new THREE.InstancedMesh(k === 'comet' || k === 'ball' ? new THREE.IcosahedronGeometry(1, 1) : new THREE.OctahedronGeometry(1, 0), mat, 200);
      m.frustumCulled = false; m.count = 0;
      scene.add(m);
      this.kinds[k] = { mesh: m, n: 0, s: p.s };
    }
    this.prev = new Map();
  }
  sync(projs, fx, off, dt) {
    for (const k of Object.values(this.kinds)) k.n = 0;
    const seen = new Map();
    for (const p of projs) {
      const k = this.kinds[p.kind];
      if (!k) continue;
      const x = p.x + off, z = p.z + off;
      const pr = this.prev.get(p.id);
      let dx = 0, dy = 0, dz = 1;
      if (pr) { dx = x - pr[0]; dy = p.y - pr[1]; dz = z - pr[2]; }
      const len = Math.hypot(dx, dy, dz) || 1;
      tmpV.set(dx / len, dy / len, dz / len);
      tmpQ.setFromUnitVectors(Z, tmpV);
      const pulse = p.frozen ? 1.25 : 1;
      tmpM.compose(tmpS.set(x, p.y, z), tmpQ, new THREE.Vector3(k.s[0] * pulse, k.s[1] * pulse, k.s[2] * pulse));
      k.mesh.setMatrixAt(k.n++, tmpM);
      seen.set(p.id, [x, p.y, z]);
      // trails
      if (fx && !p.frozen && dt > 0) {
        if (p.kind === 'comet') fx.add({ x, y: p.y, z, vx: 0, vy: 0.3, vz: 0, life: 0.6, size: 0.7, grow: 1, color: [1, 0.45, 0.15], alpha: 0.8 });
        else if (p.kind !== 'ball') fx.add({ x, y: p.y, z, vx: 0, vy: 0, vz: 0, life: 0.2, size: 0.25, color: p.kind === 'arrow' ? [1, 0.6, 0.2] : [0.5, 1, 0.95], alpha: 0.7 });
      }
    }
    this.prev = seen;
    for (const k of Object.values(this.kinds)) { k.mesh.count = k.n; k.mesh.instanceMatrix.needsUpdate = true; }
  }
  clear() { this.prev.clear(); for (const k of Object.values(this.kinds)) k.mesh.count = 0; }
}
const Z = new THREE.Vector3(0, 0, 1);

// ---------------------------------------------------------------- health bars (billboards)
export class Bars {
  constructor(scene, max = 400) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0.5, 0, 0);
    this.bg = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x10121a, transparent: true, opacity: 0.75, depthTest: false, toneMapped: false }), max);
    this.fg = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, toneMapped: false }), max);
    this.fg.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    for (const m of [this.bg, this.fg]) { m.frustumCulled = false; m.count = 0; m.renderOrder = m === this.fg ? 21 : 20; scene.add(m); }
    this.n = 0;
  }
  begin() { this.n = 0; }
  push(x, y, z, w, frac, color, camQ) {
    const i = this.n++;
    tmpQ.copy(camQ);
    // left edge so the bar fills from left
    tmpV.set(-w / 2, 0, 0).applyQuaternion(tmpQ);
    tmpM.compose(tmpS.set(x + tmpV.x, y + tmpV.y, z + tmpV.z), tmpQ, new THREE.Vector3(w, 0.11, 1));
    this.bg.setMatrixAt(i, tmpM);
    tmpM.compose(tmpS.set(x + tmpV.x, y + tmpV.y, z + tmpV.z), tmpQ, new THREE.Vector3(Math.max(0.001, w * frac), 0.07, 1));
    this.fg.setMatrixAt(i, tmpM);
    col.set(color);
    this.fg.instanceColor.setXYZ(i, col.r, col.g, col.b);
  }
  end() {
    for (const m of [this.bg, this.fg]) { m.count = this.n; m.instanceMatrix.needsUpdate = true; }
    this.fg.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- ground rings (reload arcs, power zones, ranges)
export function ringMaterial(color, opts = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uFrac: { value: 1 }, uAlpha: { value: 1 }, uTime: { value: 0 }, uFill: { value: opts.fill || 0 }, uInner: { value: opts.inner ?? 0.86 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uFrac, uAlpha, uTime, uFill, uInner;
      void main(){ vec2 p = vUv*2.0-1.0; float r = length(p); if (r > 1.0) discard;
        float ang = atan(p.x, -p.y)/6.2831853 + 0.5;
        float band = smoothstep(uInner-0.03, uInner, r) * (1.0 - smoothstep(0.97, 1.0, r));
        float on = step(ang, uFrac);
        float a = band * mix(0.18, 1.0, on);
        a += uFill * (0.12 + 0.06*sin(r*18.0 - uTime*4.0)) * (1.0 - smoothstep(0.9, 1.0, r));
        gl_FragColor = vec4(uColor, a*uAlpha); }`,
  });
}
export function ringMesh(color, radius, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), ringMaterial(color, opts));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.05;
  m.renderOrder = 3;
  return m;
}
