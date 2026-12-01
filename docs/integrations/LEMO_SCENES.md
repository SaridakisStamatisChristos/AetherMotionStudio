# LEMO scene migration checkpoint — 2026-12-01

**Historical source/native checkpoint at 02a40ab.** The later [99-adapter connection guide](LEMO_CONNECTED.md) and [current availability matrix](LEMO_ADAPTERS.json) supersede the port frontier below. All 99 now have adapters; 23 still have known missing local inputs. This retained report describes the original-source inventory/probe and separately qualified native Memphis film, not the current adapter registry.

Branch: `feature/lemo-opuscar-integration`, PR #96. Owner requested a one-off continuation covering the scenes and a durable checkpoint. **The complete 99-scene native adaptation is not finished.** Memphis is now a real native AetherFilm provider, Bauhaus retains its earlier limited theme adaptation, and the other original demos have explicit source inventories and blockers rather than being presented as working AetherMotion styles.

## What actually works

`examples/lemo02-memphis-native.json` renders the complete Memphis seasonal cycle through **the existing Three backend, Remotion AetherFilm, measured Kokoro preparation, mixer, encoder and verification**. Its four shots cover source time 0–45 seconds over a 24-second film: spring, summer, autumn and winter. Town, river, trees, people, fields, birds, weather, camera, shaders, outlines and grain are retained. The source provider uses the host renderer; it creates no second renderer or production pipeline. The engine's legacy vignette/progress treatment is excluded from this opt-in picture.

Contract: landscape/full quality only, Three only, `renderProfile: "cinematic-v1"`, `cinematic: {"version":1,"lemo":"scene-v1"}`. Every shot has bounded `lemo: {"version":1,"scene":"memphis-diorama","from":0,"to":11.25}` data. The graph envelope uses an empty `camera` and `environment: "laboratory"`; the source owns the actual camera/world. Source code, paths and URLs cannot be supplied by scene JSON. Unsupported CPU/Standard/format/Draft combinations and competing world/effect controls fail validation. Legacy defaults and both mandatory backends remain intact. Studio can import the example and serves its separated modules. Existing Director content generation does not automatically select this provider.

Latest movie: `out/lemo02-native-r2-cinematicv1-original/film.mp4` — **1920×1080, 30 fps, 720 frames, 24 seconds, H.264/AAC**, 106,326,270 bytes, SHA-256 `11cd1b3629e48ae663e27910a6146854750a2bcb66cefece20a48bcf986f142d`. Native production, exact speech allocation, captions, full decode and frame-glitch scan passed; quality has 0 errors/0 warnings and explicit provider review findings. Agent inspected the four-season contact sheet; owner visual/listening review is pending. Budget override was recorded on this low-free-RAM run, one tab, RTX 4060 Laptop/Vulkan. This is not a new default or a benchmark. Media stays ignored and local until owner review/merge cleanup.

Graph-asset motion/visibility/crowding checks now explicitly say **not evaluated** for the source-owned geometry/camera. They do not certify empty graph asset lists as proof of source visibility or animation quality. Actual decoded media checks remain in force.

## Complete source coverage, with honest boundaries

`lemo-scenes-lock.json` pins **all 99 styles**, 2,711 selected source/data/credit/licence/committed-asset files, **26,274,361 bytes**, at upstream commit `439b98af08b04400f8fd8a8dd19cd773c0c96532`. Each file has an exact Git blob hash and size. This is an optional dependency cache under ignored `node_modules/.cache/`, not a vendored upstream checkout. Posters, film masters, original recordings, node_modules and large uncommitted assets are not copied into the project. Original build scripts/Python tools are inspection data; setup never executes them.

The host remains Three **0.180.0**, Remotion **4.0.546** and the existing Python/Kokoro pins. Upstream requests Three 0.170.0; the source probe uses the host pin instead of installing another Three or Playwright. No paid narration service is called. Original voice/music production scripts are not wired into AetherMotion. Private use does not erase the individual asset credits: MIT code, guide licences and all third-party exceptions stay recorded in pinned REUSE/CREDITS/licence files.

[LEMO_SCENES.json](LEMO_SCENES.json) contains every scene's source entry, category, duration, reachable source modules/functions, imports, deterministic-render risk signals, credit/fact sheets, asset-preparation references, source-probe result, native status and next action. The static audit parsed **609 reachable JavaScript modules/inline entries**; computed imports are explicitly unresolved inspection surfaces. Two pictures are Python implementations: Firefly Pointillism and Oscilloscope Math. They need a deliberate native port; invoking their Python renderers from scene requests is not an adaptation.

