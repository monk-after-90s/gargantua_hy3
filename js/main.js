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
  { name: 'Falling',     fall: true },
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
let fallMode = false;  // scripted plunge across the event horizon

// First-person cockpit state: the camera orbits the hole (theta advances with
// time) while the user free-looks via yaw/pitch offsets layered on top of an
// auto-facing direction (which keeps the hole roughly centred by default).
// The ship sits at radial distance `rMid` from the hole and at height `floatH`
// just above the equatorial (disk) plane. radius/phi are derived so that the
// ship is the radial midpoint between the hole and the disk's outer edge.
const FPS = {
  rMid: 6,            // radial (xz) distance from the hole — set in enterFPS
  floatH: 0.24,       // height above the equatorial (disk) plane (skimming)
  radius: 6.005,      // derived: hypot(rMid, floatH)
  phi: 1.53,          // derived polar angle from +Y
  theta: 0.6,
  orbitSpeed: 0.13,   // rad/sec around the hole
  yawOffset: 0,       // user head turn (left/right)
  pitchOffset: 0,     // user head turn (up/down)
  lookSpeed: 0.0026,
};
const FPS_LIMITS = { minR: 2, maxR: 200, pitch: 1.4 };

function fpsApplyOrbit() {
  FPS.radius = Math.hypot(FPS.rMid, FPS.floatH);
  FPS.phi = Math.atan2(FPS.rMid, FPS.floatH); // polar angle from +Y axis
}

// Scripted plunge across the event horizon (HORIZON = 1.0 in shader units).
// radius eases from startR down to minR (well inside the horizon) with an
// accelerating infall; the camera always faces the centre, so the black-hole
// shadow swells to fill the screen and then goes black once r < HORIZON.
const FALL = {
  startR: 30,      // starting radial distance (rs)
  minR: 0.12,      // final radial distance — safely inside the horizon
  dur: 11.0,       // seconds per plunge cycle
  theta0: 0.7,
  phiBase: 1.25,   // slightly above the equatorial plane so the disk stays visible
};
let fallT = 0;     // seconds elapsed within the current plunge (loops at dur)

