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
6. Triggered all five view presets (Edge-on, Oblique, Top-down, Close-up, Starship) and the cinematic camera loop
7. Entered Starship FPS via the API and confirmed the camera *glides* smoothly from the orbit position into the cockpit (spherical radius sampled decreasing ~20 → ~6 over time, then `isFPS()` becomes `true`) — i.e. the same tween the other presets use, instead of a hard cut
8. While in Starship, performed a free-look drag and held `W` to fly forward (ship radius dropped from ~6 → ~4.4 rs) and `D` to strafe (lateral position changed), confirming navigation along the view direction works
9. The **Falling preset has been removed entirely** (button, `F6` hotkey, `?fall=1` URL, and `setFall`/`isFall` API); the toolbar now exposes only the five presets
10. Verified that a camera placed inside the event horizon (`cam=0.5,1.25,0.7`) renders an almost entirely black frame, confirming the captured-ray path
11. Took screenshots

## Results

```json
{
  "errors": [],
  "stats0": { "nonblack": 6400, "avg": 602.6, "maxv": 236 },
  "fStats": { "nonblack": 6400, "avg": 598.7, "maxv": 235 },
  "rStart": 20.29,
  "radii": [19.43, 17.87, 16.49, 15.27, 14.19, 13.24, 12.39, 11.65],
  "rBefore": 6.0,
  "rAfter": 4.38,
  "activated": true,
  "labels": ["Preset 1","Preset 2","Preset 3","Preset 4","Starship","Quality: Standard","Cinematic","Music","Shot","Help","Reset"]
}
```

- **Console / page errors**: none
- **Request failures**: none (favicon suppressed with `data:,`)
- **Black-screen test**: passed — 6400 of 6400 sampled pixels were non-black (full-frame render)
- **Debug views, quality tiers, presets, cinematic loop**: all executed without exceptions
- **Smooth Starship entry**: verified — the camera spherical radius glides smoothly from `~20 rs` down toward `~6 rs` (sampled `20.3 → 19.4 → 17.9 → 16.5 → 15.3 → 14.2 → 13.2 → 12.4 → 11.7`) and `isFPS()` only flips to `true` once the glide completes, so there is no hard cut
- **Starship flight (`W/A/S/D`)**: holding `W` flew the ship forward along the view direction, dropping its radius from `~6.0 rs` to `~4.4 rs`; holding `D` strafed it laterally (position changed without a crash) — confirming navigation works
- **Falling preset removed**: the toolbar no longer lists a "Falling" button, and the `F6` hotkey / `setFall` API are gone
- **Inside-horizon rendering**: a camera at `r = 0.5` produced only 299 non-black pixels out of 6400 sampled (max channel 7/255), confirming the captured-ray black frame

## Visual inspection

- `test/screenshot-default.png` (default Oblique/High quality): shows a deep black shadow, a crisp bright photon ring, a warped accretion disk with a Doppler-brightened (white/blue) side and a dimmer (orange/red) side, and a lensed starfield behind it.
- `test/screenshot-cinematic.png` (after preset/quality exercise): the camera moved to the Close-up preset with `Cinematic` quality; the black hole, photon ring, and turbulent disk remain correctly rendered.
- `test/screenshot-starship.png` (Starship FPS preset): first-person cockpit with the centre reticle. The ship sits at the radial midpoint of the disk (`rMid = 6 rs`, `diskOuter = 12 rs`) and skims just `0.24 rs` above the bright equatorial plane, orbiting at `~6.0 rs` from the hole; the black hole shadow and photon ring dominate the centre with the luminous disk sweeping beneath/around.

## Manual acceptance checklist

If you open the project in a browser, you should verify:

- [ ] The page loads without console errors.
- [ ] The central black hole shadow is deep black and the photon ring is bright.
- [ ] The disk warps around the hole and shows a brighter (approaching) side and dimmer (receding) side.
- [ ] Dragging rotates the view; the wheel zooms.
- [ ] `F1`–`F5` jump to the five presets (5 = Starship); clicking Starship *glides* the camera in smoothly rather than cutting.
- [ ] `0`–`9` switch debug views.
- [ ] Starship FPS: drag looks around, wheel changes orbital radius while the ship skims just above the disk plane, and the ship keeps orbiting the hole.
- [ ] Starship FPS: press `W` to fly forward along the view direction (you dive toward the hole), `S` back, `A`/`D` strafe, `Q`/`E` down/up.
- [ ] Starship FPS: the ship starts mid-disk (equidistant from the horizon and the disk's outer edge) and skims just above the bright disk plane so the view hugs the disk like the reference image.
- [ ] `[` / `]` change quality and the HUD reflects the new tier.
- [ ] `C` starts the cinematic camera loop.
- [ ] `S` downloads a PNG screenshot.
- [ ] `M` toggles ambient sound (after a user gesture).
- [ ] Parameters sliders update the image live.
- [ ] Reloading restores the last camera/parameter state (if no URL params override it).