The fresh original-source readiness probe visited **all 99** using the host browser/Three and a loopback-only allowlisted server. **All 99 original demos were blocked before qualification**, with 2,165 distinct per-scene missing requests observed, mostly uncommitted fonts plus generated data, images/models and texture assets. Those are observed requests before initialization failed, not a complete dependency list. A ready poster, missing-font fallback, raw source pin or syntax parse is never counted as a native style. Memphis's original demo still needs its original fonts; the separated native background does not use those original overlay/narration assets.

This checkpoint therefore has **one native scene provider, one limited shared Bauhaus theme, and 98 original demo native ports still outstanding** (including a full original Bauhaus demo port). Do not relabel the 99-source catalogue as 99 working native styles.

## Reproduce and continue

```powershell
npm run lemo:scenes -- setup
npm run lemo:scenes -- check
npm run lemo:scenes -- inventory
npm run lemo:audit -- out/lemo99-readiness-r1/report.json
# Manual local readiness test; returns nonzero for blockers. No CI render trigger.
npm run lemo:probe -- fresh-readiness-id art-deco
# With the existing release venv, local models and media-tool environment:
node scripts/produce.mjs --project examples/lemo02-memphis-native.json --backend three --id fresh-memphis-id
```

Next unmet gate for the wider library: prepare a bounded, credited and hash-pinned local runtime-asset manifest from the recorded font/asset references, quarantine uncertain inputs, then qualify source initialization. Extract reusable components into the existing engine and add explicit profile/format contracts before enabling a style; do not execute the upstream build scripts or introduce an iframe/parallel encoder as a production fallback. Reuse the Memphis factory/lifetime pattern. Keep original demos as reference material, not hardcoded responses to arbitrary Director scripts. Do not rerun the same blocked source probe until an input or adapter changes.

Regression evidence: fresh original/polished Canvas and native Three Standard stills at frames 0/750/1499 match baseline `0a041a4` byte for byte after matched initialization (12 comparisons, swangle). Initial probe r1 found a small first-canvas/context-initialization difference; it is retained, and corrected probe r2 resets canvas state and warms both module graphs before comparing. Both reports are recorded in [LEMO_NATIVE_EVIDENCE.json](LEMO_NATIVE_EVIDENCE.json). No full native legacy matrix, performance benchmark, owner acceptance, merge, tag or release is claimed.

## Scene-by-scene frontier

Every row's detailed missing paths, source module map, credits and next action are in the JSON catalogue.

