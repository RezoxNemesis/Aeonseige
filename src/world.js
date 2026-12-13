// Renderer, sky, the floating island, the sea of clouds and distant islands.
import * as THREE from '../vendor/three.js';
import { C, Kit, MAT } from './models.js';
import { GRID } from './data.js';

export const ISLAND_R = GRID / 2 + 1.6;
export const ENV = { time: { value: 0 } };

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
      uniforms: { uTime: ENV.time, uSun: { value: new THREE.Vector3(-0.55, 0.32, -0.75).normalize() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 uSun; uniform float uTime; ${NOISE}
        void main(){
          float y = vDir.y;
          vec3 top = vec3(0.13,0.16,0.38), mid = vec3(0.56,0.45,0.72), hor = vec3(1.0,0.72,0.55), low = vec3(0.98,0.62,0.48);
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
    this.scene.add(new THREE.HemisphereLight(0xb9b2ff, 0xf3b27a, 0.9));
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
    grass.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
        float n = fbm(vW.xz*0.18), n2 = fbm(vW.xz*1.3+7.0);
        vec3 g1 = vec3(0.17,0.36,0.1), g2 = vec3(0.33,0.5,0.13), dry = vec3(0.55,0.5,0.22), sand = vec3(0.78,0.64,0.42);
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
      uniforms: { uTime: ENV.time },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vW; uniform float uTime; ${NOISE}
        void main(){
          vec2 p = vW.xz*0.012 + vec2(uTime*0.006, uTime*0.003);
          float n = fbm(p) * 0.65 + fbm(p*3.1 - uTime*0.01) * 0.35;
          vec3 lo = vec3(0.95,0.55,0.5), hi = vec3(1.0,0.88,0.72);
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

  update(dt, t) {
    ENV.time.value = t;
    for (const [i, d] of this.distant.entries()) d.position.y = d.userData.base + Math.sin(t * 0.25 + i) * 1.2;
  }
}
