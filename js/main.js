// ============================================================================
//  GARGANTUA — Schwarzschild Black Hole Raytracer  (main orchestrator)
//  js/main.js
// ============================================================================
import * as THREE from '../vendor/three.module.js';
import { createRaytracer } from './raytracer.js';
import { PostFX } from './postfx.js';
import { OrbitLite } from './controls.js';
import { Ambient } from './audio.js';

// ---------------------------------------------------------------------------
// Tunable parameter catalogue (the 21 adjustable parameters)
// ---------------------------------------------------------------------------
const PARAMS = [
  { k: 'diskInner',          u: 'uDiskInner',          label: 'Disk Inner',     min: 2,   max: 6,    step: 0.1,  def: 3.0,   group: 'Disk' },
  { k: 'diskOuter',          u: 'uDiskOuter',          label: 'Disk Outer',     min: 6,   max: 20,   step: 0.1,  def: 12.0,  group: 'Disk' },
  { k: 'diskThickness',      u: 'uDiskThickness',      label: 'Disk Thickness', min: 0,   max: 2,    step: 0.05, def: 0.6,   group: 'Disk' },
  { k: 'diskBrightness',     u: 'uDiskBrightness',     label: 'Disk Brightness',min: 0.2, max: 4,    step: 0.05, def: 1.4,   group: 'Disk' },
  { k: 'tempInner',          u: 'uTempInner',          label: 'Inner Temp',     min: 0.5, max: 2,    step: 0.05, def: 1.3,   group: 'Disk' },
  { k: 'tempOuter',          u: 'uTempOuter',          label: 'Outer Temp',     min: 0.2, max: 1.5,  step: 0.05, def: 0.5,   group: 'Disk' },
  { k: 'diskRotSpeed',       u: 'uDiskRotSpeed',       label: 'Disk Spin',      min: 0,   max: 2,    step: 0.05, def: 0.6,   group: 'Disk' },
  { k: 'dopplerStrength',    u: 'uDoppler',            label: 'Doppler',        min: 0,   max: 1,    step: 0.02, def: 1.0,   group: 'Relativity' },
  { k: 'redshiftStrength',   u: 'uRedshift',           label: 'Grav. Redshift', min: 0,   max: 1,    step: 0.02, def: 1.0,   group: 'Relativity' },
  { k: 'lensingStrength',    u: 'uLensing',            label: 'Lensing',        min: 0.3, max: 2,    step: 0.05, def: 1.0,   group: 'Relativity' },
  { k: 'starBrightness',     u: 'uStarBrightness',     label: 'Stars',          min: 0,   max: 3,    step: 0.05, def: 1.0,   group: 'Sky' },
  { k: 'galaxyIntensity',    u: 'uGalaxyIntensity',    label: 'Galaxy',         min: 0,   max: 3,    step: 0.05, def: 1.0,   group: 'Sky' },
  { k: 'exposure',           u: 'uExposure',           label: 'Exposure',       min: 0.2, max: 3,    step: 0.05, def: 1.1,   group: 'Post' },
  { k: 'bloomStrength',      u: 'uBloomStrength',      label: 'Bloom',          min: 0,   max: 3,    step: 0.05, def: 0.9,   group: 'Post' },
  { k: 'bloomRadius',        u: 'uBloomRadius',        label: 'Bloom Radius',   min: 0.5, max: 3,    step: 0.05, def: 1.4,   group: 'Post' },
  { k: 'bloomThreshold',     u: 'uBloomThreshold',     label: 'Bloom Thresh',   min: 0,   max: 2,    step: 0.05, def: 0.7,   group: 'Post' },
  { k: 'chromaticAberration',u: 'uChromatic',          label: 'Chromatic',      min: 0,   max: 3,    step: 0.05, def: 1.0,   group: 'Post' },
  { k: 'vignetteStrength',   u: 'uVignette',           label: 'Vignette',       min: 0,   max: 1.5,  step: 0.05, def: 0.6,   group: 'Post' },
  { k: 'grainAmount',        u: 'uGrain',              label: 'Film Grain',     min: 0,   max: 0.3,  step: 0.005,def: 0.06,  group: 'Post' },
  { k: 'steps',              u: 'uSteps',              label: 'Steps',          min: 40,  max: 400,  step: 1,    def: 220,   group: 'Render' },
  { k: 'stepSize',           u: 'uStepSize',           label: 'Step Size',      min: 0.3, max: 2,    step: 0.05, def: 0.9,   group: 'Render' },
];
const PARAM_MAP = Object.fromEntries(PARAMS.map((p) => [p.k, p]));

