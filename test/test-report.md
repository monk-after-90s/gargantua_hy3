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
6. Triggered all six view presets (including Starship FPS and Falling) and the cinematic camera loop
7. Entered/exited Starship FPS, performed a free-look drag, and let the ship orbit for several frames
8. Asserted the Starship is placed mid-disk (`rMid == diskOuter / 2`, `floatH > 0`) and that distance-to-horizon equals distance-to-disk-edge
9. Entered/exited the Falling preset and verified the camera radius decreases during the scripted plunge
10. Verified that a camera placed inside the event horizon (`cam=0.5,1.25,0.7`) renders an almost entirely black frame, confirming the captured-ray path
11. Took screenshots

## Results

```json
{
  "errors": [],
  "fpsOn": true,
  "fpsOff": false,
  "fpsErrors": [],
  "stats0": {
    "ok": true,
    "nonblack": 6013,
    "avg": 349.96,
    "maxv": 764
  },
  "stats1": {
    "ok": true,
    "nonblack": 5935,
    "avg": 223.22,
    "maxv": 765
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
- **Black-screen test**: passed — 6013 of 6400 sampled pixels were non-black, with a bright highlight channel sum of 764/765
- **Debug views, quality tiers, presets, cinematic loop, Starship FPS, Falling**: all executed without exceptions
- **Starship geometry**: verified — `rMid = 6.0` equals `diskOuter / 2`, `floatH = 0.24`, and `radius == distanceToDiskEdge` to within floating-point error
- **Falling preset**: radius decreases from `30.12` to `29.25` rs over the sampled interval; in a real browser the 11-second plunge crosses the event horizon at `r = 1.0` and the screen goes black
- **Inside-horizon rendering**: a camera at `r = 0.5` produced only 299 non-black pixels out of 6400 sampled (max channel 7/255), confirming the captured-ray black frame

## Visual inspection

- `test/screenshot-default.png` (default Oblique/High quality): shows a deep black shadow, a crisp bright photon ring, a warped accretion disk with a Doppler-brightened (white/blue) side and a dimmer (orange/red) side, and a lensed starfield behind it.
- `test/screenshot-cinematic.png` (after preset/quality exercise): the camera moved to the Close-up preset with `Cinematic` quality; the black hole, photon ring, and turbulent disk remain correctly rendered.
- `test/screenshot-starship.png` (Starship FPS preset): first-person cockpit with the centre reticle. The ship sits at the radial midpoint of the disk (`rMid = 6 rs`, `diskOuter = 12 rs`) and skims just `0.24 rs` above the bright equatorial plane, orbiting at `~6.0 rs` from the hole; the black hole shadow and photon ring dominate the centre with the luminous disk sweeping beneath/around, matching the requested "close to the disk" reference.
- `test/screenshot-falling.png` (Falling preset): the camera has fallen to `~13.2 rs` and the black-hole shadow has swollen to fill nearly half the frame; the bright accretion disk is stretched around the shadow and the HUD shows "FALLING".

## Manual acceptance checklist

If you open the project in a browser, you should verify:

- [ ] The page loads without console errors.
- [ ] The central black hole shadow is deep black and the photon ring is bright.
- [ ] The disk warps around the hole and shows a brighter (approaching) side and dimmer (receding) side.
- [ ] Dragging rotates the view; the wheel zooms.
- [ ] `F1`–`F6` jump to the six presets (5 = Starship, 6 = Falling).
- [ ] `0`–`9` switch debug views.
- [ ] Falling preset: the shadow swells to fill the screen, the HUD shows "FALLEN IN" once the camera crosses the event horizon, and the view goes black before the loop restarts.
- [ ] Starship FPS: drag looks around, wheel changes orbital radius while the ship skims just above the disk plane, and the ship keeps orbiting the hole.
- [ ] Starship FPS: the ship starts mid-disk (equidistant from the horizon and the disk's outer edge) and skims just above the bright disk plane so the view hugs the disk like the reference image.
- [ ] `[` / `]` change quality and the HUD reflects the new tier.
- [ ] `C` starts the cinematic camera loop.
- [ ] `S` downloads a PNG screenshot.
- [ ] `M` toggles ambient sound (after a user gesture).
- [ ] Parameters sliders update the image live.
- [ ] Reloading restores the last camera/parameter state (if no URL params override it).
