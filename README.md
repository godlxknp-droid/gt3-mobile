# GT3 Apex - Mobile Racing

A mobile GT3-style racing game that runs in the phone browser. Built with Three.js. No Unity and no PC install needed.

## Play

Open the game on a phone or computer browser:

- GitHub Pages (after the workflow runs): https://godlxknp-droid.github.io/gt3-mobile/
- Quick preview from the repo: https://cdn.jsdelivr.net/gh/godlxknp-droid/gt3-mobile@main/index.html

On the phone, use the browser menu and pick "Add to Home screen" to play it like an app.

## Controls

- Touch: left/right buttons to steer, GAS, BRAKE, HB (handbrake for drifts).
- Keyboard: arrows or WASD, Space for handbrake.

## Cars and track

All names are fictional and made for this game. The cars copy the GT3 class style, not any real car maker.

- Velox GT3 Evo (player)
- Kestrel GT R
- Aurel R-Line
- Meridian V8
- Track: Apex Valley Ring, a fictional 1.2 km circuit.

## What is in this first build

- Procedural car meshes (extruded body, glass, wing, splitter, wheels, lights).
- PBR car paint with clearcoat and normal maps.
- Environment reflections on paint and glass.
- Asphalt material with albedo and normal map.
- Shadow map from the sun.
- Sky and ground bounce light (hemisphere light).
- Layered scrolling cloud sheets for volumetric-style clouds.
- GPU instancing for kerbs and barriers.
- Particle smoke from the tyres.
- Bloom on bright lights and glints.
- Simple arcade handling, 3 AI cars, lap timer, best lap, position HUD, touch controls.

## Limits (phone friendly)

- Global illumination is faked: environment map + hemisphere light, not live ray traced light.
- Reflections come from one environment map, not live scene reflections.
- Clouds are layered flat cloud sheets, not true volumetric clouds.
- Car models are simple grey-box art. For a retail look, drop licensed GT3-style models into `src/car.js`.

## Files

- `index.html` - page, HUD, touch buttons, start screen
- `css/style.css` - styles
- `src/main.js` - renderer, lights, clouds, race loop, HUD, camera
- `src/car.js` - car meshes and materials
- `src/track.js` - circuit, road, kerbs, barriers, start line
- `src/textures.js` - procedural textures and normal maps
- `src/smoke.js` - particle smoke system
- `src/controls.js` - touch and keyboard input

## Status

This first build was written without running it, because the build computer was not reachable. It needs a test run in a browser, then tuning.

## Later

- Tune handling and AI after the first test.
- Add more circuits and car choices.
- Wrap the web game into an Android app with a cloud build.