const QUALITY = {
  Standard:  { scale: 0.85, steps: 140, stepSize: 1.0, dpr: 1.5 },
  High:      { scale: 1.0,  steps: 220, stepSize: 0.9, dpr: 2.0 },
  Cinematic: { scale: 1.0,  steps: 340, stepSize: 0.8, dpr: 2.0 },
};
const QUALITY_ORDER = ['Standard', 'High', 'Cinematic'];

const PRESETS = [
  { name: 'Edge-on',     radius: 26, phi: 1.45, theta: 0.6 },
  { name: 'Oblique',     radius: 22, phi: 1.05, theta: 1.2 },
  { name: 'Top-down',    radius: 30, phi: 0.18, theta: 0.5 },
  { name: 'Close-up',    radius: 9,  phi: 1.20, theta: 0.9 },
  { name: 'Starship',    fps: true, theta: 0.6, orbitSpeed: 0.13 },
];

const DEBUG_NAMES = [
  'Final', 'Shadow', 'Photon Ring', 'Disk', 'Sky', 'Lensing Bend',
  'Doppler', 'Grav. Redshift', 'Crossings', 'Velocity Field',
];

const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

const STORAGE_KEY = 'gargantua_state_v1';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const P = {};
PARAMS.forEach((p) => (P[p.k] = p.def));
let quality = 'High';
let cinematic = false;
let paused = false;
let guiVisible = true;
let hudVisible = true;
let timeScale = 1.0;
let fpsMode = false;   // first-person "starship" cockpit camera
let pendingFPS = false; // true while gliding into the cockpit (tween in progress)

// First-person cockpit ("Starship") state. The ship has a real world-space
// position `pos` that the orbital motion rotates around the hole, while the
// user free-looks via yaw/pitch offsets on top of an auto-facing direction
// (which keeps the hole roughly centred). WASD/QE let the pilot fly forward,
// back, strafe and up/down along the current view direction.
const FPS = {
  pos: new THREE.Vector3(6.005, 0.24, 0),  // world position (set on entry)
  yaw: 0,            // user head turn (left/right)
  pitch: 0,          // user head turn (up/down)
  orbitSpeed: 0.13,  // rad/sec the ship sweeps around the hole
  lookSpeed: 0.0026,
  entryPos: new THREE.Vector3(6.005, 0.24, 0),
};
const FPS_LIMITS = { minR: 2, maxR: 200, pitch: 1.4 };
const FPS_SPEED = 5.0;   // flight speed in Schwarzschild radii per second
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const _keys = Object.create(null);  // held movement-key state


// uniform store
const U = {
  uResolution: { value: new THREE.Vector2(1, 1) },
  uTime: { value: 0 },
  uCamPos: { value: new THREE.Vector3() },
  uCamRight: { value: new THREE.Vector3() },
  uCamUp: { value: new THREE.Vector3() },
  uCamForward: { value: new THREE.Vector3() },
  uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(48) / 2) },
  uAspect: { value: 1 },
  uDebug: { value: 0 },
  uRingStrength: { value: 1.2 },
  uDiskInner: { value: P.diskInner },
  uDiskOuter: { value: P.diskOuter },
  uDiskThickness: { value: P.diskThickness },
  uDiskBrightness: { value: P.diskBrightness },
  uTempInner: { value: P.tempInner },
  uTempOuter: { value: P.tempOuter },
  uDoppler: { value: P.dopplerStrength },
  uRedshift: { value: P.redshiftStrength },
  uDiskRotSpeed: { value: P.diskRotSpeed },
  uStarBrightness: { value: P.starBrightness },
  uGalaxyIntensity: { value: P.galaxyIntensity },
  uSteps: { value: P.steps },
  uStepSize: { value: P.stepSize },
  uLensing: { value: P.lensingStrength },
  uBloomThreshold: { value: P.bloomThreshold },
  uBloomRadius: { value: P.bloomRadius },
  uExposure: { value: P.exposure },
  uBloomStrength: { value: P.bloomStrength },
  uChromatic: { value: P.chromaticAberration },
  uVignette: { value: P.vignetteStrength },
  uGrain: { value: P.grainAmount },
};

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------
let renderer, raytracer, postfx, controls, ambient, rtHDR;
let canvas;
let firstFrame = true;
let running = true;
let lastT = performance.now() / 1000;
let simTime = 0;
let fps = 60, fpsAcc = 0, fpsCount = 0, fpsTimer = 0;

