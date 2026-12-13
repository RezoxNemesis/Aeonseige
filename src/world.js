// Renderer, sky, the floating island, the sea of clouds and distant islands.
import * as THREE from '../vendor/three.js';
import { C, Kit, MAT } from './models.js';
import { GRID } from './data.js';

export const ISLAND_R = GRID / 2 + 1.6;
export const ENV = { time: { value: 0 } };
const V3 = (h) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);
const setL = (c, h) => c.setHex(h, THREE.LinearSRGBColorSpace);
// each biome: ground colours, sky colours, fog, sea of clouds, light
export const BIOMES = {
  meadow: { g1: 0x2b5c1a, g2: 0x557f22, dry: 0x8c803a, sand: 0xc7a46b, top: 0x21285f, mid: 0x8f73b8, hor: 0xffb88c, low: 0xfa9e7a, fog: 0xf0b89a, lo: 0xf28c80, hi: 0xffe1b8, sun: 0xffd9b0, sunI: 2.6, hemiS: 0xb9b2ff, hemiG: 0xf3b27a },
  desert: { g1: 0xc9964f, g2: 0xe0b46a, dry: 0xb3753e, sand: 0xf0cf8f, top: 0x2a2350, mid: 0xc2715a, hor: 0xffa860, low: 0xff8a50, fog: 0xf2a47a, lo: 0xe86a40, hi: 0xffd08a, sun: 0xffc890, sunI: 3.0, hemiS: 0xffc0a0, hemiG: 0xd08040 },
  jungle: { g1: 0x18421a, g2: 0x2f6a26, dry: 0x4a5a22, sand: 0x6b6a40, top: 0x1c2a33, mid: 0x4f6a6a, hor: 0x9fb7a8, low: 0x7f9a8a, fog: 0x8aa59a, lo: 0x6a8a84, hi: 0xc8d8cc, sun: 0xd8e8d0, sunI: 1.6, hemiS: 0x9fc0c0, hemiG: 0x4a6a40, weather: 'rain' },
  frost: { g1: 0xdfe9f2, g2: 0xf4f8fb, dry: 0xb8cadb, sand: 0xc9d8e6, top: 0x1a2a55, mid: 0x6f8fc8, hor: 0xd8e8ff, low: 0xb8cff0, fog: 0xc8d8f0, lo: 0x9fb8e0, hi: 0xf0f6ff, sun: 0xe8f0ff, sunI: 2.4, hemiS: 0xc8d8ff, hemiG: 0x8fa8c8, weather: 'snow' },
  dusk: { g1: 0x3c6a22, g2: 0x6a8c2c, dry: 0x8f7f3c, sand: 0xc89a70, top: 0x1a1d4a, mid: 0x7a55a0, hor: 0xff9a6a, low: 0xe8785c, fog: 0xd08c8c, lo: 0xc8707c, hi: 0xffcca4, sun: 0xffb080, sunI: 2.3, hemiS: 0xb0a0f0, hemiG: 0xd08a60 },
  night: { g1: 0x2c6a3a, g2: 0x4a8a4a, dry: 0x4f6a40, sand: 0x8a90a8, top: 0x040820, mid: 0x14205a, hor: 0x3a52a0, low: 0x22347a, fog: 0x26386a, lo: 0x12285a, hi: 0x5a80c8, sun: 0xb8ccff, sunI: 1.9, hemiS: 0x8aa4ff, hemiG: 0x3a4870, weather: 'fireflies' },
  heart: { g1: 0x3a2a6a, g2: 0x5a3f9a, dry: 0x2a6a7a, sand: 0x8f7fd0, top: 0x05061a, mid: 0x2a1a5a, hor: 0x8a5ad0, low: 0x5a2fa0, fog: 0x4a3a8a, lo: 0x5a3fb0, hi: 0xc9a2ff, sun: 0xd8c8ff, sunI: 2.0, hemiS: 0x9f8fff, hemiG: 0x3a2a7a, weather: 'motes' },
};

