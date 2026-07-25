// ============================================================================
//  js/controls.js
//  OrbitLite — a compact spherical orbit controller (rotate / zoom / pan),
//  with damping, pointer + touch + pinch support. Drives a virtual camera
//  (the black hole lives at the origin / target). No external dependencies.
// ============================================================================
import * as THREE from '../vendor/three.module.js';

export class OrbitLite {
  constructor(dom, target) {
    this.dom = dom;
    this.target = (target || new THREE.Vector3()).clone();
    this.spherical = new THREE.Spherical(24, 1.15, 0.6);
    this.sphericalDelta = new THREE.Spherical(0, 0, 0);
    this.scale = 1;
    this.panOffset = new THREE.Vector3();
    this.position = new THREE.Vector3();

    this.damping = 0.12;
    this.rotateSpeed = 1.0;
    this.zoomSpeed = 1.0;
    this.panSpeed = 1.0;

    this.minR = 2.0;
    this.maxR = 260;
    this.minPhi = 0.06;
    this.maxPhi = Math.PI - 0.06;

    this.enabled = true;
    this._pointers = new Map();
    this._state = 'none';
    this._pinchDist = 0;
    this._onInteract = null; // callback for "user took control"

    this._bind();
    this.update();
  }

  setInteractCallback(fn) { this._onInteract = fn; }
  _interact() { if (this._onInteract) this._onInteract(); }

  _bind() {
    const d = this.dom;
    d.style.touchAction = 'none';
    d.addEventListener('pointerdown', (e) => this._down(e));
    d.addEventListener('pointermove', (e) => this._move(e));
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('pointercancel', (e) => this._up(e));
    d.addEventListener('wheel', (e) => this._wheel(e), { passive: false });
    d.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _down(e) {
    if (!this.enabled) return;
    this.dom.setPointerCapture && this.dom.setPointerCapture(e.pointerId);
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this._interact();
    if (this._pointers.size === 1) {
      this._state = (e.button === 2 || e.button === 1) ? 'pan' : 'rotate';
    } else if (this._pointers.size === 2) {
      this._state = 'pinch';
      const p = [...this._pointers.values()];
      this._pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
  }

  _move(e) {
    if (!this.enabled || !this._pointers.has(e.pointerId)) return;
    const prev = this._pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX; prev.y = e.clientY;

    if (this._state === 'rotate' && this._pointers.size === 1) {
      const h = this.dom.clientHeight || 1;
      this.sphericalDelta.theta -= (2 * Math.PI * dx / h) * this.rotateSpeed * 0.5;
      this.sphericalDelta.phi -= (2 * Math.PI * dy / h) * this.rotateSpeed * 0.5;
    } else if (this._state === 'pan' && this._pointers.size === 1) {
      this._pan(dx, dy);
    } else if (this._state === 'pinch' && this._pointers.size === 2) {
      const p = [...this._pointers.values()];
      const dist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (this._pinchDist > 0) {
        this.scale *= this._pinchDist / Math.max(1, dist);
      }
      this._pinchDist = dist;
    }
  }

  _up(e) {
    if (!this._pointers.has(e.pointerId)) return;
    this._pointers.delete(e.pointerId);
    if (this._pointers.size === 0) this._state = 'none';
    else if (this._pointers.size === 1) this._state = 'rotate';
  }

  _wheel(e) {
    if (!this.enabled) return;
    e.preventDefault();
    this._interact();
    const s = Math.pow(0.95, e.deltaY * 0.01 * this.zoomSpeed);
    this.scale *= s;
  }

  _pan(dx, dy) {
    const offset = this.position.clone().sub(this.target);
    const dist = offset.length();
    const fov = 48;
    const targetDist = (2 * dist * Math.tan(THREE.MathUtils.degToRad(fov) / 2)) / (this.dom.clientHeight || 1);
    const forward = offset.clone().normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    this.panOffset.add(right.multiplyScalar(-dx * targetDist * this.panSpeed));
    this.panOffset.add(up.multiplyScalar(dy * targetDist * this.panSpeed));
  }

  setSpherical(radius, phi, theta) {
    this.spherical.set(radius, phi, theta);
  }
  getSpherical() {
    return { radius: this.spherical.radius, phi: this.spherical.phi, theta: this.spherical.theta };
  }

  update() {
    const s = this.spherical;
    s.theta += this.sphericalDelta.theta;
    s.phi += this.sphericalDelta.phi;
    s.phi = Math.max(this.minPhi, Math.min(this.maxPhi, s.phi));
    s.radius *= this.scale;
    s.radius = Math.max(this.minR, Math.min(this.maxR, s.radius));

    this.target.add(this.panOffset);

    const sinPhi = Math.sin(s.phi);
    this.position.set(
      this.target.x + s.radius * sinPhi * Math.sin(s.theta),
      this.target.y + s.radius * Math.cos(s.phi),
      this.target.z + s.radius * sinPhi * Math.cos(s.theta)
    );

    this.sphericalDelta.theta *= (1 - this.damping);
    this.sphericalDelta.phi *= (1 - this.damping);
    this.panOffset.set(0, 0, 0);
    this.scale = 1;
  }
}