// preset tween
let tween = null;

function applyQuality(name) {
  quality = name;
  const q = QUALITY[name];
  P.steps = q.steps;
  P.stepSize = q.stepSize;
  U.uSteps.value = q.steps;
  U.uStepSize.value = q.stepSize;
  syncParamUI('steps');
  syncParamUI('stepSize');
  updateQualityButton();
  resize();
}

function updateQualityButton() {
  const b = document.getElementById('btn_quality');
  if (b) b.textContent = 'Quality: ' + quality;
}

function qualityScale() {
  const q = QUALITY[quality];
  return q.scale * (isMobile ? 0.7 : 1.0);
}

function computeSize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, QUALITY[quality].dpr);
  const s = qualityScale();
  const rw = Math.max(2, Math.floor(w * dpr * s));
  const rh = Math.max(2, Math.floor(h * dpr * s));
  return { rw, rh, dpr };
}

function resize() {
  const { rw, rh } = computeSize();
  renderer.setSize(rw, rh, false);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  rtHDR.setSize(rw, rh);
  postfx.setSize(rw, rh);
  U.uResolution.value.set(rw, rh);
  U.uAspect.value = rw / rh;
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tmp = new THREE.Vector3();

function updateCameraUniforms() {
  if (fpsMode) {
    // Position + look basis are computed each frame in the loop (FPS branch),
    // then stored in FPS.pos / _forward / _right / _up for reuse here.
    controls.position.copy(FPS.pos);
    U.uCamPos.value.copy(FPS.pos);
    U.uCamForward.value.copy(_forward);
    U.uCamRight.value.copy(_right);
    U.uCamUp.value.copy(_up);
    return;
  }

  _forward.subVectors(controls.target, controls.position).normalize();
  _right.crossVectors(_forward, _worldUp);
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  _right.normalize();
  _up.crossVectors(_right, _forward).normalize();

  U.uCamPos.value.copy(controls.position);
  U.uCamForward.value.copy(_forward);
  U.uCamRight.value.copy(_right);
  U.uCamUp.value.copy(_up);
}

function renderFrame() {
  controls.update();
  updateCameraUniforms();
  U.uTime.value = simTime;

  renderer.setRenderTarget(rtHDR);
  renderer.clear();
  renderer.render(raytracer.scene, raytracer.camera);

  postfx.render(rtHDR);
  renderer.setRenderTarget(null);
}

function setCinematicCam(t) {
  controls.setSpherical(
    24 + 5 * Math.sin(t * 0.05),
    1.15 + 0.45 * Math.sin(t * 0.08),
    0.6 + t * 0.045
  );
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function loop() {
  if (!running) return;
  requestAnimationFrame(loop);

  const now = performance.now() / 1000;
  let dt = now - lastT;
  lastT = now;
  if (dt > 0.1) dt = 0.1;

  if (!paused) simTime += dt * timeScale;

  if (cinematic) {
    setCinematicCam(simTime);
  } else if (fpsMode && !paused) {
    // Orbital sweep around the hole, then manual flight along the view dir.
    FPS.pos.applyAxisAngle(_worldUp, FPS.orbitSpeed * dt * timeScale);
    computeFPSBasis();
    applyFPSNav(dt);
  } else if (tween) {
    const s = controls.spherical;
    s.radius += (tween.radius - s.radius) * 0.06;
    s.phi += (tween.phi - s.phi) * 0.06;
    s.theta += (tween.theta - s.theta) * 0.06;
    if (Math.abs(tween.radius - s.radius) < 0.05 &&
        Math.abs(tween.phi - s.phi) < 0.01 &&
        Math.abs(tween.theta - s.theta) < 0.01) {
      tween = null;
      if (pendingFPS) {
        // Arrived: hand control to the cockpit camera.
        FPS.pos.copy(FPS.entryPos);
        FPS.yaw = 0; FPS.pitch = 0;
        setFPSActive();
      }
    }
  }

  try {
    renderFrame();
  } catch (err) {
    running = false;
    showError('Render error: ' + (err && err.message ? err.message : err));
    return;
  }

  // fps
  fpsAcc += dt; fpsCount++; fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    fps = fpsCount / fpsAcc;
    fpsAcc = 0; fpsCount = 0; fpsTimer = 0;
    updateHUD();
  }

  if (firstFrame) {
    firstFrame = false;
    hideLoading();
    maybeAutoShot();
  }
}

// ---------------------------------------------------------------------------
// Parameter helpers
// ---------------------------------------------------------------------------
function setParam(k, v, fromUI) {
  const def = PARAM_MAP[k];
  if (!def) return;
  v = Math.min(def.max, Math.max(def.min, v));
  P[k] = v;
  U[def.u].value = v;
  if (!fromUI) syncParamUI(k);
  scheduleSave();
}

function syncParamUI(k) {
  const el = document.getElementById('rng_' + k);
  const val = document.getElementById('val_' + k);
  if (el) el.value = P[k];
  if (val) val.textContent = fmt(P[k]);
}

function refreshUI() {
  PARAMS.forEach((p) => syncParamUI(p.k));
  updateQualityButton();
}

function fmt(v) {
  return Math.abs(v) >= 100 ? v.toFixed(0) : (Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(3));
}

// ---------------------------------------------------------------------------
// UI construction
// ---------------------------------------------------------------------------
function buildUI() {
  // HUD
  const hud = document.getElementById('hud');
  hud.innerHTML = `
    <div class="hud-title">GARGANTUA</div>
    <div class="hud-sub">Schwarzschild Black Hole Raytracer</div>
    <div id="hud-stats"></div>`;

  // Panel
  const panel = document.getElementById('panel');
  const groups = {};
  PARAMS.forEach((p) => (groups[p.group] = groups[p.group] || []).push(p));
  let html = '<div class="panel-head">PARAMETERS <span class="hint">[G] hide</span></div>';
  Object.keys(groups).forEach((g) => {
    html += `<div class="grp">${g}</div>`;
    groups[g].forEach((p) => {
      html += `
        <div class="row">
          <label>${p.label}</label>
          <input type="range" id="rng_${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${P[p.k]}">
          <span class="val" id="val_${p.k}">${fmt(P[p.k])}</span>
        </div>`;
    });
  });
  panel.innerHTML = html;

  PARAMS.forEach((p) => {
    const el = document.getElementById('rng_' + p.k);
    el.addEventListener('input', () => {
      setParam(p.k, parseFloat(el.value), true);
      document.getElementById('val_' + p.k).textContent = fmt(P[p.k]);
    });
  });

  // Toolbar
  const tb = document.getElementById('toolbar');
  const btns = [
    ['Preset 1', () => gotoPreset(0)],
    ['Preset 2', () => gotoPreset(1)],
    ['Preset 3', () => gotoPreset(2)],
    ['Preset 4', () => gotoPreset(3)],
    ['Starship', () => gotoPreset(4)],
    ['Quality: ' + quality, cycleQuality],
    ['Cinematic', toggleCinematic],
    ['Music', toggleMusic],
    ['Shot', () => capture('gargantua')],
    ['Help', toggleHelp],
    ['Reset', resetAll],
  ];
  tb.innerHTML = '';
  btns.forEach(([label, fn]) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (label.startsWith('Quality:')) b.id = 'btn_quality';
    b.addEventListener('click', fn);
    tb.appendChild(b);
  });

  // Help overlay
  const help = document.getElementById('help');
      help.innerHTML = `
    <div class="help-card">
      <h2>GARGANTUA — Controls</h2>
      <ul>
        <li><b>Drag</b> orbit · <b>Wheel / pinch</b> zoom · <b>Right-drag</b> pan</li>
        <li><b>0-9</b> debug views · <b>F1-F5</b> view presets (5 = Starship cockpit)</li>
        <li><b>Starship FPS</b>: ship rides mid-disk above the plane (dist-to-horizon = dist-to-disk-edge); <b>drag</b> to look, <b>wheel</b> to change orbit radius, <b>W/A/S/D</b> fly forward/back/strafe, <b>Q/E</b> down/up</li>
        <li><b>C</b> cinematic cam · <b>Space / P</b> pause · <b>[ ]</b> quality down/up</li>
        <li><b>H</b> HUD · <b>G</b> panel · <b>M</b> music · <b>S</b> screenshot · <b>R</b> reset · <b>?</b> this</li>
      </ul>
      <div class="help-close">press ? or click to close</div>
    </div>`;
  help.addEventListener('click', toggleHelp);
}

