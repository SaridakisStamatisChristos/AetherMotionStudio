# GPU-12 step 1: Cinematic showcase films (2026-11-29)

Owner choices (2026-11-29, UI, options explained):
- scripts: "I draft, you approve", then "Approved as written";
- landscape versions: the explainer and the product film;
- long reliability film: about 3 minutes, **one run** ("just do one run"); for repeated jobs, see GPU-10's three long jobs in one browser (CAMPAIGN_B_PROTOCOL.md "GPU-10 benchmark": GPU memory 4646/4656/4656 MiB, RAM at rest flat);
- Standard twins: the dialogue film and the **product film**. The explainer's 3D visuals are GPU Cinematic only, so it cannot have a Standard twin.

Requests (fixture JSON, kept): `examples/gpu12-{sunset,workshop,tides,printer,long}.request.json`. Planned offline by the Director without hand edits. Test: `tests/gpu12-showcase.test.js`.

## Films and evidence

All films were rendered on `feature/gpu-12-showcase` with `AETHER_GL=vulkan` (WebGL renderer: ANGLE Vulkan, NVIDIA GeForce RTX 4060 Laptop, driver 566.07).

**Concurrency:** RP-06 stopped the first attempt at 2 tabs (3.1 GB of RAM free, about 2.3 GB needed). Every film was then rendered with the offered `AETHER_CONCURRENCY=1`.

**Checks:** every production printed PASS and has QUALITY errors 0. `frame_glitch` is clean on every film.

| Film | Kind | Format | Profile | Frames | Length | Render (1 tab) |
|---|---|---|---|---|---|---|
| gpu12-sunset | character dialogue (interview) | 9:16 | Cinematic | 1191 | 39.7 s | 174 s |
| gpu12-sunset (twin) | same script, timeline and audio (hashes exact) | 9:16 | GPU Standard | 1191 | 39.7 s | 190 s |
| gpu12-workshop | environment-led narrative (workshop room, night lights, no titles) | 9:16 | Cinematic | 1800 | 60 s | 223 s |
| gpu12-tides | scientific explainer (3D orbit and bars) | 9:16 | Cinematic | 983 | 32.8 s | 131 s |
| gpu12-tides-landscape | same | 16:9 | Cinematic | 983 | 32.8 s | 130 s |
| gpu12-printer | product / technical (mixed content) | 9:16 | Cinematic | 1122 | 37.4 s | 152 s |
| gpu12-printer (twin) | same script, timeline and audio (hashes exact) | 9:16 | GPU Standard | 1122 | 37.4 s | 164 s |
| gpu12-printer-landscape | same | 16:9 | Cinematic | 1122 | 37.4 s | 148 s |
| gpu12-long | long reliability case (tides, six 3D visuals) | 9:16 | Cinematic | 3129 | 104.3 s | 403 s |

Quality findings:
- gpu12-long: 1 warning, `CAPTION_READING_SPEED` (cue 10 at 18.8 characters per second; the limit is 18).
- Other "pass-with-findings" results are review notes only (for example `LOW_PROJECTED_MOTION` on the calm 3D shots).

**The long film is 104 s, not 3 minutes.** The request asks for 180 s, but dialogue-free speech films last as long as their measured speech (fit speech-v1, at most the requested length). The script speaks for 104 s. A true 3-minute case needs a longer script; it is recorded as an open item.

## Rubric (agent inspection of review stills; the owner decides artistic acceptance)

| Criterion | Agent notes |
|---|---|
| Composition | 9:16 framing keeps characters whole. variety-v1 gives a wide opening, push-ins and over-the-shoulder angles in sunset. In landscape, the 3D visuals sit centred. |
| Character identity | The same student and scientist in every sunset shot. The workshop and printer films use the catalog robot narrator. |
| Animation | Calm. The over-the-shoulder and side cameras drift slowly. The 3D visuals move continuously across cuts (GPU-09). |
| Lighting / materials | Cinematic adds depth of field, warmer light and PBR materials. The difference from Standard is clear in sunset and subtle in the printer film (dark backdrop). |
| Environment variety | lab-room (sunset), workshop at night, 3D explainer backdrops (laboratory / midnight). |
| Audio intelligibility | Kokoro speech with measured phrases. Not reviewed by ear: **owner audio review needed**. |
| Legibility | Captions are readable; 3D labels are readable in the tides film. |
| Continuity | One prop layout per film; the speech hashes are shared by the twins. |
| Defects | See findings below. |

Findings for the owner:
1. In mixed content mode, the visual-aid card repeats the spoken sentence, so it reads like a second caption box (existing DUAL-01 behaviour).
2. The workshop's last shot shows an astronaut (picked from the script's words).
3. Shot starts fade in from dark over 10 frames (known open item), so the review stills at cuts are dark.
4. The long film is 104 s (see above).

## Not yet done (GPU-12 step 2)

- Campaign A CPU/Standard regression gates and the Cinematic suite.
- Dependency, asset and licence inventory.
- Import and security checks; clean setup.
- User guide, profile capability matrix, quality presets, benchmark/replay docs, known limitations, release notes.
- The proposed tag `v2.0-gpu-cinematic`, only on the owner's word.
