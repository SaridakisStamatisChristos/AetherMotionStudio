# AetherMotion Studio v2.0: GPU Cinematic (Campaign B)

Status: **released as tag `v2.0-gpu-cinematic` → 56a1d94** (owner 2026-11-29, "Tag it now"). Artistic acceptance of the showcase films is still the owner's. No automatic publication, and no claim of commercial readiness.

v2.0 keeps everything in v1.2 and adds an opt-in third render profile, **GPU Cinematic**, on the same Three.js renderer. It adds realistic materials and light, soft rounded characters with measured mouths, real rooms, depth of field, 3D science visuals and varied calm camera shots.

CPU Classic and GPU Standard stay permanent, first-class backends. A film without `renderProfile` is planned and drawn exactly as v1.2 plans and draws it, apart from the owner-approved shared fixes listed under "Changes for every film".

## Quick start (user guide)
1. **Setup once:** follow [LOCAL_DEVELOPMENT.md](continuity/LOCAL_DEVELOPMENT.md): Node 22, a Python 3.11 venv, `python scripts/setup_models.py`. Setup also installs Rhubarb Lip Sync v1.14.0 (locked).
2. **Studio:** run `npm run studio:local`, then go to **Make a film**. Choose **GPU Cinematic** as the backend, then use **Generate & render film**. The Advanced view adds lighting, look switches, "Varied camera shots", "Soft contact shadows", quality and the budget limits. "5 · 3D visuals" adds orbits, molecules, surfaces, bars or networks to explainer films.
3. **Command line:** `node scripts/produce.mjs --request examples/gpu12-sunset.request.json --backend three`.
   - **Standard vs Cinematic from one speech preparation:** add `--compare standard`.
   - **Landscape:** add `--format landscape-v1` (films with a content mode).
4. **Graphics card (NVIDIA, opt-in):** set `$env:AETHER_GL='vulkan'` and check it with `nvidia-smi`. Without it, Three.js uses the software route (`swangle`). That is slow for Cinematic, so use Draft (below) on computers without a graphics card.
5. **Before every render**, the budget check (RP-06) compares the film's estimated GPU memory and RAM with this computer.
   - If the film won't fit, it **stops and offers choices**: fewer parallel tabs (`AETHER_CONCURRENCY=1`), Draft, or render anyway (`AETHER_BUDGET=override`).
   - The limits are adjustable: Studio Advanced, `AETHER_GPU_SHARE`, `AETHER_RAM_KEEP_GB`.

## Profile capability matrix
"Matched" means one speech preparation with shared hashes for the timeline, narration, mix and captions; the pixels differ by profile.

| Capability | CPU Classic | GPU Standard | GPU Cinematic | Field / default | Since |
|---|---|---|---|---|---|
| Everything in v1.2 (characters, dialogue, narrator, content modes, maths, charts, pictures, formats, themes, Studio, batches) | yes | yes | yes | — | v1.2 |
| Realistic materials (PBR) | — | — | yes | `cinematic.materials 'pbr-v1'` (default) | GPU-01 |
| Lighting presets and environment light (6 presets, auto by environment) | — | — | yes | `cinematic.lights` (`auto-v1` default) | GPU-02 |
| Procedural surface textures | — | — | yes | `cinematic.textures 'proc-v1'` (default; needs pbr-v1) | GPU-03 |
| Local GLB import (plain GLB, hardened) | yes | yes | yes | Foundry import | GPU-04 |
| Soft rounded hero characters (faces, hands, hair, outfits) | — | — | yes | `cinematic.characters 'soft-v1'` (default) | GPU-05 |
| Measured mouths (Rhubarb), puppet skeleton, breathing, gaze | yes | yes | yes | `speech.mouths 'rhubarb-v1'` (default for new films) | GPU-06 |
| Topic rooms (`topic-v4`), sightline-safe props, sparing solo shots | yes (`sets`; not render-checked on CPU) | yes (`sets`) | yes (default for dialogue) | `request.sets` | GPU-07 |
| Real depth of field | — | — | yes | `cinematic.post 'dof-v1'` (default) | GPU-08 |
| Soft contact shadows (GTAO) | — | — | opt-in | `cinematic.occlusion 'gtao-v1'` (off by default) | GPU-08 |
| 3D science and maths visuals (orbits, molecules, surfaces, bars, networks) | — | — | yes | `visuals[].scene3d` (`sci3d-v1`) | GPU-09 |
| Budget check before rendering (RP-06), Draft quality | yes | yes | yes | `AETHER_QUALITY=draft`, `--quality draft` | GPU-10 |
| Studio look controls, warnings while choosing, 3D-visual picker | — | — | yes | Studio | GPU-11 |
| Varied calm camera shots (wide opening, push-ins, side and over-the-shoulder, all checked) | — | — | yes | `cinematic.shots 'variety-v1'` (default) | GPU-11 |

An unsupported pairing (a Cinematic feature on CPU or Standard, or 3D visuals without Cinematic) **fails before rendering** with a coded diagnostic (RP-01…RP-06) and the user's choices. Nothing is stripped, switched or lowered silently.

## Quality presets
| Preset | What it draws | When |
|---|---|---|
| **Full** (default) | The film exactly as authored. | Any computer with a graphics card. |
| **Draft** (`draft-v1`) | The same story (rounded characters, rooms, 3D visuals, camera, captions and sound) without the expensive looks: no PBR materials, no textures, no Cinematic light rig, no depth of field, no soft shadows. Declared in the output name, report and log. | Computers without a graphics card. On software GL it costs about 0.39 s per frame instead of 1.95 s (reference laptop). |

