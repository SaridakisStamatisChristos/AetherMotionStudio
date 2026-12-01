# LEMO scene connections — 2026-12-01

All **99 styles now have compiled picture adapters**, a finite Studio selector and the shared AetherFilm connection. This is an adapter milestone, **not acceptance of 99 complete films**. There are 51 Canvas styles using the declared shared 2D picture path on CPU Classic / GPU Standard, and 48 GPU styles (26 Three, 22 raw WebGL) requiring GPU Cinematic. The host renderer, Remotion composition, local Kokoro preparation, mixer and encoder remain the production pipeline.

The owner removed the video-batch requirement: no 99-film batch and no combined video. This continuation produced component inspection frames and two native AetherFilm stills, **no new videos**. The previously verified 24-second native Memphis film remains available at `out/lemo02-native-r2-cinematicv1-original/film.mp4`.

## Availability and required inputs

The checked-in [adapter inventory](LEMO_ADAPTERS.json) is authoritative for this checkpoint. **76 styles have no currently known missing input; 23 have known missing local media/data.** This is a conservative static inventory plus retained observations, not exhaustive runtime qualification. Computed file paths, full-film resource usage, all frame times and aesthetic quality remain unverified outside the representative evidence below. Studio labels this distinction and reports missing inputs before loading the provider. CLI preparation checks packs before spending time synthesizing narration.

In particular, the upstream repository does not contain Manga Panels' original illustrations or Comic History's original puppet sheets. Those need properly bound local artwork; source permissions cannot replace absent files. City Symphony needs locally prepared footage clips and photographs. LiDAR, terrain, microscopy, archive and other media styles need their stated source preparation. These are **connected adapters awaiting inputs**, not silently substituted posters or claimed working videos.

Select **LEMO scenes** in local Studio, choose a style and source interval, then **Load scene**. The project remains editable: narration, voice and source time range use ordinary validated scene data. Nothing is rendered automatically. Art Deco is the initial choice inside this optional picker; the ordinary Director/default project is unchanged. Examples: [Art Deco](../../examples/lemo03-art-deco-source.json), [Lowpoly Island](../../examples/lemo04-lowpoly-source.json). Existing native Memphis `lemo.version: 1` is preserved; the new packs use `version: 2`.

## Reproducible local preparation

The upstream pin stays `439b98af08b04400f8fd8a8dd19cd773c0c96532`. Host Three stays 0.180.0, Remotion 4.0.546, React 19.2.0 and TypeScript 5.9.3. Compilation uses the existing package-lock-pinned esbuild 0.28.1; another compiler version is refused. No second Three, Playwright, paid voice API or Manim runtime is installed. Optional geometry/image preparation adds **Pillow 13.0.0** in `requirements-lemo.txt`; the existing NumPy/SciPy/Kokoro environment is reused.

```powershell
npm run lemo:setup
npm run lemo:scenes -- setup
.venv/Scripts/python.exe -m pip install -r requirements-lemo.txt
# Restore byte-pinned downloaded inputs; reports generated/local inputs needing preparation.
npm run lemo:assets -- restore
# Only if preparing a new font set rather than restoring the existing pins:
npm run lemo:fonts -- prepare
node scripts/lemo-stock-assets.mjs
npm run lemo:ports -- prepare firefly-pointillism
npm run lemo:ports -- prepare city-symphony
npm run lemo:build -- all
npm run lemo:assets -- status
npm run studio:local
```

Use the existing project venv. The asset/geometry commands are explicit developer tools, **never HTTP actions**. They never run upstream build hooks, online TTS, music downloaders or movie renderers. Only the reviewed source model functions / declarative City shot-list functions are evaluated for preparation. Repeated preparation checks immutable hashes. Generated float samples can vary across numeric platforms; a pin conflict stops preparation rather than silently changing the asset. A prepared content-addressed cache can be copied to another machine and verified against the lock.

Assets live in ignored `node_modules/.cache/aether-lemo-runtime/blobs/<sha256>`. Packs live in ignored `public/lemo/<source-pin>/`; binary payloads are shared by hash. They are optional local dependencies, not upstream repository vendoring. `lemo-runtime-lock.json` retains exact sizes, hashes, licences and source URL/recipe; [input lock](../../lemo-inputs-lock.json) retains known logical requirements; `lemo-packs-lock.json` and the generated finite core registry retain manifest/module identity. Compilation verifies the pinned sparse source first and emits checkout-independent addon module names. New inputs require an explicit rebuild and Studio restart/reload.

## Binding unavailable media

`npm run lemo:assets -- status <style>` lists the known missing paths. Asset preparation references, facts and CREDITS remain in the pinned source inventory [LEMO_SCENES.json](LEMO_SCENES.json). For owner-supplied prepared pictures/data, create a local binding file:

```json
{
  "version": 1,
  "files": [
    {
      "logical": "styles/manga-panels/demo/img/hero.png",
      "file": "C:/local-art/hero.png",
      "licence": "owner-created artwork",
      "credits": "Your artwork credit"
    }
  ]
}
```

```powershell
npm run lemo:assets -- bind manga-panels C:/local-art/bindings.json
npm run lemo:build -- manga-panels
```

Bindings are local files only, 64 MiB per file / 128 MiB per batch, confined to the selected style's logical namespace. They cannot overwrite an existing content pin. Files and licences are explicit; no shell, arbitrary remote URL, executable code or credentials enter scene JSON. Imported images must suit the original scene layout/rig; a binding alone does not certify their visual quality. For changed art, use a separately reviewed asset revision rather than mutating immutable pins.

City Symphony has a dedicated importer:

```powershell
# Local directory containing author-prepared work/clips/<clip-id>.mp4 and raw/<photo-id>.jpg.
# AETHER_FFMPEG points to the existing FFmpeg binary. No film is encoded.
node scripts/lemo-city-assets.mjs C:/prepared-city-demo
npm run lemo:build -- city-symphony
```

This decodes bounded, exact-count frame banks from already prepared footage clips, carries each source's original credit and validates all clip/photo bindings. It imports no source narration or score. Missing clips fail explicitly. Asset-frame extraction is separate from native film rendering.

## Runtime and fidelity boundaries

Scene data selects only a finite ID and bounded `from`/`to`; it cannot contain source code, CSS, URLs, paths or renderer commands. Packs are hash-checked before import. Asset bytes are checked and the runtime refuses network, workers, timers and asset I/O during draw. Preparation is serialized; each exact prepared time is required by draw. Switching scenes disposes geometry/materials/textures/fonts/timers, frame bitmaps and host-state changes. Canvas display state is reset before each frame; colour management is scoped. A bounded byte cache prevents the particle geometry bank accumulating through the film. Studio permits verified Blob modules/images and trusted isolated source CSS while keeping network connections same-origin and eval disabled.

The 96 browser pictures are compiled isolated components using the host Three namespace/addons, or the host raw GL context. Their Canvas/SVG/DOM picture layers are composited through an explicitly declared shared 2D path; they are not browser iframes or another encoder. Unsupported GPU-on-CPU/Standard, aspect, Draft or competing graph/world fields fail precisely. Source checks remain separate from visual acceptance. Legacy geometry/profile/catalogue/Director digests are unchanged.

The three Python pictures have native algorithm/data adapters:

- **Firefly Pointillism:** all 18,822 points from the source analytic model, lossless float32 geometry sampled at the original 60 Hz with boundary-overlapping gzip chunks; frame preparation loads a chunk outside draw. Native Canvas rasterization uses a finite colour/glow palette. This preserves point geometry/story timing, **not pixel parity** with the Python Gaussian-pyramid/exposure/shutter/grain/subtitle renderer. No Python image/movie rendering occurs.
- **Oscilloscope Math:** source Fourier coefficients, 400 odd harmonics through 799, birth gates, frozen-signal semantics, epicycle tips and camera are checked against bounded Python-source reference values. Native Canvas phosphor/HUD is a versioned visual adaptation; Manim typography/post and original soundtrack are not reproduced. Reading/factual/aesthetic acceptance is separate.
- **City Symphony:** source shot/clip/grid/split/flicker/reverse-flash order and exact frame addressing, photograph crop and opening zoom are connected to local footage banks. Native Canvas grade is explicitly different from the source Python LUT/bloom renderer; source motion-compensated preparation, tracked trails, original text treatments and soundtrack are not certified parity. Full picture inspection awaits real footage. It is not marked input-ready.

These are opt-in adapters. They do not change accepted original films or introduce GPU fallback. Existing native Memphis remains the richer, separately qualified canonical film.

## Evidence

- All 99 adapters compile; source dependency verifies 2,711 files / 26,274,361 bytes. Static compiler emits 51 Canvas / 26 Three / 22 raw WebGL packs.
- Local JS: **729 tests, 728 passed, one existing Windows skip** (`out/lemo-all-tests-r3.log`); Python: **88 passed**; Python syntax, nine-pair protocol planning and pip dependency checks pass. Focused hostile input/path/hash/asset/HTTP tests are cache-independent and run in routine CI. Fourier reference parity and City frame-bank/addressing negatives pass.
- Native **AetherFilm stills**, Art Deco / Lowpoly Island at frame 90: `out/lemo-connected-stills-r1/report.json`. Agent inspected actual bellboy/staircase and island/house pictures. The first harness attempt failed because its synthetic timeline omitted a narration segment; repaired harness uses an explicitly synthetic one-sample segment and stages an existing immutable audio fixture. **No speech/audio qualification or video encoding is claimed by this still test.** Initial error log retained.
- Actual headless Studio UI: 99 choices, Art Deco selected/loaded, real preview frame, no browser errors after the CSP repair; `out/lemo-studio-connection-r1/report.json`. First blocked-CSP attempt retained separately. No save or render job was launched.
- Component frames: Art Deco, Pixel RPG, Bauhaus, Whiteboard, Flat Space SVG, ASCII CRT, Lowpoly Island, Firefly, Oscilloscope and Woodcut. The native ports have visible changing frames; Firefly's repeated frame is byte-identical. Bauhaus repeat was repaired with Canvas state reset. Whiteboard, Flat Space and Oscilloscope still have repeat-pixel differences; Oscilloscope measured MAE 0.0008408/255, max 17, one-pixel vertical region. Deterministic mathematical state is tested; **not all source pixels are certified frame-order independent**. See local probe reports, not a fictional 99-scene render pass.
- Woodcut's first component probe had no browser errors but all-black pictures; agent inspection rejected it. The offscreen-GPU-to-2D copy now resolves to the same host renderer canvas, and r2 shows the real, changing bell-founder picture with a byte-identical repeat. The probe now rejects all-black sample sets. The rejected r1 is retained, not counted as success.
- Legacy digests: graph `3d33fbaee198acad`, geometry `14dec244d171dc56`, detail2 `e3f80439a292f21a`, Director `f5b5104977219fdf`. Previous 12/12 native original/polished Canvas/Standard still comparisons remain historical evidence; they were not rerendered as a new full matrix here.

Owner review remains separate. No all-style runtime pass, full matched matrix, new native video batch, merge, tag or release is implied. Routine CI stays test-only.
