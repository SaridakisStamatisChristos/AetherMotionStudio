# Hero v1 — transparent hero artwork

![Six isolated hero illustrations on dark contact-sheet backgrounds](../assets/visual-packs/hero-v1/contact-sheet.png)

Six original, offline-rendered 768 × 768 RGBA PNGs with transparent backgrounds, isolated silhouettes, material shading, highlights, and antialiased edges. These are **raster overlays**, not native meshes; they can be composited over existing imagery or placed in a composition on both CPU Classic and Three.js. The deterministic source uses CPU signed-distance-field ray marching; no GPU or external art dependency is needed to use the committed images. The gas giant and molecular cluster are illustrative, not authoritative scientific models.

## Quick start

From the repository root, after normal setup:

```powershell
node scripts/visual-pack.mjs list --pack all
node scripts/visual-pack.mjs verify --pack all
node scripts/visual-pack.mjs install --pack all
npm run produce -- --request examples/hero-v1-showcase.request.json --backend both --id hero-gallery-01
```

The last command uses six hero overlays and three Cinema backgrounds (nine distinct images, below the existing twelve-image film limit). To install only these six isolated images: `node scripts/visual-pack.mjs install --pack hero-v1`. The original default `install` without `--pack` remains Cinema only. Import checks and SHA-256 lock use the established local media importer, including real FFmpeg and browser checks when run normally.

## Gallery

| Artwork | Media ID | Subject |
|---|---|---|
| ![aurum-torus](../assets/visual-packs/hero-v1/aurum-torus.png) | `hero-aurum-torus-v1` | A tilted polished gold torus with warm and cool studio reflections. |
| ![cobalt-gyroscope](../assets/visual-packs/hero-v1/cobalt-gyroscope.png) | `hero-cobalt-gyroscope-v1` | Three intersecting metallic rings surrounding a cobalt blue sphere. |
| ![emerald-crystal](../assets/visual-packs/hero-v1/emerald-crystal.png) | `hero-emerald-crystal-v1` | A faceted emerald colored crystalline form with dramatic highlights. |
| ![molecular-cluster](../assets/visual-packs/hero-v1/molecular-cluster.png) | `hero-molecular-cluster-v1` | An illustrative cluster of colored spherical atoms joined by metallic rods; not a specific molecule. |
| ![reactor-core](../assets/visual-packs/hero-v1/reactor-core.png) | `hero-reactor-core-v1` | A cyan luminous sphere inside a series of brushed metal and luminous rings. |
| ![ringed-world](../assets/visual-packs/hero-v1/ringed-world.png) | `hero-ringed-world-v1` | An illustrated banded gas giant with thin concentric rings, isolated on transparency. |

## Layering

Use a background image with `under: true`, then an isolated hero with `fit: contain` and `plate: false`. These settings preserve the transparency rather than putting an opaque card behind the object. The existing composition system can animate its reveal, pan/zoom and scene timing. It does not create independent 3D geometry or articulated animation.

```json
[
  {
    "id": "background",
    "type": "image",
    "box": [
      0,
      0,
      1,
      1
    ],
    "media": "cinema-quantum-ribbons-v1",
    "alt": "An abstract background of luminous flowing ribbons.",
    "fit": "cover",
    "focus": [
      0.55,
      0.5
    ],
    "plate": false,
    "under": true,
    "move": {
      "from": {
        "x": 0.5,
        "y": 0.5,
        "zoom": 1
      },
      "to": {
        "x": 0.55,
        "y": 0.5,
        "zoom": 1.12
      }
    }
  },
  {
    "id": "hero",
    "type": "image",
    "box": [
      0.42,
      0.03,
      0.56,
      0.94
    ],
    "media": "hero-aurum-torus-v1",
    "alt": "A tilted polished gold torus with warm and cool studio reflections.",
    "fit": "contain",
    "focus": [
      0.5,
      0.5
    ],
    "plate": false,
    "under": false
  }
]
```

See [Editorial v1](EDITORIAL_VISUAL_PACK.md), [Cinema v1](CINEMA_VISUAL_PACK.md), [local media](MEDIA.md), and the [layered example](../examples/hero-v1-showcase.request.json).

## Provenance and evidence

All pictures are original procedural work. [Editable generation source](../assets/visual-packs/hero-v1/artwork.mjs) and [immutable manifest](../assets/visual-packs/hero-v1/manifest.json) are committed. The RGB contact sheet composites the real hero pixels over a dark background for preview only; the individual assets have real alpha channels. During source generation an initial crystal image was found too close to the frame boundary and its camera and bounding radius were corrected. The regenerated six silhouettes have clear outer margins, opaque pixels and partial-coverage edges.

Automated tests independently inflate and reconstruct the actual checked-in RGBA pixels, verify full-source Git hashes and PNG structure, verify transparent margins and coverage, exercise immutable local import and compare the layered Director plans across backends with explicit decoder stubs. The normal installer runs native decoders; stubbed import tests are not proof of FFmpeg/Chromium decode or rendered movie quality. Native film renders and aesthetic acceptance remain separate local gates. No renderer, previous asset, project licence, dependency, runtime catalog, or CI render policy is replaced.