## Benchmarks and replay
- **Benchmarks (×3, reference laptop: RTX 4060 Laptop 8 GB, Ryzen 9 7845HX, 15.2 GB RAM).** Full table: [CAMPAIGN_B_PROTOCOL.md](continuity/CAMPAIGN_B_PROTOCOL.md) "GPU-10 benchmark", for a 44 s film at 8 tabs:
  - GPU Standard 44.3 s;
  - Cinematic 46.0 s;
  - Cinematic + soft shadows 56.5 s;
  - long 106 s Cinematic film 108.7 s;
  - peak GPU memory 1.5 / 4.4 / 4.9 / 4.7 GB;
  - three long jobs in one browser left memory flat (no leak).
- **Replay a benchmark:** `node scripts/perf-bench.mjs` (see the protocol for `--variant occlusion|draft`), and `produce.mjs --compare standard` for matched pairs.
- **Showcase films (GPU-12):** listed in [GPU12_SHOWCASE.md](continuity/GPU12_SHOWCASE.md), from the requests `examples/gpu12-*.request.json`.

## Qualification (GPU-12)
**Automated:**
- JS tests: 684, with 0 fail and 1 Windows-only skip.
- Python: 77 OK.
- Legacy digests identical to v1.2: graph 3d33fbaee198acad, geometry 14dec244d171dc56, detail2 e3f80439a292f21a. Director digest f5b5104977219fdf.
- CI runs the test job on every PR.

**Campaign A regression films (CPU Classic and GPU Standard on software GL, both from one speech preparation):**

| Film | Result |
|---|---|
| reg-harbour06 | PASS, QUALITY errors 0. Shared speech, timeline and captions **equal DUAL-06 exactly** (mix.wav 2b1a46fd843a58b2, timeline.json ce5b897b293c5ec1, captions.srt 9c9806d7699af7fe). The Director plan is **identical** to v1.2. For the same scene, the CPU renderer draws **byte-identical** stills to v1.2 code (2 frames). The new CPU film hash 257af7721bc17895 is **byte-reproducible** (two runs). The only change from DUAL-06 is the GPU-06 default `speech.mouths 'rhubarb-v1'`. That setting changes only the mouth timing in the scene (speech.mouths and timeline.visemes); a re-render with an explicit v1.2 speech block was not comparable (it changes the length fitting) and is not used as evidence. |
| reg-narrator07 | PASS, QUALITY errors 0, shared hashes exact. The plan differs from v1.2 only by FIX-NR (owner-approved): group or single framing instead of a single subject, larger set pieces, no lower-third caption overlay. So the film is intentionally not byte-identical to DUAL-07. |

**Cinematic suite:** the GPU-01…GPU-11 films (each recorded in [CAMPAIGN_B.md](continuity/CAMPAIGN_B.md)), the GPU-11 exit renders on all three profiles, and the GPU-12 showcase (9 renders, all PASS, QUALITY errors 0, frame_glitch clean).

**Clean setup:** a fresh clone of the release branch, `npm ci` from the lock file (265 packages, 11 s, from the local npm cache), then `npm test`: 684 tests, 0 fail, 1 Windows skip. Python setup was not rebuilt; the existing venv was used, and models are verified by SHA-256 at every production.

**Inventory:** [INVENTORY_2_0.md](INVENTORY_2_0.md). One new dependency in Campaign B (Rhubarb Lip Sync, approved). The licence notes the owner should know about are Remotion's licence terms and the GPL speech helpers (phonemizer, espeak-ng); both were unchanged since v1.2.

**Import and security:** GLB import hardening (GPU-04, 22 hostile-case tests) and the Studio server tests run in `npm test`.

## Changes for every film (owner-approved shared fixes; CPU and Standard films re-rendered today differ from v1.2 files)
- **FIX-RS:** no stale frames; bloom drawn without the Chrome canvas filter (polished films: at most 3 levels on about 1 % of pixels).
- **FIX-NR:** narrator films have no extra caption box, and subjects are framed large and never cut.
- **GPU-06:** measured mouths (Rhubarb) are the default for new speech films.
- **GPU-07/08:** sparing solo shots; no idle body lean; conversational hand gestures in hero films.

Old film files are untouched, and the tag `v1.2-dual-backend-final` is unchanged.

## Known limitations
- **GPU pixels are not byte-stable** from run to run on `vulkan` (visually identical). CPU and software GL are byte-stable.
- **Only one reference machine was measured:** NVIDIA RTX 4060 Laptop on Windows 11. AMD and Intel GPUs and macOS are unverified (warning path, never a silent switch).
- **Low free RAM forces fewer tabs.** With about 3 GB free, RP-06 offers 1–2 tabs. All GPU-12 films were rendered with 1 tab: 130–223 s for 33–60 s films, and 403 s for the 104 s film.
- **Speech films last as long as their speech.** The 180 s long-film request produced 104 s.
- **Mixed content mode:** the visual-aid card can repeat the spoken sentence.
- **Shot starts fade in from dark** over 10 frames.
- **Network 3D labels** sit close together.
- **Rooms with tall props on both sides** get fewer angled shots (push-ins instead).
- **Director props come from the script's words**, so an odd prop is possible (an astronaut in the workshop film).
- **Long-film Chrome memory grows inside Remotion's render path** and is released per job; budget-v2 covers it.
- **Cinematic on software GL is about 6× slower** than Standard; use Draft.

## Owner decisions still open
- Artistic acceptance of the showcase films (rubric in GPU12_SHOWCASE.md), and an audio review by ear.
- The tag `v2.0-gpu-cinematic` on the merged commit.
