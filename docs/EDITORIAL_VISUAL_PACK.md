# Editorial v1 — visual storytelling plates

![Editorial gallery](../assets/visual-packs/editorial-v1/contact-sheet.png)

Eight original 1280 × 720 RGB PNG illustrations, designed with deliberately restrained typography-free compositions, asymmetric subject placement, warm/cool palette contrast, layered geometry and subtle analog grain. Use as editorial B-roll, title backgrounds, conceptual explanations and pan/zoom inserts. These are stylized illustrations, not photographs, real maps, physically accurate optics, 3D meshes or animations.

## Quick start

```powershell
node scripts/visual-pack.mjs list --pack editorial-v1
node scripts/visual-pack.mjs verify --pack editorial-v1
node scripts/visual-pack.mjs install --pack editorial-v1
npm run produce -- --request examples/editorial-v1-showcase.request.json --backend both --id editorial-gallery-01
```

All three collections can be installed with `node scripts/visual-pack.mjs install --pack all`. The no-flag default remains Cinema v1. The installer uses the established media lock and decoder checks; no dependency, external asset provider or GPU is required to use the pictures. Native decoding and full-film rendering still require the normal local setup.

## Gallery

| Artwork | Media ID | Subject |
|---|---|---|
| ![Solstice](../assets/visual-packs/editorial-v1/solstice.png) | `editorial-solstice-v1` | A copper sun rises above monumental black arches and terraced stone. |
| ![Paper mountains](../assets/visual-packs/editorial-v1/paper-mountains.png) | `editorial-paper-mountains-v1` | Layered indigo mountain silhouettes and a vermilion sun in a textured print. |
| ![Nocturne](../assets/visual-packs/editorial-v1/nocturne.png) | `editorial-nocturne-v1` | A midnight skyline, luminous windows and reflections in dark water. |
| ![Eclipse](../assets/visual-packs/editorial-v1/eclipse.png) | `editorial-eclipse-v1` | An eclipsed disk with a fine luminous corona and an indigo star field. |
| ![Silk current](../assets/visual-packs/editorial-v1/silk-current.png) | `editorial-silk-current-v1` | Sculpted teal and gold wave bands flow across a deep ink field. |
| ![Terracotta](../assets/visual-packs/editorial-v1/terracotta.png) | `editorial-terracotta-v1` | A modernist composition of warm geometric shapes, arches and fine engraved lines. |
| ![Contour atlas](../assets/visual-packs/editorial-v1/contour-atlas.png) | `editorial-contour-atlas-v1` | A layered field of topographic contour lines with a warm survey marker. |
| ![Prism lab](../assets/visual-packs/editorial-v1/prism-lab.png) | `editorial-prism-lab-v1` | An angular glass prism disperses a narrow beam into colored rays. |

## Authoring

Copy an item from the [showcase request](../examples/editorial-v1-showcase.request.json). Use `fit: cover`, the manifest's normalized focus, and slow `move` zoom. For light plates (Paper mountains and Terracotta), use dark text or a separate text plate; the dark plates suit light text. For vertical crops, reframe around the subject and review the result. The prism and contour plates are illustrative, not measured data. Assets are immutable once imported: use new IDs for future revisions.

## Source and verification

[Original deterministic artwork source](../assets/visual-packs/editorial-v1/artwork.mjs) and [manifest](../assets/visual-packs/editorial-v1/manifest.json) are committed with the original pixels and contact sheet. The source uses analytical shapes, layered signed-distance masks and a deterministic fixed-Huffman PNG encoder. No third-party artwork is included. The contact sheet is a nearest-neighbor sampling of the actual full-size plates. Tests independently inflate and reconstruct PNG scanlines, check the committed pixels against deterministic source, test malformed manifests and tampering, verify idempotence, and compare CPU and Three Director image references using decoder stubs. These tests are not proof of a native movie render or aesthetic superiority.

To reproduce the images without touching committed assets, use the exported `renderArtwork(slug, 1280, 720)` and `encodePNG(rgb, 1280, 720)` functions. See the [regression test](../tests/editorial-visual-pack.test.js) for exact reconstruction. No existing asset IDs, renderer internals, OpusCar code, dependencies or default pack behavior are replaced.