function updateHUD() {
  const stats = document.getElementById('hud-stats');
  if (!stats) return;
  const cam = controls.getSpherical();
  const dist = fpsMode ? FPS.pos.length().toFixed(1) + ' (FPS)' : cam.radius.toFixed(1);
  let mode;
  if (fpsMode) mode = '<b>STARSHIP</b>';
  else if (cinematic) mode = '<b>CINEMATIC</b>';
  else mode = paused ? '<b>PAUSED</b>' : 'interactive';
  stats.innerHTML = `
    <div>FPS <b>${fps.toFixed(0)}</b></div>
    <div>Quality <b>${quality}</b></div>
    <div>View <b>${DEBUG_NAMES[U.uDebug.value]}</b></div>
    <div>Res <b>${U.uResolution.value.x | 0}×${U.uResolution.value.y | 0}</b></div>
    <div>Cam dist <b>${dist}</b> rs</div>
    <div>${mode}</div>`;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
function posFromSpherical(radius, phi, theta) {
  const sp = Math.sin(phi);
  return new THREE.Vector3(
    radius * sp * Math.sin(theta),
    radius * Math.cos(phi),
    radius * sp * Math.cos(theta)
  );
}
function syncSphericalFromPos(pos) {
  const r = pos.length();
  const phi = Math.acos(THREE.MathUtils.clamp(pos.y / r, -1, 1));
  const theta = Math.atan2(pos.x, pos.z);
  controls.setSpherical(r, phi, theta);
}

// Compute the cockpit look basis (forward/right/up) from the ship position and
// the current yaw/pitch head offsets. Auto-facing keeps the hole centred.
function computeFPSBasis() {
  _tmp.subVectors(controls.target, FPS.pos).normalize();
  const baseYaw = Math.atan2(_tmp.x, _tmp.z);
  const basePitch = Math.asin(THREE.MathUtils.clamp(_tmp.y, -1, 1));
  const yaw = baseYaw + FPS.yaw;
  const pitch = THREE.MathUtils.clamp(basePitch + FPS.pitch, -FPS_LIMITS.pitch, FPS_LIMITS.pitch);
  const cy = Math.cos(pitch), sy = Math.sin(pitch);
  _forward.set(cy * Math.sin(yaw), sy, cy * Math.cos(yaw));
  _right.crossVectors(_forward, _worldUp);
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  _right.normalize();
  _up.crossVectors(_right, _forward).normalize();
}

function applyFPSNav(dt) {
  const step = FPS_SPEED * dt * timeScale;
  if (_keys['KeyW'] || _keys['ArrowUp'])    FPS.pos.addScaledVector(_forward, step);
  if (_keys['KeyS'] || _keys['ArrowDown'])  FPS.pos.addScaledVector(_forward, -step);
  if (_keys['KeyD'] || _keys['ArrowRight']) FPS.pos.addScaledVector(_right, step);
  if (_keys['KeyA'] || _keys['ArrowLeft'])  FPS.pos.addScaledVector(_right, -step);
  if (_keys['KeyE']) FPS.pos.addScaledVector(_worldUp, step);
  if (_keys['KeyQ']) FPS.pos.addScaledVector(_worldUp, -step);
  const r = FPS.pos.length();
  if (r < 1.05) FPS.pos.setLength(1.05);       // never cross the horizon
  else if (r > 400) FPS.pos.setLength(400);
}

function setFPSActive() {
  fpsMode = true;
  controls.enabled = false;
  document.body.classList.add('fps');
  pendingFPS = false;
  tween = null;
  updateHUD();
}

// Smoothly glide the camera from wherever it is into the cockpit, then hand
// control to the Starship FPS camera (matches the other presets' tween).
function prepareFPS(i) {
  const p = PRESETS[i];
  const rMid = P.diskOuter * 0.5;
  const floatH = Math.max(P.diskOuter * 0.02, 0.15);
  const radius = Math.hypot(rMid, floatH);
  const phi = Math.atan2(rMid, floatH);
  FPS.entryPos = posFromSpherical(radius, phi, p.theta);
  if (p.orbitSpeed) FPS.orbitSpeed = p.orbitSpeed;
  exitFPS();                                   // sync spherical to current view
  cinematic = false;
  pendingFPS = true;
  tween = { radius, phi, theta: p.theta };
  updateHUD();
}

function exitFPS() {
  if (fpsMode) syncSphericalFromPos(FPS.pos);
  fpsMode = false;
  controls.enabled = true;
  document.body.classList.remove('fps');
  pendingFPS = false;
}

// public alias used by the API / URL layer
function enterFPS(i) { prepareFPS(i); }

function gotoPreset(i) {
  if (i < 0 || i >= PRESETS.length) return;
  const p = PRESETS[i];
  if (p.fps) {
    prepareFPS(i);
  } else {
    exitFPS();
    cinematic = false;
    pendingFPS = false;
    tween = { radius: p.radius, phi: p.phi, theta: p.theta };
  }
  scheduleSave();
}

// ---------------------------------------------------------------------------
// First-person cockpit free-look (active only while fpsMode is on)
// ---------------------------------------------------------------------------
function bindFPS() {
  let dragging = false, lx = 0, ly = 0;
  const down = (e) => {
    if (!fpsMode) return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} }
  };
  const move = (e) => {
    if (!fpsMode || !dragging) return;
    const dx = e.clientX - lx;
    const dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    FPS.yaw -= dx * FPS.lookSpeed;
    FPS.pitch = THREE.MathUtils.clamp(
      FPS.pitch - dy * FPS.lookSpeed, -FPS_LIMITS.pitch, FPS_LIMITS.pitch);
  };
  const up = () => { dragging = false; };
  const wheel = (e) => {
    if (!fpsMode) return;
    e.preventDefault();
    // Wheel scales the ship's distance from the hole (along its xz radius),
    // keeping the float height so it stays above the disk plane.
    const radial = Math.hypot(FPS.pos.x, FPS.pos.z);
    if (radial < 1e-4) return;
    const k = THREE.MathUtils.clamp(
      radial * Math.pow(0.95, e.deltaY * 0.01), FPS_LIMITS.minR, FPS_LIMITS.maxR) / radial;
    FPS.pos.x *= k; FPS.pos.z *= k;
    updateHUD();
  };
  const kd = (e) => {
    if (!fpsMode || !e.code) return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (MOVE_KEYS.indexOf(e.code) >= 0) {
      _keys[e.code] = true;
      if (e.code.indexOf('Arrow') === 0) e.preventDefault();
    }
  };
  const ku = (e) => { if (e.code) _keys[e.code] = false; };
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
}

