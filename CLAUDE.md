# Claude Code — AetherMotion Studio

Follow [AGENTS.md](AGENTS.md). Keep development forward-only (FODP v1.0, [docs/continuity/](docs/continuity/README.md)) and preserve canonical decisions.

## Active campaign
**Campaign B — GPU-First Cinematic Expansion** (owner directive 2026-11-27).
- Requirements: [CAMPAIGN_B_DIRECTIVE.md](docs/continuity/CAMPAIGN_B_DIRECTIVE.md) (verbatim). Status, FOD plan, decisions and evidence: [CAMPAIGN_B.md](docs/continuity/CAMPAIGN_B.md). Protocol and budgets: [CAMPAIGN_B_PROTOCOL.md](docs/continuity/CAMPAIGN_B_PROTOCOL.md).
- Milestones GPU-00 … GPU-12 run strictly in order.
- **Merged so far (2026-11-28):**
  - GPU-00: [ADR-001](docs/adr/ADR-001-render-profiles.md) is Accepted, so the profiles CPU Classic, GPU Standard and opt-in GPU Cinematic (`renderProfile: 'cinematic-v1'`) are in force;
  - GPU-01: pbr-v1 materials; GPU-02: env-light-v1 lighting; GPU-03: proc-texture-v1 procedural textures; GPU-04: GLB import verified and hardened;
  - two shared-pipeline fixes, FIX-RS (stale frames, striped bloom) and FIX-NR (no caption boxes, large narrator framing);
  - GPU-05 (#76): engine-made hero characters, `cinematic.characters: 'soft-v1'` (soft rounded) and hero detail 4 (faces, lean bodies, hands, shoes, hair, outfits);
  - GPU-06 (#77, #78): measured mouths with **Rhubarb Lip Sync** (a standard dependency installed by setup; `speech.mouths: 'rhubarb-v1'` is the default) and a puppet skeleton (IK elbows and knees), breathing, eye gaze and light expressions;
  - GPU-07 (#79): sets `topic-v4` rooms for Cinematic dialogue films (classroom, workshop and hall added; one sightline-safe prop layout per film; own wall and floor per room) and sparing solo shots for all dialogue films.
  - GPU-08 (#81, #82): real depth of field `cinematic.post: 'dof-v1'` (Cinematic default, three's own EffectComposer); opt-in soft shadows `cinematic.occlusion: 'gtao-v1'` (Studio Advanced tick, off by default; GPU Cinematic in the Studio backend list); no idle body lean, conversational hand gestures in hero films;
  - GPU-09 (#83): 3D science and maths visuals `scene3d` (`sci3d-v1`: orbits, molecules, surfaces, bars, networks; Cinematic only), Director `visuals[].scene3d` with `through`; every shot of such a film shows a 3D visual, continuous across cuts;
  - GPU-10 steps 1–2 (#84, #85): RP-06 pre-render budget check (stop and ask; 75 % GPU memory, free RAM − 1 GB; adjustable) and Draft quality (`AETHER_QUALITY=draft`, `--quality draft`, Studio Quality) for computers without a graphics card.
- GPU-10 complete (step 3 PR #87 → ae6ac9c: ×3 benchmark, budget-v2 RAM with film length; no LODs).
- **GPU-11 (owner plan 2026-11-29):** step 1 Advanced Cinematic look controls + warnings while choosing (merged #88); step 2 a simple 3D-visual picker in "Make a film" (merged #89, with one-visual-per-shot and the Studio preview profile repair); memory audit 2026-11-29: no leak in our renderer (CAMPAIGN_B_PROTOCOL.md "Memory audit"); step 3 varied calm shots for **Cinematic films only** (`cinematic.shots: 'variety-v1'`, the Cinematic default, Studio tick "Varied camera shots"; **PR #91 open**, includes the GPU-11 exit renders on all three profiles). GPU-11 merged #91 (main 7682da1). GPU-12 step 1 (showcase films, docs/continuity/GPU12_SHOWCASE.md) merged #92 (main caa69d7). GPU-12 step 2 (qualification, docs/RELEASE_2_0.md, docs/INVENTORY_2_0.md) merged #93. **Campaign B is complete and tagged `v2.0-gpu-cinematic` → 56a1d94** (owner 2026-11-29). Never move, delete or rewrite that tag. No authorized unit is active: ask the owner for the next one. Old drafts #2–#12 closed 2026-11-28.
- **Campaign A is complete and tagged** (`v1.2-dual-backend-final` → 2cb82ef; [RELEASE_1_2.md](docs/RELEASE_1_2.md); tracker [CAMPAIGN_A.md](docs/continuity/CAMPAIGN_A.md)). Never move, delete or rewrite that tag. Its CPU and Standard behaviour is the regression baseline for everything in Campaign B.

## Mandatory session bootstrap ("fod continue" / FOD RESUME)
1. Run `git status --short --branch`, `git rev-parse HEAD`, `git fetch`, `gh pr list --state open`, `git tag --list`. Never discard or overwrite user changes. Reconcile any stale handoff text with the actual Git state.
2. Read, in this order:
   - [AGENTS.md](AGENTS.md) (binding engineering rules);
   - [CURRENT_STATE.md](docs/continuity/CURRENT_STATE.md) (canon);
   - [HANDOFF.md](docs/continuity/HANDOFF.md) (latest checkpoint and the next action);
   - [CAMPAIGN_B.md](docs/continuity/CAMPAIGN_B.md) (milestone status, binding rules, reuse map, the plan of the active milestone);
   - the directive section of the active milestone only.
   - Use [LOCAL_DEVELOPMENT.md](docs/continuity/LOCAL_DEVELOPMENT.md) for setup and [NEXT_UNITS.md](docs/continuity/NEXT_UNITS.md) for the roadmap index. Open CAMPAIGN_A.md only for a concrete Campaign A fact (evidence, baseline values).
   - Read only the current task's source, tests and their actual dependencies. Read the full [FODP specification](docs/continuity/FODP_PROTOCOL.md) when needed; its invariants below apply on every session.
3. Canon is authoritative; context compression must not discard binding canonical facts. Check source code and verified evidence when a conflict or dependency arises. Earlier historical docs describe their own milestones, not current CI policy. The latest user-authorized policy in CURRENT_STATE and DUAL_BACKEND_POLICY governs routine CI.
4. Report Active unit | prior verified checkpoint | state loaded | blockers | next action. Then execute HANDOFF "Next action": the earliest unfinished authorized milestone. With no authorized task, do bootstrap and baseline only; no speculative feature rewrite.
5. Do not reread historical PRs, artifacts, old chats, files or logs. A concrete failing test, contract, contradiction or the user's explicit request justifies a targeted lookup. Record the reason and the resulting canonical correction. Never assume missing history.

## Binding engineering and workflow rules
- **Backends and profiles:**
  - CPU Canvas (CPU Classic) and native Three.js (GPU Standard) are permanent first-class backends for every shared feature.
  - Campaign B adds an opt-in, versioned **GPU Cinematic** profile on the same Three.js renderer, only under the approved ADR.
  - Preserve all examples, IDs, profiles, contracts and prior accepted evidence.
  - No silent fallback, no silent LOD or quality change, no silent renderer switch: an unsupported profile/backend pairing fails in preflight with a precise diagnostic and explicit user choices.
  - Keep frame-addressed state deterministic and local-first. Never claim byte-identical GPU pixels: the RTX route is visually but not byte-stable.
- Core functionality first. No unsolicited auth, SaaS, telemetry, infrastructure, license change, dependency migration or renderer rewrite. No mandatory paid API. Respect local/opt-in providers. No new dependency, decoder, model or external asset without the owner's approval and a recorded licence.
- Automatic GitHub CI is TEST ONLY: JS/Python tests, Python syntax and the frozen protocol plan. No automatic video jobs; manual native suites only with explicit authorization. A green quick CI is not full render qualification.
- Local rendering:
  - First inspect the machine, tool versions, GPU, drivers, models and dependency setup.
  - The default Three GL is swangle. The owner's RTX route is opt-in `AETHER_GL=vulkan` (verify with nvidia-smi; record the WebGL renderer string).
  - Do not change system configuration or install global packages without permission; avoid the full matrix during bootstrap.
- For matched performance/visual comparisons prepare speech exactly once; share the measured timeline, narration PCM, mix and caption sidecars, and verify hashes (`produce.mjs --backend three --compare standard` for Standard vs Cinematic). **Benchmarks (perf-bench ×3) only at the budget milestones GPU-10 and GPU-12 or on the owner's request** (owner 2026-11-28: "timed turns only at the milestones … we need fast implementations"). Every other unit gets tests, the quality checks (frame_glitch, stale scan) and one render. Preserve original gates; do not weaken tests or edit historical evidence to make results green.
- No claim of tests passed, CI green, render succeeded, GPU use, merged, released or user approval unless observed. Verify the actual source revision and media; keep structural evidence, agent inspection, human visual review, audio review and performance claims separate.
- Work on one authorized unit at a time. Implement minimal coherent changes, add tests including negatives, verify actual results and preserve old evidence. Keep generated media/models, dependencies, secrets and machine-specific data out of Git. New behaviour is opt-in or versioned until the owner promotes it; accepted films stay unchanged.
- Git: one branch per unit, always from main, never stacked. Push and open a PR (the owner allows pushes). **Merge only on the owner's explicit word, after the PR CI test job passes.** Docs-only `chore/…` branches get no CI by design. No tags or releases without the owner's word. No automatic changes to GitHub Actions policies.

## Owner working agreement (summary; full text in HANDOFF.md)
The owner types only "fod continue" and delegates whole units.
- **Reports:** plain language with short tables. Say "clicked through in a headless browser" for agent UI tests.
- **When to stop:** only for direction-changing or risky actions: new dependencies, defaults, deletions, system settings, licences, merge/tag, policy (the ADR), or changing accepted films.
- **Choices:** offered in the UI rather than as silent rule changes.
- **Fixes:** every fix must generalize to every video, never one film. CPU-only polish is deferred to later general fixes (owner, 2026-11-27).
- **Look and motion:**
  - vertical 9:16, characters large and never cut by the frame edge; calm, sparse motion;
  - never call loudness-driven mouths "lip-sync";
  - no gimmicky effects (the owner removed the light beams: "they dont offer anything"), so every Cinematic effect must earn its place in a before/after comparison.
- **Re-renders:** don't re-render a whole set of films just to test; use single stills where they suffice.
- **Speed (owner 2026-11-28):** fast implementations; the rest can wait. Keep reports short.
- **Renders on disk (owner 2026-11-28):** "the final will be what we keep". After every merge, delete all renders in out/ and public/audio. Keep only out/speech-cache, public/media and the fixture JSON.
- **Captions:** no extra caption box in any Director film ("we dont need extra caption box at all").
- **Choices:** explain every option in plain words before asking. Proposals must suit other machines, not only this laptop.
- **GPU-10:** first ask the owner to configure the pre-render budget check (RP-06). LODs belong there (measured, never silent).
- **Characters (owner 2026-11-28):** soft rounded, lean bodies, simple faces with a smile, no cheek bumps, neat uncluttered outfits; puppet skeleton (no skinned mesh); imported rigs only when the owner asks.
- **Rooms and shots (owner 2026-11-28):** calm and tidy rooms with clear variety (no repeated walls or floors); never a prop behind a head; solo shots sparing (most shots show both speakers).

## Tooling lessons (this machine; they cost real time)
- Do not pass regex backslashes or `\n` through Bash heredocs or `node -e`: they get mangled. Use the editor tool, or write a .cjs/.mjs file to the scratchpad and run it.
- The working copies are CRLF. Multi-line string anchors must normalize `\r\n` first.
- Start temporary Studios from the working tree with `createStudio()` on a spare port (4190+) in `scripts/.tmp-*.mjs`, drive them with `openBrowser` from `@remotion/renderer`, and delete the script before committing. Never start the owner's Studio as a hidden background task. Single native stills: a temporary `renderStill` script (bundle `src/index.jsx`, composition `AetherFilm`, inputProps `{scene,timeline}`).
- The session permission check has sometimes refused `git push` or merging a docs-only PR. Do not work around it; tell the owner.
- **Render session variables** (renders fail at once without them): `$env:PYTHON`, `$env:AETHER_FFMPEG`, `$env:AETHER_FFPROBE` exactly as in HANDOFF/LOCAL_DEVELOPMENT, plus `$env:AETHER_GL='vulkan'` for the RTX.
- **Long renders and batches run detached:** `Start-Process powershell.exe -ArgumentList '-NoProfile','-Command',<command> -WindowStyle Hidden`, then `Wait-Process` in a background shell. A closed session window kills attached renders (DUAL-09; batch resume recovered it). Never pass `-ExecutionPolicy Bypass`.
- PowerShell mangles `git rev-parse <ref>^{commit}`; use `git rev-list -n 1 <ref>`. `assert.deepEqual` compares functions by identity, so record canvas gradients as tokens.
- `nvidia-smi --query-gpu=… --format=csv` columns carry units ("0 %", "0 MiB"); parse the raw text, not `Import-Csv` headers.
- **CI runs only on `main` and `feature/**` pushes.** Name every code unit `feature/…` (a `fix/…` branch got no CI). Docs-only `chore/…` branches get no CI by design.
- **Digests:** `node scripts/fod-digests.mjs . --exclude talk04,talk05,gen01,gen09,gen12,fixa,dual,gpu` (exclude `gpu` fixtures as well). Expected: graph 3d33fbaee198acad, geometry 14dec244d171dc56, detail2 e3f80439a292f21a, director f5b5104977219fdf.
- **Visual checks:** run `scripts/frame_glitch.py` on every film (needs `AETHER_FFMPEG`). Before any Cinematic change, check GPU Standard stays byte-identical with swangle stills on main vs the branch.
- **PowerShell quoting (cost time 2026-11-28):** inside double-quoted strings a backtick escapes the next letter (`` `f `` became a form feed in a source comment; a test catches control characters). Never pass multi-line or quoted text as a `git commit -m` or `gh pr edit --body` argument: write it to a scratchpad file and use `git commit -F` / `gh pr create|edit --body-file`. For multi-line source edits use the editor tool or a scratchpad .mjs script.
- **Detached render quoting (cost two failed films):** inside `Start-Process powershell.exe -ArgumentList '-NoProfile','-Command',$cmd` double quotes are stripped, so `$env:AETHER_GL="vulkan"` silently became swangle; write `$env:AETHER_GL=''vulkan''`. A "WARNING RP-05" at the top of the log shows the mistake.
- **RP-06 applies to agent renders too:** if an evidence render is stopped, use the offered `AETHER_CONCURRENCY` (or `AETHER_BUDGET=override`) and say so in the report. perf-bench's glitch check compares against its source film, so a deliberate feature difference shows as "glitch": confirm with standalone frame_glitch.
- **Temporary Studio scripts (2026-11-29):** POST/PUT to the Studio need the header `X-Aether-Studio: 1`; Remotion's browser is a fork: `browser.newPage({context:null,logLevel:'error',indent:false,pageIndex:0,onBrowserLog:null,onLog:()=>{}})`, `page.goto({url,timeout})`, no request events (wrap `window.fetch` in the page to see request bodies).
- **Low free RAM on this laptop:** with the owner's Chrome and VS Code open, free RAM can be 2.5–4 GB, so RP-06 offers 1–2 tabs for Cinematic evidence renders; take the offer (or perf-bench, which has no gate) and say so. Memory sampling: Win32_Process PrivatePageCount by `--type=` of chrome-headless-shell.
- **No force-push:** the session refused one; to bring a PR branch up to date, merge main into it.
- **Deleting audio:** `Remove-Item public/audio/*` is refused by the safety rule; delete the named files (e.g. `Get-ChildItem public/audio -Name | Where-Object { $_ -like 'gpu07-*' } | …`).
- **Python on CI:** the test job installs numpy 2.2.6 and Rhubarb (cached); still import heavy modules lazily in scripts so pure tests stay light.
- **Still reviews:** temporary scripts `scripts/.tmp-*.mjs` built from `direct()` output or a small v2 scene plus a synthetic timeline (`{version:1,fps:30,sampleRate:48000,durationFrames:90,shots:[…segments…]}`), `renderStill` on `AETHER_GL=vulkan`; crop and stack with ffmpeg; review faces up close; delete the script before committing.

## End-of-unit checkpoint (FOD CHECKPOINT)
- Update CURRENT_STATE.md (cumulative canon, active status, durable obligations), HANDOFF.md (current checkpoint, changed files, commands and results, unresolved risks, next action) and the CAMPAIGN_B.md row and ledger, coherently with the artifact. Update the roadmap and source-specific contracts when they change; do not erase earlier binding facts. Use the [templates](docs/continuity/FODP_TEMPLATES.md).
- Keep precise distinctions between planned, active, implemented, tested, accepted, merged and released.
- Keep a minimal history index rather than duplicating the archive.
- Never auto-advance a failed gate; document a separately authorized repair or deferred gate.
- On context pressure, checkpoint before starting a new session.

## Reusable commands (natural language, not external tools)
FOD RESUME — read the bootstrap set and resume current authorized work.
FOD CONTINUE — same as FOD RESUME (the owner usually types "fod continue"): bootstrap, then execute the "Next action" of docs/continuity/HANDOFF.md.
FOD CHECKPOINT — verify active changes and update state, handoff and CAMPAIGN_B.md.
FOD AUDIT <topic> — targeted source/evidence inspection.
FOD BACKPORT <reason> — scoped repair with impact assessment.
FOD NEXT — advance only after the current gate is accepted or explicitly deferred.
