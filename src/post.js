// Post-processing for the High graphics tier: HDR bloom, a soft vignette and a light colour grade.
// The scene renders into a multisampled half-float target; bright parts are blurred at quarter size
// and added back before tone mapping, so glowing crystals, lances and explosions bloom.
import * as THREE from '../vendor/three.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.a = new THREE.WebGLRenderTarget(4, 4, o);
    this.b = new THREE.WebGLRenderTarget(4, 4, o);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.fs = new THREE.Scene(); this.fs.add(this.quad);
    this.bright = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uThresh: { value: 1.15 } }, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tSrc; uniform float uThresh; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tSrc, vUv).rgb; float l = dot(c, vec3(0.2126,0.7152,0.0722));
          gl_FragColor = vec4(c * smoothstep(uThresh, uThresh + 1.2, l), 1.0); }`,
    });
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.227;
          c += (texture2D(tSrc, vUv + uDir*1.38).rgb + texture2D(tSrc, vUv - uDir*1.38).rgb) * 0.316;
          c += (texture2D(tSrc, vUv + uDir*3.23).rgb + texture2D(tSrc, vUv - uDir*3.23).rgb) * 0.070;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.comp = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.55 }, uAspect: { value: 1 } }, vertexShader: VERT,
      depthTest: false, depthWrite: false, toneMapped: true,
      fragmentShader: `uniform sampler2D tScene, tBloom; uniform float uBloom, uAspect; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uBloom;
          vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0); c *= mix(1.0, 0.78, smoothstep(0.35, 1.05, length(d)));
          float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = mix(vec3(l), c, 1.08);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  }
  setSize(w, h, pr) {
    const W = Math.max(4, Math.floor(w * pr)), H = Math.max(4, Math.floor(h * pr));
    this.scene.setSize(W, H);
    this.a.setSize(Math.max(4, W >> 2), Math.max(4, H >> 2)); this.b.setSize(Math.max(4, W >> 2), Math.max(4, H >> 2));
    this.comp.uniforms.uAspect.value = w / h;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.fs, this.cam); }
  render(scene, camera) {
    const r = this.r;
    r.setRenderTarget(this.scene); r.render(scene, camera);
    this.bright.uniforms.tSrc.value = this.scene.texture; this.pass(this.bright, this.a);
    const px = 1 / this.a.width, py = 1 / this.a.height;
    for (let i = 0; i < 2; i++) {
      this.blur.uniforms.tSrc.value = this.a.texture; this.blur.uniforms.uDir.value.set(px * (1 + i), 0); this.pass(this.blur, this.b);
      this.blur.uniforms.tSrc.value = this.b.texture; this.blur.uniforms.uDir.value.set(0, py * (1 + i)); this.pass(this.blur, this.a);
    }
    this.comp.uniforms.tScene.value = this.scene.texture; this.comp.uniforms.tBloom.value = this.a.texture;
    this.pass(this.comp, null);
  }
}