function cycleQuality() {
  const idx = QUALITY_ORDER.indexOf(quality);
  applyQuality(QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length]);
  const b = document.getElementById('btn_quality');
    if (b) b.textContent = 'Quality: ' + quality;
  updateHUD();
  scheduleSave();
}

function toggleCinematic() {
  cinematic = !cinematic;
  updateHUD();
  scheduleSave();
}

function toggleMusic() {
  const on = ambient.toggle();
  scheduleSave();
  return on;
}

function toggleHelp() {
  const h = document.getElementById('help');
  h.classList.toggle('show');
}

function toggleHUD() {
  hudVisible = !hudVisible;
  document.getElementById('hud').style.display = hudVisible ? '' : 'none';
}

function togglePanel() {
  guiVisible = !guiVisible;
  document.getElementById('panel').style.display = guiVisible ? '' : 'none';
}

function resetAll() {
  PARAMS.forEach((p) => setParam(p.k, p.def));
  quality = 'High';
  applyQuality('High');
  exitFPS();
  controls.setSpherical(PRESETS[0].radius, PRESETS[0].phi, PRESETS[0].theta);
  controls.target.set(0, 0, 0);
  cinematic = false;
  pendingFPS = false;
  U.uDebug.value = 0;
  simTime = 0;
  updateHUD();
  scheduleSave();
}

