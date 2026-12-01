# Cinema v1 — original visual collection

![Eight original cinematic raster artworks](../assets/visual-packs/cinema-v1/contact-sheet.png)

A curated, offline, reusable collection of eight original 1280 × 720 RGB PNG artworks. These are illustrated stills, not photographs, 3D meshes, or animations. They are intentionally text-free. The gallery film adds deterministic pan and zoom through the existing image composition contract; CPU Classic and Three.js share that content path. No new dependency, network runtime, paid API, renderer changes, or OpusCar coupling.

## Quick start

From the repository root, after normal AetherMotion setup:

```powershell
node scripts/visual-pack.mjs list
node scripts/visual-pack.mjs verify
node scripts/visual-pack.mjs install
npm run produce -- --request examples/cinema-v1-showcase.request.json --backend both --id cinema-gallery-01
```

Install a single picture instead: `node scripts/visual-pack.mjs install cinema-orbital-dawn-v1`. Installation requires the existing FFmpeg and Remotion browser decode checks. The installer verifies the complete immutable pack and refuses conflicting or modified local IDs; a successful repeat is a no-op. The source artworks stay in Git; the runtime library and its SHA-256 lock remain local, ignored by Git. A failed decoder may leave earlier successfully imported pictures; rerun after fixing the reported problem. It never replaces existing user media.

## Gallery

| # | Artwork | Media ID | Subject |
|---|---|---|---|
| 1 | ![orbital-dawn](../assets/visual-packs/cinema-v1/orbital-dawn.png) | `cinema-orbital-dawn-v1` | A blue planet with swirling atmospheric clouds and a golden sunrise on its limb. |
| 2 | ![alpine-ember](../assets/visual-packs/cinema-v1/alpine-ember.png) | `cinema-alpine-ember-v1` | Layered alpine ridges, glacial summits and a warm sunset reflected in a dark lake. |
| 3 | ![desert-monolith](../assets/visual-packs/cinema-v1/desert-monolith.png) | `cinema-desert-monolith-v1` | A solitary black geometric monolith among sculpted amber dunes at dusk. |
| 4 | ![abyssal-light](../assets/visual-packs/cinema-v1/abyssal-light.png) | `cinema-abyssal-light-v1` | Deep blue underwater light shafts descending over a luminous reef. |
| 5 | ![silicon-city](../assets/visual-packs/cinema-v1/silicon-city.png) | `cinema-silicon-city-v1` | An oblique microchip with luminous copper traces and engraved circuitry. |
| 6 | ![neural-constellation](../assets/visual-packs/cinema-v1/neural-constellation.png) | `cinema-neural-constellation-v1` | A luminous abstract network of filaments and nodes against a deep blue field. |
| 7 | ![amber-vault](../assets/visual-packs/cinema-v1/amber-vault.png) | `cinema-amber-vault-v1` | A dramatic receding geometric vault illuminated by warm brass edges. |
| 8 | ![quantum-ribbons](../assets/visual-packs/cinema-v1/quantum-ribbons.png) | `cinema-quantum-ribbons-v1` | Layered iridescent flowing ribbons with teal and violet light on a dark stage. |

For isolated transparent hero overlays, see [Hero v1](HERO_VISUAL_PACK.md). Install both collections using `node scripts/visual-pack.mjs install --pack all`.

## Authoring

Copy a visual from the showcase request, use the exact media ID and a descriptive alt string, and attach it to a unique sentence in your script. Choose `contain` for the whole picture, `cover` with `focus` for crop, and `move` for slow pan/zoom. Landscape is the natural 16:9 format; vertical and square crops are supported by the existing engine but need deliberate framing. The example uses landscape output; artwork is 720p source, not native 1080p or 4K. In the Studio use the installed library according to [local media](MEDIA.md).

```json
{
  "id": "art",
  "type": "image",
  "box": [
    0.02,
    0.02,
    0.96,
    0.96
  ],
  "media": "cinema-orbital-dawn-v1",
  "alt": "A blue planet with swirling atmospheric clouds and a golden sunrise on its limb.",
  "fit": "cover",
  "focus": [
    0.67,
    0.52
  ],
  "plate": false,
  "under": true,
  "move": {
    "from": {
      "x": 0.67,
      "y": 0.52,
      "zoom": 1
    },
    "to": {
      "x": 0.67,
      "y": 0.52,
      "zoom": 1.12
    }
  }
}
```

## Provenance and evidence

All pictures are original procedurally authored artwork; no third-party assets, stock media or external licenses are introduced. The editable source is [artwork.mjs](../assets/visual-packs/cinema-v1/artwork.mjs). The [manifest](../assets/visual-packs/cinema-v1/manifest.json) pins exact Git blob IDs, dimensions, sizes and authoring metadata. The pack verifier independently recomputes Git blob IDs and validates PNG structure and zlib inflation through existing production code; import records SHA-256 and real decoder versions in the local media lock. The contact sheet is derived from the artwork pixels and is not an importable asset.

Automated tests cover all committed source rasters, an independent zlib pixel reconstruction oracle, tamper rejection, idempotent installation and both Director compilation paths with decoder stubs. Stub results are not native decoder or rendered-film evidence. Native render, visual review on target hardware and actual decoder verification remain explicit local gates. No aesthetic superiority or release readiness is asserted.

## Scope

Versioned source collection only. No existing asset IDs, catalog geometry, renderer, runtime library contract, defaults, CI render policy, OpusCar branch, frozen evidence, project licence or dependencies are changed. Existing media importer and shared composition path are reused; no parallel runtime registry.
