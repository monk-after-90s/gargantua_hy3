# GARGANTUA Test Report

## Environment

- Host OS: macOS (darwin)
- Node: 22.22.2
- Python: 3.13.12
- Three.js: vendored r160 (`vendor/three.module.js`)
- Browser: headless Chromium bundled with Puppeteer 23, running with SwiftShader WebGL (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`)
- Viewport: 1280 × 800

## Static checks

- All ES modules syntax-checked with `node --check` (converted to `.mjs` temporaries): `OK`
- All assets served via `python3 -m http.server` with HTTP 200: `OK`

## Runtime automated validation

Test command (run from project root, server started on port 8124):

```bash
NODE_PATH=/Users/antasann/.workbuddy/binaries/node/workspace/node_modules \
  /Users/antasann/.workbuddy/binaries/node/versions/22.22.2/bin/node \
  /tmp/pptr_test.js
```

The test script:
1. Loaded `http://localhost:8124/`
2. Watched `console`, `pageerror`, and `requestfailed` events for 4+ seconds
3. Sampled the WebGL canvas (80 × 80 pixels) to verify it was not black
4. Exercised every debug view (`0`–`9`)
5. Cycled quality tiers (`Standard`, `High`, `Cinematic`)
6. Triggered all four view presets and the cinematic camera loop
7. Took two screenshots

## Results

```json
{
  "errors": [],
  "stats0": {
    "ok": true,
    "nonblack": 6017,
    "avg": 350.15,
    "maxv": 765
  },
  "stats1": {
    "ok": true,
    "nonblack": 6092,
    "avg": 388.71,
    "maxv": 763
  },
  "state0": {
    "diskInner": 3,
    "diskOuter": 12,
    "diskBrightness": 1.4,
    "dopplerStrength": 1,
    "redshiftStrength": 1,
    "lensingStrength": 1,
    "exposure": 1.1,
    "bloomStrength": 0.9,
    "steps": 220,
    "stepSize": 0.9,
    "quality": "High",
    "debug": 0,
    "cam": { "radius": 22, "phi": 1.05, "theta": 1.2 }
  }
}
```

- **Console / page errors**: none
- **Request failures**: none (favicon suppressed with `data:,`)
- **Black-screen test**: passed — 6017 of 6400 sampled pixels were non-black, with a bright highlight channel sum of 765/765
- **Debug views, quality tiers, presets, cinematic loop**: all executed without exceptions

## Visual inspection

- `test/screenshot-default.png` (default Oblique/High quality): shows a deep black shadow, a crisp bright photon ring, a warped accretion disk with a Doppler-brightened (white/blue) side and a dimmer (orange/red) side, and a lensed starfield behind it.
- `test/screenshot-cinematic.png` (after preset/quality exercise): the camera moved to the Close-up preset with `Cinematic` quality; the black hole, photon ring, and turbulent disk remain correctly rendered.

## Manual acceptance checklist

If you open the project in a browser, you should verify:

- [ ] The page loads without console errors.
- [ ] The central black hole shadow is deep black and the photon ring is bright.
- [ ] The disk warps around the hole and shows a brighter (approaching) side and dimmer (receding) side.
- [ ] Dragging rotates the view; the wheel zooms.
- [ ] `1`–`4` jump to the four presets.
- [ ] `0`–`9` switch debug views.
- [ ] `[` / `]` change quality and the HUD reflects the new tier.
- [ ] `C` starts the cinematic camera loop.
- [ ] `S` downloads a PNG screenshot.
- [ ] `M` toggles ambient sound (after a user gesture).
- [ ] Parameters sliders update the image live.
- [ ] Reloading restores the last camera/parameter state (if no URL params override it).
