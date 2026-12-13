// The free "4D" camera: pan, orbit, tilt and zoom anywhere; follow a troop; look through a defence.
import * as THREE from '../vendor/three.js';

export class CameraRig {
  constructor(camera, dom) {
    this.cam = camera;
    this.dom = dom;
    this.target = new THREE.Vector3(0, 0, 0);
    this.yaw = Math.PI / 4; this.pitch = 0.85; this.dist = 34;
    this.want = { x: 0, z: 0, yaw: this.yaw, pitch: this.pitch, dist: this.dist };
    this.minDist = 7; this.maxDist = 62; this.minPitch = 0.3; this.maxPitch = 1.42;
    this.orbit = false; // one-finger drag orbits instead of pans
    this.follow = null; // () => {x, y, z, face} or null
    this.pov = null; // () => {pos, dir}
    this.pointers = new Map();
    this.onTap = null; this.onDragStart = null; this.onDragMove = null; this.onDragEnd = null;
    this.dragHook = null; // if returns true on down, the drag is handed to the game (moving buildings)
    this.velocity = { x: 0, z: 0 };
    this.shakeT = 0;
    this.bind();
  }
  bind() {
    const el = this.dom;
    el.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  zoom(f) { this.want.dist = Math.min(this.maxDist, Math.max(this.minDist, this.want.dist * f)); }
  down(e) {
    this.dom.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), button: e.button });
    if (this.pointers.size === 1) {
      this.moved = false;
      this.hooked = this.dragHook ? this.dragHook(e.clientX, e.clientY) : false;
      this.velocity.x = this.velocity.z = 0;
    } else { this.moved = true; this.hooked = false; this.pinch = this.twoInfo(); }
  }
  twoInfo() {
    const [a, b] = [...this.pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2, mx: (a.x + b.x) / 2 };
  }
  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) this.moved = true;
    if (this.pointers.size === 1) {
      if (!this.moved) return;
      if (this.hooked) { this.onDragMove?.(p.x, p.y); return; }
      this.follow = null; this.pov = null;
      if (this.orbit || p.button === 2) {
        this.want.yaw -= dx * 0.008;
        this.want.pitch = Math.min(this.maxPitch, Math.max(this.minPitch, this.want.pitch + dy * 0.006));
      } else this.panBy(dx, dy);
    } else if (this.pointers.size === 2) {
      const n = this.twoInfo(), o = this.pinch;
      if (o.d > 0) this.zoom(o.d / n.d);
      let da = n.ang - o.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      this.want.yaw -= da;
      this.want.pitch = Math.min(this.maxPitch, Math.max(this.minPitch, this.want.pitch + (n.my - o.my) * 0.005));
      this.panBy(n.mx - o.mx, 0);
      this.pinch = n;
      this.follow = null; this.pov = null;
    }
  }
  panBy(dx, dy) {
    const k = this.want.dist * 0.0022 * (900 / Math.max(500, this.dom.clientHeight));
    const s = Math.sin(this.want.yaw), c = Math.cos(this.want.yaw);
    const mx = -dx * k, mz = -dy * k / Math.max(0.5, Math.sin(this.want.pitch));
    this.want.x += mx * c + mz * s;
    this.want.z += -mx * s + mz * c;
    this.velocity.x = (mx * c + mz * s) * 60; this.velocity.z = (-mx * s + mz * c) * 60;
    this.clamp();
  }
  clamp() {
    const r = Math.hypot(this.want.x, this.want.z), R = 24;
    if (r > R) { this.want.x *= R / r; this.want.z *= R / r; }
  }
  up(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 0) {
      if (this.hooked) { this.onDragEnd?.(p.x, p.y, this.moved); this.hooked = false; if (!this.moved) this.onTap?.(p.x, p.y); return; }
      if (!this.moved && performance.now() - p.t < 450) this.onTap?.(p.x, p.y);
    } else if (this.pointers.size === 1) { const q = [...this.pointers.values()][0]; q.sx = q.x; q.sy = q.y; }
  }
  // screen -> ground point (y = 0)
  ground(x, y) {
    const r = this.dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.cam);
    const t = -ray.ray.origin.y / ray.ray.direction.y;
    if (!(t > 0)) return null;
    return ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
  }
  ray(x, y) {
    const r = this.dom.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.cam);
    return ray;
  }
  set(x, z, yaw, pitch, dist, snap) {
    Object.assign(this.want, { x, z, yaw: yaw ?? this.want.yaw, pitch: pitch ?? this.want.pitch, dist: dist ?? this.want.dist });
    if (snap) { this.target.set(x, 0, z); this.yaw = this.want.yaw; this.pitch = this.want.pitch; this.dist = this.want.dist; }
  }
  shake(a) { this.shakeT = Math.max(this.shakeT, a); }
  update(dt) {
    if (this.pointers.size === 0 && !this.follow) {
      // pan momentum
      this.want.x += this.velocity.x * dt; this.want.z += this.velocity.z * dt;
      this.velocity.x *= Math.pow(0.02, dt); this.velocity.z *= Math.pow(0.02, dt);
      this.clamp();
    }
    if (this.follow) {
      const f = this.follow();
      if (f) { this.want.x = f.x; this.want.z = f.z; } else this.follow = null;
    }
    const k = 1 - Math.pow(0.0005, dt);
    this.target.x += (this.want.x - this.target.x) * k;
    this.target.z += (this.want.z - this.target.z) * k;
    let dy = this.want.yaw - this.yaw;
    this.yaw += dy * k;
    this.pitch += (this.want.pitch - this.pitch) * k;
    this.dist += (this.want.dist - this.dist) * k;
    const c = this.cam;
    if (this.pov) {
      const p = this.pov();
      if (p) { c.position.lerp(p.pos, k); const look = p.pos.clone().add(p.dir); c.lookAt(look); this.applyShake(dt); return; }
      this.pov = null;
    }
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    c.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, sp * this.dist + 0.4, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    c.lookAt(this.target.x, this.follow ? 0.8 : 0, this.target.z);
    this.applyShake(dt);
  }
  applyShake(dt) {
    if (this.shakeT > 0) {
      const a = this.shakeT * 0.35;
      this.cam.position.x += (Math.random() - 0.5) * a; this.cam.position.y += (Math.random() - 0.5) * a;
      this.shakeT = Math.max(0, this.shakeT - dt * 1.8);
    }
  }
}
