# Flowprint

[Open the poster studio ↗](https://daitofulcreator.github.io/flowprint/)

Compose a mountain print in your browser. Drag the sun behind a ridge, swap the inks, and give the landscape a title. Export the result as a **2400 × 3000 PNG**.

[![Flowprint showing the Stillwater poster in the Ember palette](preview.svg)](https://daitofulcreator.github.io/flowprint/)

## Try it

1. Choose **New landscape** until you find a silhouette you like.
2. Move the sun by tapping or dragging on the print. Set its radius to zero for an overcast sky.
3. Pick Ember, Fjord, Moss or Dusk. The terrain stays in place as the colors change.
4. Toggle off **Poster title** for edge-to-edge artwork. Undo and redo work across palette, terrain and typography changes.

## How it works

The renderer builds six overlapping ridges by combining sine waves with interpolated noise at progressively shorter intervals. A seeded random sequence places the pines, so the same settings reproduce the same landscape. Paper grain uses a separate stream.

The editor draws an 800 × 1000 preview. Export runs the geometry again at triple resolution on a separate canvas. All rendering happens locally. Reloading clears the current session.

## Run locally

Clone or download this repository and open `index.html`. No build step, dependencies or API keys are required.

| File | Responsibility |
| --- | --- |
| `landscape.js` | Seeded terrain, ink palettes, trees, type and texture |
| `studio.js` | Editor state, pointer input, history and PNG export |
| `studio.css` | Responsive desktop and mobile layouts |

Built by [DaitofulCreator](https://github.com/DaitofulCreator).