// ---------------------------------------------------------------------------
// Screenshot / automation API
// ---------------------------------------------------------------------------
function capture(name) {
  renderFrame(); // ensure a fresh frame in the buffer
  let url;
  try {
    url = renderer.domElement.toDataURL('image/png');
  } catch (e) {
    showError('Screenshot failed: ' + e.message);
    return null;
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = (name || 'gargantua') + '_' + Date.now() + '.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.GARGANTUA.lastShot = url;
  return url;
}

function maybeAutoShot() {
  const params = new URLSearchParams(location.search);
  if (params.get('shot') === '1') {
    setTimeout(() => capture('gargantua_auto'), 200);
  }
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------
let saveTimer = null;
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 400);
}
function saveState() {
  try {
    const cam = controls.getSpherical();
    const state = {
      P, quality, debug: U.uDebug.value, cinematic, fps: fpsMode,
      cam: { radius: cam.radius, phi: cam.phi, theta: cam.theta },
      fpsState: { pos: [FPS.pos.x, FPS.pos.y, FPS.pos.z], yaw: FPS.yaw, pitch: FPS.pitch },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* ignore */ }
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s.P) {
      PARAMS.forEach((p) => {
        if (typeof s.P[p.k] === 'number') {
          P[p.k] = s.P[p.k];
          U[p.u].value = s.P[p.k];
        }
      });
    }
    if (s.quality && QUALITY[s.quality]) quality = s.quality;
    if (typeof s.debug === 'number') U.uDebug.value = s.debug;
    if (s.cam) controls.setSpherical(s.cam.radius, s.cam.phi, s.cam.theta);
    cinematic = !!s.cinematic;
    if (s.fps) {
      if (s.fpsState) {
        if (Array.isArray(s.fpsState.pos)) {
          FPS.pos.set(s.fpsState.pos[0], s.fpsState.pos[1], s.fpsState.pos[2]);
        } else if (typeof s.fpsState.rMid === 'number') {
          const rMid = s.fpsState.rMid;
          const floatH = s.fpsState.floatH || 0.15;
          FPS.pos.copy(posFromSpherical(Math.hypot(rMid, floatH), Math.atan2(rMid, floatH), s.fpsState.theta || 0.6));
        }
        FPS.yaw = s.fpsState.yaw || 0;
        FPS.pitch = s.fpsState.pitch || 0;
      }
      setFPSActive();
    }
  } catch (e) { /* ignore */ }
}

