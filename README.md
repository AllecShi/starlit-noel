# Starlit Noël

[Open the interactive tree](https://allecshi.github.io/starlit-noel/)

A three-dimensional Christmas tree that comes apart into a rotating spiral galaxy. Each particle has a fixed home on a branch, a ribbon, or an ornament, so the animation can reverse at any point.

[![Starlit Noël preview](assets/preview.jpg)](https://allecshi.github.io/starlit-noel/)

## Controls

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Rotate and tilt | Drag the scene | Arrow keys |
| Toggle automatic rotation | Orbit button | Space |
| Zoom | Pinch, scroll or use the minus and plus buttons | Minus or plus |
| Reset zoom | Tap the percentage | |
| Scatter or gather | Double-tap the scene or use the gold button | Enter |
| Stop between shapes | Drag the slider | Focus the slider and use the arrow keys |
| Change colors | Choose a swatch | 1, 2, 3 |
| Reset view | Curved arrow | R |
| Save a PNG | Camera | S |
| Immersive view | Corner icon | F |

## Run and edit

Open `index.html` directly in a browser. The page is self-contained and makes no network requests for runtime assets. The renderer uses WebGL 2 with a multiscale bloom pass, adjusts resolution on slower devices, and switches to a lighter Canvas 2D projection when WebGL 2 is unavailable.

Edit the point geometry in `src/particles.js`, the motion and materials in `src/cloud.vert`, or the controls in `src/app.js`. Run `node build.mjs` to rebuild the standalone page. The build uses Node's standard library.

The Chinese button labels were rendered from Microsoft YaHei at four times display size. Their masks are included in `assets/labels.css`. To change them, edit `labels.mjs` and run it with Chrome, playwright-core and that font installed before rebuilding.

The Latin wordmark uses [Great Vibes](https://github.com/googlefonts/great-vibes), distributed under the [SIL Open Font License](assets/OFL.txt).
