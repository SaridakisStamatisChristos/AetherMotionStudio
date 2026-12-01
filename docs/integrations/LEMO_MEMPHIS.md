# Memphis Diorama: separated components and native scene

**Latest continuation (2026-12-01): native AetherFilm integration is now verified.** See [LEMO_SCENES.md](LEMO_SCENES.md) for the versioned film contract, latest 720-frame native movie, all-99 scene frontier and reproduction commands, and [LEMO_NATIVE_EVIDENCE.json](LEMO_NATIVE_EVIDENCE.json) for actual reports/hashes. The earlier separation and standalone preview evidence below remains historical evidence of that distinct checkpoint.

Owner continuation, 2026-12-01: explore the richer LEMO backgrounds, choose **Memphis Diorama**, then "seperate them" and request its video. The earlier Bauhaus sample is retained as a distinct limited adaptation; the owner wanted full scenic backgrounds, not another geometric slide.

Source remains pinned at `439b98af08b04400f8fd8a8dd19cd773c0c96532`. `lemo-lock.json` now optionally pins 109 source/credit/poster files across eight inspected richer demos. All sources are cached privately under ignored `node_modules/.cache/aether-lemo-opuscar`; no build scripts, npm installers or demo assets are executed by setup. Existing core setup remains 13 files; guides remain separately opt-in. Combined inspection setup is 322 files / 5,294,327 bytes. No dependency upgrade, second Three.js install, decoder, font or online voice service was added.

```powershell
node scripts/lemo-dependency.mjs setup --references --inspect-demos
node scripts/lemo-dependency.mjs check --references --inspect-demos
# Developer extraction, from the verified pinned cache; --check detects drift without writing:
node scripts/extract-lemo-memphis.mjs --check
```

## Separation boundary

The selected MIT code from the original `main.js`, `memphis.js` and `people.js` is separated into [src/visual/lemo-memphis](../../src/visual/lemo-memphis/). This is a selected source subset, not a copy of the upstream repository. Attribution, the MIT notice and source/output hashes are retained in LICENSE.txt and PROVENANCE.json. The extraction is reproducible with `scripts/extract-lemo-memphis.mjs`; it consumes verified source, never evals scene data, and emits static project modules.

| Component | Responsibility |
|---|---|
| `world.js` | Town, river, terrain, houses, fields, trees, water details, walkers, birds and weather geometry |
| `materials.js` | Original flat patterned shaders, seasonal palettes, halftone and night/window uniforms; isolated per world |
| `people.js`, `geometry.js` | Scoped distant-person helpers and mesh construction |
| `animation.js` | Original seasonal waves and motion; bounded time or 30/60-fps frame addressing |
| `camera.js` | Original camera path as sampled position/target/FOV data, plus a camera application helper |
| `post.js` | Outline/grain/frame passes and lighting; consumes the caller's renderer and restores host state on error |
| `index.js` | Scene-provider assembly, sampling and explicit lifetime management |

None creates a WebGL renderer, starts a page/server, accesses a clock/network, loads a model, starts narration or owns an encoder. The provider retains the full world: **5,649 objects, 5,364 meshes, 315,506 triangles, 4,287 unique geometries and 321 used materials**. Disposal is explicit and idempotent. Shared resources are released once; material/people caches are per scene, so a winter sample cannot contaminate another film. Sampling spring → winter → spring reproduces the initial state.

The host renderer still owns canvas size, colour/shadow configuration and lifetime. The reference scene is 1920x1080 with the source shadow setup and 2x post targets. Other output formats, quality tiers and device budgets are not yet qualified. At the separation checkpoint, registration inside `createThreeBackend`, profile negotiation, declarative film controls and Studio support were unimplemented. The subsequent native continuation implements those boundaries for Cinematic landscape only, as documented above. CPU Classic and GPU Standard defaults remain unchanged; Memphis has no CPU/Standard provider.

## Actual evidence

1. Original source was inspected using host Three.js **0.180.0** and Remotion's Chromium on the RTX/Vulkan route. Four stills at source seconds 5/15/25/35 rendered successfully. The original source probe used host font aliases for inspection; original CJK fonts were not installed, and typography is outside this check.
2. The separated provider rendered the same four world views with an injected host renderer. Each comparison against the original world crop measured mean absolute RGB difference **0.000361** / 255, PSNR **64.057 dB**. A repeated spring sample within the separated run was byte-identical. This is observed still parity on this device, not a general GPU byte-stability claim. Agent inspected the separated spring view.
3. Focused tests: 16 pass (10 dependency/cache tests, 6 component/provenance/lifetime tests). Full JavaScript suite: **708 tests, 707 pass, 1 existing Windows skip, 0 failures**. Extraction drift check passes. Legacy graph/geometry/detail2/Director digests remain `3d33fbaee198acad`, `14dec244d171dc56`, `e3f80439a292f21a`, `f5b5104977219fdf`. No default render or full matrix was run.
4. On the owner's request, a real **24-second motion preview** was encoded: `out/lemo-exploration/memphis-motion-preview/film.mp4`, **1280x720, 30 fps, 720 frames, H.264/AAC**. It uses the separated components on the RTX, sampling the source's 45-second visual cycle over 24 seconds. Four measured local Kokoro phrases and optional LEMO SFX were prepared once through the existing speech pipeline; captions are beside the film as `film.srt`. Exact frame count/duration/audio presence and full decode passed. No online narration or source demo voice track was used.

The motion preview is deliberately labelled **host Three.js + FFmpeg component preview**. It is not a native AetherFilm output, a completed Studio style, a dual-backend release pair or a performance benchmark. Its small verification harness is under ignored `out/`; it does not add a parallel production renderer or encoder to the app. Owner aesthetic/listening review is separate. The previous Bauhaus MP4 and all earlier failure records remain intact.

Local exploration gallery: `out/lemo-exploration/index.html`; eight original upstream posters are shown there. Source and separated still reports are under `out/lemo-exploration/memphis-{source,separated}-probe/`. Durable hashes and selected reports are in [LEMO_MEMPHIS_EVIDENCE.json](LEMO_MEMPHIS_EVIDENCE.json).

## Next unit

Native registration is complete for the explicit Cinematic/landscape provider. The wider library's next unmet gate is bounded local asset preparation followed by per-scene deterministic component extraction and native qualification; the exact frontier is in LEMO_SCENES.md/JSON. Owner review of the latest native Memphis film remains separate. No merge, tag or release is authorized.
