# LEMO OpusCar: optional local toolkit and first style

Current successor: [all 99 Studio/AetherFilm adapter connections](LEMO_CONNECTED.md), with [explicit local-input and verification status](LEMO_ADAPTERS.json). The original toolkit/Bauhaus evidence below remains historical; the later checkpoint does not certify 99 complete films.

**2026-12-01 continuation:** after the owner requested richer scenery and chose Memphis Diorama, the real world/materials/animation/camera/post components were separated and checked against original source stills. A 24-second local-Kokoro motion preview is available. See [Memphis separation and preview](LEMO_MEMPHIS.md) for its exact scope; it is not yet registered in AetherFilm or Studio. The pin now also offers `--inspect-demos` for eight sparse source snapshots.

Owner-authorized 2026-12-01: inspect and pin the repository, test both visuals and sound effects, use it privately, keep narration on local Kokoro, and adapt one style into a real video. Base: main `43573eb` (PR #95 already merged; main CI run `46281439917` passed). Work: `feature/lemo-opuscar-integration`. No merge, tag, release, dependency downgrade or automatic CI render.

## Decision and dependency synchronization

Usable as a selectively installed toolkit and private style reference library. It is not a Remotion scene package: its 99 styles are guides plus independently coded demo films. AetherMotion continues to compile bounded declarative scene data and use its existing native renderers.

[lemo-lock.json](../../lemo-lock.json) pins [the requested fork at `439b98af08b04400f8fd8a8dd19cd773c0c96532`](https://github.com/SaridakisStamatisChristos/lemo-opuscar/tree/439b98af08b04400f8fd8a8dd19cd773c0c96532). Every installed file has an exact Git blob identity and byte count. The optional installer fetches 13 selected code/metadata/licence files (60,909 bytes), or 213 files including all 99 style metadata/guide pairs and two directing guides (1,544,974 bytes total). Files live in ignored `node_modules/.cache/aether-lemo-opuscar`. It does not clone the full upstream repository, execute its setup, run npm lifecycle scripts, or fetch demo assets/models. After installation, checks and use are offline. `npm ci` can remove the cache; rerun the explicit installer afterward.

| Component | Upstream | AetherMotion integration |
|---|---|---|
| Three.js | lock resolves 0.170.0 | Existing exact 0.180.0; selected post code tested against it; one installed Three.js tree |
| Browser | playwright-core 1.63.0 | Existing Remotion Chromium; no additional browser package |
| Procedural audio | numpy/scipy unpinned | Existing numpy 2.2.6, scipy 1.15.3, soundfile 0.14.0; exact installed versions checked |
| Narration | local Kokoro and optional online voice tools | Existing pinned local Kokoro pipeline/models; no upstream voice tracks or online voice service |
| Other Python tiers | soxr, pillow, fonttools, numba, librosa, Whisper, etc. | Outside the selected code paths; not installed |

The upstream package metadata stays byte-identical as provenance. The source cache is outside npm's installed package tree, so its unused Three.js range cannot mark the host dependency invalid. `lemo:check` rejects host pin drift, altered source, missing files and a nested dependency tree. Upstream code is MIT; guides and demo media have separate terms recorded in the pinned LICENSE and REUSE.toml. The owner intends private local use. No bundled demo assets or licence change to AetherMotion is implied.

## Reproduce the setup and compatibility probes

```powershell
npm run lemo:setup
# Optional private reference library; direct node avoids npm/PowerShell swallowing flag arguments:
node scripts/lemo-dependency.mjs setup --references
node scripts/lemo-dependency.mjs check --references
npm run lemo:styles
.venv/Scripts/python.exe scripts/lemo_sfx.py --effect all --out out/lemo-sfx-new
$env:AETHER_GL = 'vulkan'  # optional, measured RTX route on the reference laptop
node scripts/lemo-visual-smoke.mjs lemo-visual-new
```

The browser probe is a standalone compatibility test, not an AetherFilm qualification. It checks Canvas helpers, host Three.js, LEMO depth of field/bloom, GTAO and CRT. On the reference RTX 4060 Laptop (driver 566.07, Node 22.17.0), both Vulkan and software swangle passed: five panels advanced at frame 30, repeated frame 0 matched within each run, no blank panels, lost contexts or GL errors. GPU pixel byte stability is not guaranteed generally. All 14 fixed-parameter procedural effects produced valid 48 kHz mono WAVs; repeated requests are independent of prior RNG calls. Audio was structurally checked; owner listening review remains separate.

## First adaptation: Bauhaus Shapes

Film: [examples/lemo01-bauhaus-area.json](../../examples/lemo01-bauhaus-area.json). New opt-in composition theme `lemo-bauhaus-v1`, adapted from the pinned `styles/bauhaus-shapes/STYLE.md`. Uses matte light paper, a deterministic construction grid, opaque geometric ink and bare Inter text. Supports title/label/counter, circles, squares and arrows. This is the first bounded adaptation, not every technique from the guide or all 99 styles exposed in Studio.

The same **compose-v2 shared 2D overlay path** draws the picture after the native CPU or Three world pass. It is intentionally a flat composition; its appearance is not evidence of GPU-specific geometry or speed. The validator requires full composition region, no world assets/effects/layers/3D visuals, and titles `none`, so an opaque page cannot silently hide an authored world scene. Other composition themes and accepted films retain their rendering paths.

For geometric quantities, a shape may carry `quantity: {from, to, reference}`. Quantities are positive bounded numbers; reference must cover both endpoints. Area is interpolated, and radius/half-width is derived using a square root. Shapes compared within one composition must share reference, shape and scale-box dimensions. The demo compares areas 1 and 2 exactly; its displayed radius multiplier is rounded to three decimal places. Labels and factual claims remain authored data.

Speech cues may opt into the closed `lemo-<effect>` allowlist (14 effects, matching the CLI). Source/version checks happen before synthesis; the shared speech mixer generates full effects at measured anchors and records source hashes/dependency versions in `speech-report.json`. An effect that cannot fit its shot is refused rather than truncated. Historical `tick`, `chime`, `whoosh` synthesis is unchanged. No Studio default changes.

## Native video evidence

Final production: `out/lemo01-area-r3-production/production.json` **succeeded**. CPU: `out/lemo01-area-r3-cpu-original/film.mp4`. GPU Standard: `out/lemo01-area-r3-three-original/film.mp4`. Each is 1080x1920, H.264/AAC, exactly 630 frames / 21 seconds. Narration prepared once; two native renders share exact measured timeline, narration PCM, mix and caption hashes. Full decode and independent speech/audio checks passed. Both quality reports: 0 errors, 0 warnings; intentional typography/low-motion review findings remain. Both frame_glitch scans: clean, 630 frames. Agent inspected the final shot stills; owner aesthetic/listening review is separate.

The shared-2D comparison is explicitly declared and narrowly restricted to validated opaque Bauhaus compositions. It checks native backend provenance, exact shared inputs and decoded picture parity. Legacy 3D/profile comparison assertions, including meaningful backend picture differences and encoded-film hash difference, remain in their original modes and are covered by negative tests. The new comparison does not call an overlay-only film a 3D fidelity comparison.

Rendering used one tab and process-local `AETHER_BUDGET=override` after RP-06 stopped the initial attempt (about 2 GB free RAM). No system setting changed. This is a functional demo, not a performance benchmark or full matrix qualification.

Recovery record: r1 stopped before preparation/render on RP-06. r2 produced and decoded both movies but retained two caption-reading warnings and failed the legacy "backend difference" comparison because the shared flat picture matched. r3 enabled the existing readable-caption timing and the explicit shared-2D mode; its full pair succeeded. Earlier failed evidence is retained; no failure report was overwritten. No further render is needed for review.

See [LEMO_OPUSCAR_EVIDENCE.json](LEMO_OPUSCAR_EVIDENCE.json) for durable hashes and test totals. Routine CI remains test-only; the optional upstream downloads and native probes are explicit local commands. Existing graph, geometry, detail2 and Director digests remain `3d33fbaee198acad`, `14dec244d171dc56`, `e3f80439a292f21a`, `f5b5104977219fdf` (exclude the new `lemo` fixtures alongside the historical exclusions).