// ---------------------------------------------------------------------------
// URL params (override persistence)
// ---------------------------------------------------------------------------
function applyURL() {
  const params = new URLSearchParams(location.search);
  const q = params.get('quality');
  if (q && QUALITY[q]) quality = q;
  const d = parseInt(params.get('debug'), 10);
  if (!isNaN(d) && d >= 0 && d <= 9) U.uDebug.value = d;
  const pr = parseInt(params.get('preset'), 10);
  if (!isNaN(pr) && pr >= 1 && pr <= PRESETS.length) {
    const p = PRESETS[pr - 1];
    if (p.fps) prepareFPS(pr - 1);
    else {
      exitFPS();
      controls.setSpherical(p.radius, p.phi, p.theta);
    }
  }
  if (params.get('fps') === '1') prepareFPS(PRESETS.length - 1);
  const cam = params.get('cam');
  if (cam) {
    const parts = cam.split(',').map(parseFloat);
    if (parts.length === 3 && parts.every((n) => !isNaN(n))) {
      controls.setSpherical(parts[0], parts[1], parts[2]);
    }
  }
}

// ---------------------------------------------------------------------------
// Hotkeys
// ---------------------------------------------------------------------------
function onKey(e) {
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key;
  // In Starship mode WASD/QE drive flight; don't let them fire hotkeys.
  if (fpsMode && /^[wasdqeWASDQE]$/.test(k)) return;
  if (k >= '0' && k <= '9') {
    U.uDebug.value = parseInt(k, 10);
    updateHUD();
    scheduleSave();
  } else if (k === 'c' || k === 'C') {
    if (fpsMode) exitFPS();
    toggleCinematic();
  } else if (k === 'h' || k === 'H') {
    toggleHUD();
  } else if (k === 'g' || k === 'G') {
    togglePanel();
  } else if (k === 'm' || k === 'M') {
    toggleMusic();
  } else if (k === 's' || k === 'S') {
    capture('gargantua');
  } else if (k === 'r' || k === 'R') {
    resetAll();
  } else if (k === 'p' || k === 'P' || k === ' ') {
    paused = !paused;
    e.preventDefault();
    updateHUD();
  } else if (k === '?') {
    toggleHelp();
  } else if (k === '[') {
    const idx = QUALITY_ORDER.indexOf(quality);
    applyQuality(QUALITY_ORDER[Math.max(0, idx - 1)]);
    updateHUD();
  } else if (k === ']') {
    const idx = QUALITY_ORDER.indexOf(quality);
    applyQuality(QUALITY_ORDER[Math.min(QUALITY_ORDER.length - 1, idx + 1)]);
    updateHUD();
  } else if (k === 'F1' || k === 'F2' || k === 'F3' || k === 'F4' || k === 'F5') {
    gotoPreset({ F1: 0, F2: 1, F3: 2, F4: 3, F5: 4 }[k]);
  }
}