| Scene | AetherMotion support | Original-source probe |
|---|---|---|
| archive-lighttable | Native port pending | 1 observed missing inputs |
| art-deco | Native port pending | 4 observed missing inputs |
| ascii-crt | Native port pending | 1 observed missing inputs |
| assembly-line-diagram | Native port pending | 8 observed missing inputs |
| backrooms | Native port pending | 1 observed missing inputs |
| bauhaus-shapes | Limited shared theme | 1 observed missing inputs |
| blueprint | Native port pending | 5 observed missing inputs |
| brick-toy | Native port pending | 1 observed missing inputs |
| briefing-board | Native port pending | 7 observed missing inputs |
| caption-news | Native port pending | 4 observed missing inputs |
| cel-anime-80s | Native port pending | 1 observed missing inputs |
| chalkboard | Native port pending | 1 observed missing inputs |
| circuit-board | Native port pending | 1 observed missing inputs |
| city-symphony | Native port pending | 0 observed missing inputs |
| colored-pencil | Native port pending | 2 observed missing inputs |
| comic-history | Native port pending | 39 observed missing inputs |
| countdown | Native port pending | 8 observed missing inputs |
| crayon-book | Native port pending | 7 observed missing inputs |
| crayon-world | Native port pending | 1 observed missing inputs |
| dark-documentary | Native port pending | 3 observed missing inputs |
| dark-keynote | Native port pending | 3 observed missing inputs |
| data-physical | Native port pending | 8 observed missing inputs |
| dataviz | Native port pending | 4 observed missing inputs |
| desktop-flythrough | Native port pending | 4 observed missing inputs |
| double-exposure | Native port pending | 1 observed missing inputs |
| engraving | Native port pending | 3 observed missing inputs |
| firefly-pointillism | Native port pending | Python picture; explicit port required |
| flat-space-explainer | Native port pending | 2 observed missing inputs |
| flow-field | Native port pending | 5 observed missing inputs |
| game-show | Native port pending | 53 observed missing inputs |
| gilded-illumination | Native port pending | 5 observed missing inputs |
| glass-product | Native port pending | 1 observed missing inputs |
| halftone-dossier | Native port pending | 71 observed missing inputs |
| hardcore-info | Native port pending | 5 observed missing inputs |
| hd-2d | Native port pending | 5 observed missing inputs |
| hologram-hud | Native port pending | 5 observed missing inputs |
| impasto | Native port pending | 1 observed missing inputs |
| ink-wash | Native port pending | 1 observed missing inputs |
| instruction-manual | Native port pending | 2 observed missing inputs |
| ipad-sketch | Native port pending | 4 observed missing inputs |
| iso-infographic | Native port pending | 1 observed missing inputs |
| isometric-picture-book | Native port pending | 2 observed missing inputs |
| kino-montage | Native port pending | 1649 observed missing inputs |
| lidar-survey | Native port pending | 4 observed missing inputs |
| living-screencast | Native port pending | 1 observed missing inputs |
| lowpoly-island | Native port pending | 1 observed missing inputs |
| manga-panels | Native port pending | 19 observed missing inputs |
| map-explainer | Native port pending | 9 observed missing inputs |
| marker-paper | Native port pending | 1 observed missing inputs |
| memphis-diorama | Native Cinematic · four seasons | 5 observed missing inputs |
| microgame | Native port pending | 8 observed missing inputs |
| microscope | Native port pending | 9 observed missing inputs |
| midcentury-toon | Native port pending | 4 observed missing inputs |
| neon-tubes | Native port pending | 1 observed missing inputs |
| news-package | Native port pending | 2 observed missing inputs |
| newsreel | Native port pending | 1 observed missing inputs |
| one-bit-dither | Native port pending | 7 observed missing inputs |
| one-line | Native port pending | 1 observed missing inputs |
| oscilloscope-math | Native port pending | Python picture; explicit port required |
| paper-lantern | Native port pending | 2 observed missing inputs |
| paper-popup | Native port pending | 3 observed missing inputs |
| papercut-red | Native port pending | 1 observed missing inputs |
| pen-plotter | Native port pending | 1 observed missing inputs |
| pictogram-motion | Native port pending | 3 observed missing inputs |
| pip-simulation | Native port pending | 3 observed missing inputs |
| pixel-rpg | Native port pending | 0 observed missing inputs |
| pop-art | Native port pending | 3 observed missing inputs |
| precise-mechanism | Native port pending | 3 observed missing inputs |
| printed-long-take | Native port pending | 1 observed missing inputs |
| risograph | Native port pending | 2 observed missing inputs |
| rubber-hose | Native port pending | 1 observed missing inputs |
| satellite-briefing | Native port pending | 13 observed missing inputs |
| scifi-toon | Native port pending | 1 observed missing inputs |
| scratch-film | Native port pending | 1 observed missing inputs |
| security-xray | Native port pending | 1 observed missing inputs |
| shadow-puppet | Native port pending | 1 observed missing inputs |
| silent-film | Native port pending | 7 observed missing inputs |
| silhouette-rhythm | Native port pending | 4 observed missing inputs |
| silkscreen-poster | Native port pending | 3 observed missing inputs |
| sketchnote | Native port pending | 3 observed missing inputs |
| spreadsheet | Native port pending | 2 observed missing inputs |
| spy-titles | Native port pending | 2 observed missing inputs |
| stained-glass | Native port pending | 1 observed missing inputs |
| stick-explainer | Native port pending | 2 observed missing inputs |
| swiss-motion | Native port pending | 3 observed missing inputs |
| teardown | Native port pending | 5 observed missing inputs |
| telestrator | Native port pending | 6 observed missing inputs |
| text-flash-cuts | Native port pending | 3 observed missing inputs |
| thermal-camera | Native port pending | 2 observed missing inputs |
| tilt-shift | Native port pending | 1 observed missing inputs |
| transit-map | Native port pending | 2 observed missing inputs |
| ukiyoe | Native port pending | 1 observed missing inputs |
| urban-sketch | Native port pending | 2 observed missing inputs |
| vintage-collage | Native port pending | 64 observed missing inputs |
| visual-investigation | Native port pending | 4 observed missing inputs |
| watercolor | Native port pending | 1 observed missing inputs |
| white-model | Native port pending | 1 observed missing inputs |
| whiteboard | Native port pending | 1 observed missing inputs |
| woodcut | Native port pending | 1 observed missing inputs |