export function makeRenderer(canvas, quality) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = quality !== 'low';
  r.shadowMap.type = THREE.PCFShadowMap;
  return r;
}

// simple value-noise helpers shared by shaders
const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p*=2.03; a*=.5; } return v; }
`;

export class World {
  constructor(renderer, quality) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xf0b89a, 90, 320);
    this.quality = quality;
    this.buildSky();
    this.buildLights();
    this.buildIsland();
    this.buildCloudSea();
    this.buildDistant();
    this.buildGrid();
    // environment map from the sky so metals and glass catch the dusk colours
    const pm = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(this.sky.clone());
    this.scene.environment = pm.fromScene(envScene, 0.03).texture;
    this.scene.environmentIntensity = 0.55;
  }

  buildSky() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: ENV.time, uSun: { value: new THREE.Vector3(-0.55, 0.32, -0.75).normalize() }, uTop: { value: V3(0x21285f) }, uMid: { value: V3(0x8f73b8) }, uHor: { value: V3(0xffb88c) }, uLow: { value: V3(0xfa9e7a) } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 uSun, uTop, uMid, uHor, uLow; uniform float uTime; ${NOISE}
        void main(){
          float y = vDir.y;
          vec3 top = uTop, mid = uMid, hor = uHor, low = uLow;
          vec3 c = y > 0.0 ? mix(hor, mix(mid, top, smoothstep(0.15, 0.75, y)), smoothstep(0.0, 0.25, y)) : mix(hor, low, smoothstep(0.0, -0.3, y));
          float sd = max(dot(vDir, uSun), 0.0);
          c += vec3(1.0,0.75,0.45) * pow(sd, 8.0) * 0.55 + vec3(1.0,0.9,0.7) * pow(sd, 400.0) * 3.0;
          // soft high clouds
          vec2 uv = vDir.xz / (y + 0.25) * 1.4 + vec2(uTime*0.004, 0.0);
          float cl = smoothstep(0.55, 0.85, fbm(uv*1.3)) * smoothstep(0.02, 0.25, y);
          c = mix(c, mix(vec3(1.0,0.85,0.8), vec3(1.0,0.7,0.6), 1.0-sd), cl*0.55);
          // stars near the top
          float st = step(0.998, h21(floor(vDir.xz/(y+0.05)*90.0))) * smoothstep(0.45, 0.9, y);
          c += st * 0.8;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
    this.scene.add(this.sky);
  }

  buildLights() {
    const sun = new THREE.DirectionalLight(0xffd9b0, 2.6);
    sun.position.set(-26, 30, -34);
    sun.castShadow = this.quality !== 'low';
    const sz = this.quality === 'high' ? 2048 : 1024;
    sun.shadow.mapSize.set(sz, sz);
    const sc = sun.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 5; sc.far = 110;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.sun = sun;
    this.hemi = new THREE.HemisphereLight(0xb9b2ff, 0xf3b27a, 0.9);
    this.scene.add(this.hemi);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 0.5);
    rim.position.set(30, 14, 30);
    this.scene.add(rim);
  }

  buildIsland() {
    const R = ISLAND_R;
    // top: grass with painted variation, sandy rim
    const top = new THREE.CircleGeometry(R, 96, 0, Math.PI * 2);
    top.rotateX(-Math.PI / 2);
    const grass = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    this.groundU = { uG1: { value: V3(0x2b5c1a) }, uG2: { value: V3(0x557f22) }, uDry: { value: V3(0x8c803a) }, uSand: { value: V3(0xc7a46b) } };
    grass.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.groundU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform vec3 uG1, uG2, uDry, uSand;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
        float n = fbm(vW.xz*0.18), n2 = fbm(vW.xz*1.3+7.0);
        vec3 g1 = uG1, g2 = uG2, dry = uDry, sand = uSand;
        vec3 c = mix(g1, g2, n); c = mix(c, dry, smoothstep(0.62, 0.8, n2)*0.5);
        float r = length(vW.xz);
        c = mix(c, sand, smoothstep(${(R - 1.8).toFixed(2)}, ${(R - 0.6).toFixed(2)}, r + (n2-0.5)*1.2));
        c *= 0.85 + 0.3*n2;
        diffuseColor.rgb = c;`);
    };
    const t = new THREE.Mesh(top, grass);
    t.receiveShadow = true;
    t.name = 'ground';
    this.scene.add(t);
    this.ground = t;

    // underside: a jagged rock cone with strata
    const under = new THREE.ConeGeometry(R, 26, 48, 10, true);
    under.rotateX(Math.PI);
    under.translate(0, -13, 0);
    const p = under.attributes.position;
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = y > -0.2 ? 1 : 1 + Math.sin(a * 7 + y * 0.7) * 0.08 + Math.sin(a * 13 - y * 1.3) * 0.05;
      const drop = y < -1 ? Math.sin(a * 5) * 1.5 : 0;
      p.setXYZ(i, x * k, y + drop, z * k);
      const strata = 0.5 + 0.5 * Math.sin(y * 1.4 + Math.sin(a * 3) * 0.8);
      const c = new THREE.Color().lerpColors(new THREE.Color(0x8a6a4a), new THREE.Color(0x5a4a5e), Math.min(1, -y / 22)).multiplyScalar(0.85 + strata * 0.25);
      if (y > -1.2) c.set(0x6b8a3a);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    under.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    under.computeVertexNormals();
    const u = new THREE.Mesh(under, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    this.scene.add(u);

    // hanging crystals and rim decoration
    const k = new Kit();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.sin(i) * 0.2, r = R * (0.55 + (i % 3) * 0.12);
      k.add(new THREE.OctahedronGeometry(1, 0), i % 2 ? 0x6ff6e6 : 0xb48cff, [Math.cos(a) * r, -6 - (i % 4) * 2.2, Math.sin(a) * r], [0.2, i, 0.1], [0.5, 2.2, 0.5], { mat: 'glow' });
    }
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + Math.sin(i * 3.1) * 0.05, r = R - 0.6 - (i % 3) * 0.25;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (i % 3 === 0) { // tree
        k.cyl(C.wood, [x, 0.5, z], 0.1, 1.0, 6);
        k.add(new THREE.IcosahedronGeometry(1, 0), i % 2 ? 0x4f9a3a : 0x6fae3a, [x, 1.4, z], [i, i, 0], [0.7, 0.8, 0.7]);
        k.add(new THREE.IcosahedronGeometry(1, 0), 0x3f8a3a, [x + 0.2, 1.9, z], [i, 0, i], [0.45, 0.5, 0.45]);
      } else if (i % 3 === 1) {
        k.add(new THREE.DodecahedronGeometry(1, 0), i % 2 ? C.stone : C.sandDark, [x, 0.2, z], [i, i * 2, 0], [0.45, 0.35, 0.4]);
      } else {
        for (let f = 0; f < 3; f++) k.sphere([0xf06fa4, 0xf2d64b, 0xffffff][f], [x + Math.sin(f * 2) * 0.25, 0.12, z + Math.cos(f * 2) * 0.25], 0.08, { flat: true });
      }
    }
    const deco = k.build(new THREE.Group());
    this.scene.add(deco);

    // waterfalls pouring off the edge
    this.falls = [];
    const fallMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uTime: ENV.time },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE}
        void main(){ float n = fbm(vec2(vUv.x*6.0, vUv.y*3.0 + uTime*1.6));
          float edge = smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x);
          float a = edge * (0.35 + n*0.6) * smoothstep(0.0, 0.5, vUv.y);
          gl_FragColor = vec4(vec3(0.7,0.92,1.0)*a, a); }`,
    });
    for (const a of [0.9, 3.6]) {
      const g = new THREE.PlaneGeometry(2.2, 34, 1, 1);
      const m = new THREE.Mesh(g, fallMat);
      m.position.set(Math.cos(a) * (R + 0.2), -17, Math.sin(a) * (R + 0.2));
      m.lookAt(0, -17, 0);
      this.scene.add(m);
      // the stream on top
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2), new THREE.MeshStandardMaterial({ color: 0x5fc8e8, roughness: 0.1, metalness: 0.2 }));
      s.rotation.x = -Math.PI / 2; s.rotation.z = -a + Math.PI / 2;
      s.position.set(Math.cos(a) * (R - 1.2), 0.02, Math.sin(a) * (R - 1.2));
      this.scene.add(s);
    }
  }

  buildCloudSea() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: ENV.time, uLo: { value: V3(0xf28c80) }, uHi: { value: V3(0xffe1b8) } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec3 uLo, uHi; ${NOISE}
        void main(){
          vec2 p = vW.xz*0.012 + vec2(uTime*0.006, uTime*0.003);
          float n = fbm(p) * 0.65 + fbm(p*3.1 - uTime*0.01) * 0.35;
          vec3 lo = uLo, hi = uHi;
          vec3 c = mix(lo, hi, smoothstep(0.35, 0.75, n));
          float d = length(vW.xz);
          float a = smoothstep(0.25, 0.55, n) * (1.0 - smoothstep(250.0, 390.0, d));
          gl_FragColor = vec4(c, a*0.95);
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(800, 800, 1, 1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = -38;
    this.scene.add(m);
    this.seaMat = mat;
    const m2 = m.clone(); m2.position.y = -48; m2.scale.setScalar(1.3); this.scene.add(m2);
  }

  buildDistant() {
    this.distant = [];
    const spots = [[-80, -14, -95, 9], [95, -8, -60, 6], [-120, 4, 30, 12], [70, -22, 110, 8], [-40, 12, 140, 5], [150, 6, 20, 10]];
    for (const [x, y, z, r] of spots) {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, 1.2, 14), new THREE.MeshStandardMaterial({ color: 0x6b8a3a, roughness: 1, flatShading: true }));
      const bot = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * 1.8, 14), new THREE.MeshStandardMaterial({ color: 0x7a5a48, roughness: 1, flatShading: true }));
      bot.rotation.x = Math.PI; bot.position.y = -r * 0.9 - 0.6;
      g.add(top, bot);
      for (let i = 0; i < 4; i++) {
        const t = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.18, 0), new THREE.MeshStandardMaterial({ color: 0x4f8a3a, flatShading: true }));
        t.position.set(Math.sin(i * 2.3) * r * 0.5, r * 0.2, Math.cos(i * 2.3) * r * 0.5);
        g.add(t);
      }
      if (r > 8) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1, r * 0.6, 8), new THREE.MeshStandardMaterial({ color: C.sand }));
        tower.position.y = r * 0.3; g.add(tower);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, 6.3, 0, 1.6), new THREE.MeshStandardMaterial({ color: C.teal }));
        dome.position.y = r * 0.6; g.add(dome);
      }
      g.position.set(x, y, z);
      g.userData.base = y;
      this.scene.add(g);
      this.distant.push(g);
    }
  }

  buildGrid() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uAlpha: { value: 0 }, uR: { value: GRID / 2 + 0.5 } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vP; uniform float uAlpha, uR;
        void main(){ vec2 g = abs(fract(vP)-0.5); float l = smoothstep(0.46, 0.5, max(g.x,g.y));
          float inside = 1.0 - smoothstep(uR-0.6, uR, length(vP));
          gl_FragColor = vec4(1.0,0.97,0.85, l*uAlpha*0.4*inside); }`,
    });
    const g = new THREE.PlaneGeometry(GRID, GRID, 1, 1);
    g.rotateX(-Math.PI / 2);
    this.grid = new THREE.Mesh(g, mat);
    this.grid.position.y = 0.03;
    this.grid.renderOrder = 2;
    this.scene.add(this.grid);
  }

  setBiome(name) {
    const B = BIOMES[name] || BIOMES.meadow;
    if (this.biome === name) return;
    this.biome = name;
    const u = this.groundU;
    setL(u.uG1.value, B.g1); setL(u.uG2.value, B.g2); setL(u.uDry.value, B.dry); setL(u.uSand.value, B.sand);
    const su = this.sky.material.uniforms;
    setL(su.uTop.value, B.top); setL(su.uMid.value, B.mid); setL(su.uHor.value, B.hor); setL(su.uLow.value, B.low);
    this.scene.fog.color.set(B.fog);
    setL(this.seaMat.uniforms.uLo.value, B.lo); setL(this.seaMat.uniforms.uHi.value, B.hi);
    this.sun.color.set(B.sun); this.sun.intensity = B.sunI;
    this.hemi.color.set(B.hemiS); this.hemi.groundColor.set(B.hemiG);
    this.setWeather(B.weather || null);
  }
  setWeather(kind) {
    if (this.weather) { this.scene.remove(this.weather); this.weather = null; }
    if (!kind) return;
    const ff = kind === 'fireflies'; if (ff) kind = 'motes';
    const N = ff ? 260 : kind === 'rain' ? 2500 : kind === 'snow' ? 1800 : 700;
    const pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 70; pos[i * 3 + 1] = Math.random() * 30; pos[i * 3 + 2] = (Math.random() - 0.5) * 70; seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const fall = ff ? -0.12 : kind === 'rain' ? 22.0 : kind === 'snow' ? 1.6 : -0.6;
    const col = ff ? 'vec3(1.0,0.92,0.45)' : kind === 'rain' ? 'vec3(0.75,0.85,0.95)' : kind === 'snow' ? 'vec3(1.0)' : 'vec3(0.8,0.7,1.0)';
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: kind === 'motes' ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime: ENV.time, uScale: { value: this.pointScale || 300 } },
      vertexShader: `attribute float seed; uniform float uTime, uScale; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y - uTime*${fall.toFixed(2)}*(0.8+seed*0.4), 30.0) - 4.0;
          p.x += sin(uTime*0.7 + seed*20.0) * ${kind === 'rain' ? '0.2' : '1.2'}; p.z += cos(uTime*0.5 + seed*13.0) * ${kind === 'rain' ? '0.2' : '1.0'};
          vec4 mv = modelViewMatrix*vec4(p,1.); vA = smoothstep(-4.0, 0.0, p.y) * ${kind === 'motes' ? '(0.5+0.5*sin(uTime*2.0+seed*30.0))' : '1.0'};
          float d = -mv.z; vA *= smoothstep(4.0, 12.0, d);
          gl_PointSize = min(${kind === 'rain' ? '14.0' : '7.0'}, ${kind === 'rain' ? '1.1' : kind === 'snow' ? '0.9' : '1.3'} * uScale / d); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord-0.5; ${kind === 'rain' ? 'float a = smoothstep(0.08,0.0,abs(d.x))*0.35;' : kind === 'snow' ? 'float a = smoothstep(0.5,0.1,length(d))*0.8;' : 'float a = smoothstep(0.5,0.0,length(d))*0.6;'} gl_FragColor = vec4(${col}, a*vA); }`,
    });
    this.weather = new THREE.Points(g, mat);
    this.weather.frustumCulled = false;
    this.weather.renderOrder = 6;
    this.scene.add(this.weather);
  }

  update(dt, t) {
    ENV.time.value = t;
    for (const [i, d] of this.distant.entries()) d.position.y = d.userData.base + Math.sin(t * 0.25 + i) * 1.2;
  }
}
