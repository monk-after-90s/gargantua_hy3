# GARGANTUA — Schwarzschild Black Hole Raytracer

A single-file, no-build, full-screen WebGL2 fragment-shader black hole raytracer. It integrates Schwarzschild null geodesics live in the fragment shader, so the image is not a textured sphere, a flat ring, or a video — it is a physically inspired, real-time numerical integration of photon paths around a non-rotating black hole.

## Quick start

The project uses ES modules, so it must be served over HTTP (not opened with `file://`).

```bash
cd /Users/antasann/Desktop/gargantua_hy3
python3 -m http.server 8123
# open http://localhost:8123
```

No build step is required. Three.js is vendored locally (`vendor/three.module.js`).

## Screenshots

Captured from the headless render validation (see `test/test-report.md` for the full results).

**Default view** — deep black shadow, bright photon ring, Doppler-brightened (blue/white) and dimmed (redder) sides of the warped accretion disk, lensed starfield:

![GARGANTUA default view](test/screenshot-default.png)

**Cinematic preset** — wide orbit with enhanced bloom and dynamic disk turbulence:

![GARGANTUA cinematic view](test/screenshot-cinematic.png)

**Starship preset** — first-person cockpit view: the ship is placed at the radial midpoint of the accretion disk (distance to the horizon equals distance to the disk's outer edge) and skims just above the bright disk plane; drag to look around with the centre reticle:

![GARGANTUA starship FPS view](test/screenshot-starship.png)

**Falling preset** — scripted radial plunge toward the event horizon. The camera always faces the black hole as it falls, so the shadow swells until it fills the screen and the view goes black once the horizon is crossed, then the loop restarts:

![GARGANTUA falling view](test/screenshot-falling.png)

## What is implemented

- **Schwarzschild null-geodesic integration** in the fragment shader (`js/shaders.js` → `raytracerFrag`). No black sphere, no disk texture, no baked video.
- **Event horizon** (black shadow) and **photon ring** (explicit critical-impact-parameter glow + looped rays).
- **Multiple accretion-disk crossings** as rays bend over and behind the hole, producing the classic top/bottom arc images.
- **Procedural starfield and galaxy** background, gravitationally lensed by the bent final ray direction.
- **Doppler brightening / beaming**, **gravitational redshift**, and **dynamic Keplerian disk turbulence** (FBM + shear).
- **Post-processing**: HDR half-float render target, threshold bloom, separable Gaussian blur, ACES filmic tonemap, exposure, chromatic aberration, vignette, film grain.
- **Three quality tiers**: Standard / High / Cinematic (control step count and render resolution; mobile is auto-detected and down-scaled).
- **Orbit controls**: rotate, zoom, pinch, pan, damping, with 4 view presets and a cinematic camera loop.
- **Starship FPS preset**: first-person cockpit placed mid-disk and skimming just above the bright equatorial disk plane (distance to horizon = distance to disk outer edge); drag to look around (yaw/pitch), wheel to change orbital radius while staying just above the disk, with a centre reticle.
- **Falling preset**: scripted radial plunge toward the event horizon. The camera faces the centre, the shadow swells to fill the screen, and the view goes black after crossing r = 1 rs; then the sequence loops.
- **21 tunable parameters** grouped in the right-side panel: disk geometry, temperature, relativistic effects, sky, bloom/tonemap/CA/vignette/grain, and integrator settings.
- **10 debug views** (0–9) and a full keyboard shortcut map.
- **State persistence** via `localStorage`, WebGL context-lost recovery, and a URL/automation screenshot API.
- **Ambient music** is generated procedurally via the WebAudio API (`js/audio.js`); no external audio asset is required.

## Controls

| Input | Action |
|-------|--------|
| Drag / touch | Rotate around the hole |
| Wheel / pinch | Zoom in/out |
| Right-drag | Pan |
| `F1`–`F6` | View presets (5 = Starship FPS, 6 = Falling) |
| `0`–`9` | Debug views |
| Drag (in Starship) | Look around |
| Wheel (in Starship) | Change orbital radius while skimming just above the disk plane |
| `[` / `]` | Lower / raise quality tier |
| `C` | Cinematic camera loop |
| `P` / `Space` | Pause time |
| `M` | Toggle ambient music |
| `S` | Screenshot (PNG download) |
| `H` / `G` | Toggle HUD / parameter panel |
| `R` | Reset parameters and camera |
| `?` | Help overlay |

## URL / automation API

The page exposes `window.GARGANTUA` for scripting and screenshots:

```js
window.GARGANTUA.setDebug(3);          // disk-only view
window.GARGANTUA.setQuality('Cinematic');
window.GARGANTUA.gotoPreset(5);        // 1-based: 5 enters Starship FPS
window.GARGANTUA.gotoPreset(6);        // 1-based: 6 starts the Falling preset
window.GARGANTUA.capture('my-shot');   // PNG download, also stores lastShot
window.GARGANTUA.toggleCinematic();
window.GARGANTUA.setFPS(true);         // enter Starship FPS programmatically
window.GARGANTUA.getFPS();             // { rMid, floatH, radius, phi, theta }
window.GARGANTUA.setFall(true);        // start the Falling preset programmatically
window.GARGANTUA.isFall();             // boolean
```

URL parameters:

```
/?debug=3&quality=Cinematic&preset=2&shot=1
```

`shot=1` automatically captures a PNG after the first stable frame.

## Project layout

```
/Users/antasann/Desktop/gargantua_hy3/
├── index.html              # shell + import map
├── css/style.css           # HUD, panel, toolbar, overlays
├── js/
│   ├── main.js             # orchestrator, params, UI, state, hotkeys, API
│   ├── shaders.js          # raytracer + post-processing GLSL
│   ├── raytracer.js        # fullscreen ShaderMaterial scene
│   ├── postfx.js           # HDR bloom + final composite
│   ├── controls.js         # OrbitLite (spherical orbit controller)
│   └── audio.js            # procedural ambient WebAudio
├── vendor/
│   └── three.module.js     # Three.js r160 (local)
└── test/
    ├── screenshot-default.png
    ├── screenshot-cinematic.png
    ├── screenshot-starship.png
    ├── screenshot-falling.png
    └── test-report.md
```

## Browser requirements

WebGL2 is required (for half-float render targets and full shader support). The renderer uses `powerPreference: 'high-performance'` and falls back to a clear error message if WebGL2 is unavailable.

## Performance notes

- The raytracer is fully fragment-shader bound. Quality tiers trade step count and render resolution for speed.
- Mobile/touch devices are detected and the renderer down-scales automatically.
- On very slow GPUs, reduce `Steps` and `Step Size`, or choose `Standard` quality.
- `Cinematic` mode keeps the camera moving continuously; user interaction automatically disables it.