function setFallCam(t) {
  const p = THREE.MathUtils.clamp(t / FALL.dur, 0, 1);
  const ease = Math.pow(1 - p, 3.0);                 // slow start, rapid plunge
  const radius = FALL.startR * ease + FALL.minR;
  const theta = FALL.theta0 + p * 1.2 + 0.2 * Math.sin(p * 6.0);
  const phi = FALL.phiBase + 0.18 * Math.sin(p * 5.0);
  controls.setSpherical(radius, phi, theta);
  controls.target.set(0, 0, 0);
}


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
    // Orbit position around the hole (theta advances in the loop).
    const sp = Math.sin(FPS.phi);
    const cp = Math.cos(FPS.phi);
    controls.position.set(
      FPS.radius * sp * Math.sin(FPS.theta),
      FPS.radius * cp,
      FPS.radius * sp * Math.cos(FPS.theta)
    );
    // Auto-facing direction toward the hole (keeps it roughly centred).
    _tmp.subVectors(controls.target, controls.position).normalize();
    const baseYaw = Math.atan2(_tmp.x, _tmp.z);
    const basePitch = Math.asin(THREE.MathUtils.clamp(_tmp.y, -1, 1));
    const yaw = baseYaw + FPS.yawOffset;
    const pitch = THREE.MathUtils.clamp(basePitch + FPS.pitchOffset, -FPS_LIMITS.pitch, FPS_LIMITS.pitch);
    const cy = Math.cos(pitch);
    const sy = Math.sin(pitch);
    _forward.set(cy * Math.sin(yaw), sy, cy * Math.cos(yaw));
    _right.crossVectors(_forward, _worldUp);
    if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
    _right.normalize();
    _up.crossVectors(_right, _forward).normalize();

    U.uCamPos.value.copy(controls.position);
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

  if (fallMode) {
    if (!paused) {
      fallT += dt * timeScale;
      if (fallT > FALL.dur) fallT -= FALL.dur;   // loop the plunge
    }
    setFallCam(fallT);
  } else if (cinematic) {
    setCinematicCam(simTime);
  } else if (fpsMode && !paused) {
    FPS.theta += FPS.orbitSpeed * dt * timeScale;
  } else if (tween) {
    const s = controls.spherical;
    s.radius += (tween.radius - s.radius) * 0.06;
    s.phi += (tween.phi - s.phi) * 0.06;
    s.theta += (tween.theta - s.theta) * 0.06;
    if (Math.abs(tween.radius - s.radius) < 0.05 &&
        Math.abs(tween.phi - s.phi) < 0.01 &&
        Math.abs(tween.theta - s.theta) < 0.01) {
      tween = null;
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
    ['Falling', () => gotoPreset(5)],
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
        <li><b>0-9</b> debug views · <b>F1-F6</b> view presets (5 = Starship cockpit, 6 = Falling into horizon)</li>
        <li><b>Starship FPS</b>: ship rides mid-disk above the plane (dist-to-horizon = dist-to-disk-edge); <b>drag</b> to look around, <b>wheel</b> to change orbit radius</li>
        <li><b>Falling</b>: scripted plunge toward the hole; the shadow swells to fill the screen and goes black once you cross the event horizon (r &lt; 1), then loops</li>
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
  const dist = fpsMode ? FPS.radius.toFixed(1) + ' (FPS)' : cam.radius.toFixed(1);
  let mode;
  if (fallMode) mode = (cam.radius < 1.0) ? '<b>FALLEN IN</b>' : '<b>FALLING</b>';
  else if (fpsMode) mode = '<b>STARSHIP</b>';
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
function enterFPS(i) {
  fpsMode = true;
  controls.enabled = false;
  document.body.classList.add('fps');
  const p = PRESETS[i];
  // Place the ship at the radial midpoint between the hole and the disk's
  // outer edge (so distance-to-horizon == distance-to-disk-edge), then float
  // it above the equatorial plane so the bright disk never blocks the view.
  FPS.rMid = P.diskOuter * 0.5;
  FPS.floatH = Math.max(P.diskOuter * 0.02, 0.15);
  FPS.theta = p.theta;
  if (p.orbitSpeed) FPS.orbitSpeed = p.orbitSpeed;
  FPS.yawOffset = 0;
  FPS.pitchOffset = 0;
  fpsApplyOrbit();
  cinematic = false;
  tween = null;
  updateHUD();
}

function exitFPS() {
  fpsMode = false;
  controls.enabled = true;
  document.body.classList.remove('fps');
}

function enterFall() {
  fallMode = true;
  fpsMode = false;
  cinematic = false;
  tween = null;
  controls.enabled = false;          // scripted plunge; ignore user orbit
  document.body.classList.remove('fps');
  fallT = 0;
  setFallCam(0);
  updateHUD();
}

function exitFall() {
  fallMode = false;
  controls.enabled = true;
}

function gotoPreset(i) {
  if (i < 0 || i >= PRESETS.length) return;
  const p = PRESETS[i];
  if (p.fps) {
    enterFPS(i);
  } else if (p.fall) {
    enterFall();
  } else {
    exitFPS();
    exitFall();
    cinematic = false;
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
    FPS.yawOffset -= dx * FPS.lookSpeed;
    FPS.pitchOffset = THREE.MathUtils.clamp(
      FPS.pitchOffset - dy * FPS.lookSpeed, -FPS_LIMITS.pitch, FPS_LIMITS.pitch);
  };
  const up = () => { dragging = false; };
  const wheel = (e) => {
    if (!fpsMode) return;
    e.preventDefault();
    // Wheel changes the orbital radius while keeping the float height, so the
    // ship stays above the disk plane.
    FPS.rMid = THREE.MathUtils.clamp(
      FPS.rMid * Math.pow(0.95, e.deltaY * 0.01), FPS_LIMITS.minR, FPS_LIMITS.maxR);
    fpsApplyOrbit();
    updateHUD();
  };
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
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
  exitFall();
  controls.setSpherical(PRESETS[0].radius, PRESETS[0].phi, PRESETS[0].theta);
  controls.target.set(0, 0, 0);
  cinematic = false;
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
      P, quality, debug: U.uDebug.value, cinematic, fps: fpsMode, fall: fallMode,
      cam: { radius: cam.radius, phi: cam.phi, theta: cam.theta },
      fpsState: { rMid: FPS.rMid, floatH: FPS.floatH, theta: FPS.theta, yawOffset: FPS.yawOffset, pitchOffset: FPS.pitchOffset },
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
    if (s.fall) {
      fallMode = true;
      fpsMode = false;
      controls.enabled = false;
      document.body.classList.remove('fps');
      cinematic = false;
      fallT = 0;
      setFallCam(0);
    }
    if (s.fps) {
      fpsMode = true;
      controls.enabled = false;
      document.body.classList.add('fps');
      if (s.fpsState) {
        if (typeof s.fpsState.rMid === 'number') FPS.rMid = s.fpsState.rMid;
        if (typeof s.fpsState.floatH === 'number') FPS.floatH = s.fpsState.floatH;
        FPS.theta = s.fpsState.theta;
        FPS.yawOffset = s.fpsState.yawOffset || 0;
        FPS.pitchOffset = s.fpsState.pitchOffset || 0;
        fpsApplyOrbit();
      }
      cinematic = false;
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
    if (p.fps) enterFPS(pr - 1);
    else if (p.fall) enterFall();
    else {
      exitFPS();
      exitFall();
      controls.setSpherical(p.radius, p.phi, p.theta);
    }
  }
  if (params.get('fps') === '1') enterFPS(PRESETS.length - 1);
  if (params.get('fall') === '1') enterFall();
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
  if (k >= '0' && k <= '9') {
    U.uDebug.value = parseInt(k, 10);
    updateHUD();
    scheduleSave();
  } else if (k === 'c' || k === 'C') {
    if (fpsMode) exitFPS();
    if (fallMode) exitFall();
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
  } else if (k === 'F1' || k === 'F2' || k === 'F3' || k === 'F4' || k === 'F5' || k === 'F6') {
    gotoPreset({ F1: 0, F2: 1, F3: 2, F4: 3, F5: 4, F6: 5 }[k]);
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
    setFPS: (b) => { if (b) enterFPS(PRESETS.length - 1); else exitFPS(); },
    isFPS: () => fpsMode,
    getFPS: () => ({ rMid: FPS.rMid, floatH: FPS.floatH, radius: FPS.radius, phi: FPS.phi, theta: FPS.theta }),
    setFall: (b) => { if (b) enterFall(); else exitFall(); },
    isFall: () => fallMode,
    presets: PRESETS.map((p) => p.name),
  };

  loop();
}

init();