// ---------------------------------------------------------------------------
// Error handling / overlays
// ---------------------------------------------------------------------------
function showError(msg) {
  const el = document.getElementById('error');
  if (el) {
    el.querySelector('.msg').textContent = msg;
    el.classList.add('show');
  }
  console.error('[GARGANTUA]', msg);
}
function hideLoading() {
  const el = document.getElementById('loading');
  if (el) el.classList.add('hide');
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
function init() {
  const app = document.getElementById('app');
  canvas = document.createElement('canvas');
  app.appendChild(canvas);

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
      failIfMajorPerformanceCaveat: false,
    });
  } catch (e) {
    document.getElementById('loading').classList.add('hide');
    showError('WebGL2 is required but unavailable on this device/browser.');
    return;
  }

  renderer.setClearColor(0x000000, 1);
  renderer.autoClear = true;

  ambient = new Ambient();
  controls = new OrbitLite(canvas, new THREE.Vector3(0, 0, 0));
  controls.setInteractCallback(() => { cinematic = false; tween = null; });
  // initial camera
  controls.setSpherical(PRESETS[1].radius, PRESETS[1].phi, PRESETS[1].theta);
  bindFPS();

  const rtOpts = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  };
  rtHDR = new THREE.WebGLRenderTarget(2, 2, rtOpts);

  raytracer = createRaytracer(U);
  postfx = new PostFX(renderer, U);

  buildUI();
  applyQuality(quality);   // sets steps/stepSize + resize
  loadState();
  refreshUI();
  applyURL();
  resize();
  updateHUD();

  window.addEventListener('resize', resize);
  window.addEventListener('keydown', onKey);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false;
    showError('WebGL context lost — attempting recovery…');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    location.reload();
  });

  // public automation API
  window.GARGANTUA = {
    version: '1.0.0',
    setDebug: (n) => { U.uDebug.value = Math.max(0, Math.min(9, n | 0)); updateHUD(); },
    getDebug: () => U.uDebug.value,
    setQuality: (name) => { if (QUALITY[name]) { applyQuality(name); updateHUD(); } },
    getQuality: () => quality,
    setParam: (k, v) => setParam(k, v),
    getParam: (k) => P[k],
    getState: () => ({ ...P, quality, debug: U.uDebug.value, cam: controls.getSpherical() }),
    capture: (name) => capture(name),
    gotoPreset: (i) => gotoPreset((i | 0) - 1),
    toggleCinematic: () => toggleCinematic(),
    setFPS: (b) => { if (b) prepareFPS(PRESETS.length - 1); else exitFPS(); },
    isFPS: () => fpsMode,
    getFPS: () => ({ x: FPS.pos.x, y: FPS.pos.y, z: FPS.pos.z, radius: FPS.pos.length(), phi: Math.acos(THREE.MathUtils.clamp(FPS.pos.y / FPS.pos.length(), -1, 1)) }),
    presets: PRESETS.map((p) => p.name),
  };

  loop();
}

init();
