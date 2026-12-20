# Electricity Studio V3 release guide

The approved V2 bench remains the default. Open **Investigations → Read the bands → Live bands**, reveal observations and select the resistor. Move from 220 Ω to 470 Ω. The 6 V ammeter falls from 27.27 to 12.77 mA. Read bands shows how the stripes encode the new value. Close the helper and drag the resistor. For precise values choose Ω, kΩ, MΩ or GΩ and enter the number. The logarithmic slider snaps to nearby preferred values. If four or five bands cannot encode a value, the electrical value is retained and the reader offers an explicit rounding choice.

- [Teacher tutorial and answers](V3-TEACHER.md) • [Student sheet](V3-STUDENT.md) • [Models and assumptions](V3-MODELS.md)
- [Original bench](v2/bench.png) • [V3 bench](bench.png) • [Interaction highlights](v3-demo.webp) in 12 captured states, with edits, failure and field reversal
- [Reader](v3-reader.png) • [Burnout](v3-burnout.png) • [Materials](v3-materials.png) • [Field](v3-field.png) • [Reversal](v3-reversed.png) • [Bell](v3-bell.png) • [Motor](v3-motor.png) • [Energy](v3-energy.png)
- [Tablet](v3-touch1024.png) • [Phone](v3-touch390.png) • [Dense scene before](v2/dense.png) • [Dense scene after](dense.png)

## Change log and verification checklist

| Area | Status | Evidence and scope |
| --- | --- | --- |
| Baseline | Passed | Reference sreerajgupta/Electricity-V2-Prompt-Build-1 at 56993c012e5709c759a9dba86cfa31529ee3f7ef. The deployed entry referenced index-Bx-HpmSe.js and index-DY40PECU.css, matching the preserved distribution. The editable entry loads src/main.ts and its styles. The V2 linear solver in src/network.ts is unchanged. |
| Legacy experiments | Passed | [43 comparisons](compatibility.txt) of archived fixtures and presets, including fault seeds. Node differences, branch currents and saved-scene meter outputs compared to V2 within 1e−10. [Original tests](v2/test-v2.txt) and [current tests](v3-tests.txt). |
| Bench and instruments | Passed | [Browser checks](browser-results.txt) include probe drags, connection, split and rejoin, schematic, undo, export/import, invalid input, range and dial controls, HOLD, extrema, polarity, display reversal, fault isolation, graph and CSV. |
| Resistors | Passed | Exact entry, units, preferred and logarithmic edits, keyboard stepping, live current, colour edits and undo. Tests include 0.01 Ω and 1 GΩ, mixed scales, loaded divider, nominal and seeded values. [V3 browser log](v3-browser.txt). |
| Rated loads, heat, materials, protection | Passed | Engine fixtures for ratings, stable hot filament, 8/9 s overload at 30/60/120 Hz, heater geometry, contact samples, LED, trip and repair. Browser checks cover replacement and damp wood. |
| Magnetism and motion | Passed | Signed field addition, reversal, background, bell contact persistence and motor dynamics. Browser captures include filings and cutaway states. |
| Measurement | Passed | Equivalent resistance reduction, energy, cost and finite capacity fixtures. Battery model uses constant emf until cutoff. |
| Lessons | Passed | Nine added investigations with 26 editable variants. Engine checks reject a wrong answer and accept an alternative in each. Browser checks import, reveal, save, reopen, view switch and reset. |
| Packaging and offline use | Passed | Extracted Pages archive with root index.html served under /Electricity-V2-Prompt-Build-1/. Cached V2 updated to V3 with its two-lamp experiment intact, then reopened offline. |
| Failed checks | None outstanding in the executed suites | Fixed touch selection after helper dismissal and keyboard sticking at a preferred value. Reran both browser suites. |
| Blocked | None in local build or automated checks | Production publication is outside this handover. |
| Untested | Open | Physical mobile devices, real projector, sustained multitouch, assistive technology, individual dial drag paths, non-Chromium engines, classroom validation and all combinations of interacting nonlinear devices. |

Answer feedback recognises expected numbers and words. A teacher reviews alternative constructions. Hiding readings supports prediction and does not secure answers against inspecting saved JSON. Equivalent-resistance groupings are identified in the derivation. Field samples, compass motion, damage, fuse heating and mechanism views are teaching approximations. Failure is shown by a state change. The animation above is a sequence of captured interaction states and cannot measure smoothness.

## Timing

Windows, Intel Core i5-8300H, headless Chrome 159.0.8154.108. Each zoom has 20 drags and 60 movement samples. Numbers below are p95 milliseconds between release and the next animation frame. They exclude physical input, display and compositor latency.

| Run | 50% | 100% | 200% | 50 parts and 75 wires |
| --- | ---: | ---: | ---: | ---: |
| [V2 repeat](v2/performance.json) | 13.7 | 13.9 | 13.8 | 60.1 fps |
| [V3 package before keyboard fix](performance-first-packaged.json) | 19.5 | 14.6 | 15.5 | 60.1 fps |
| [Same package repeated](performance-second-packaged.json) | 13.3 | 13.7 | 21.9 | 60.1 fps |
| [Final package](performance.json) | 13.4 | 13.3 | 14.0 | 60.1 fps |

The slower zoom varied between repeats. The initial V2 warm-up also showed an outlier at 100%. The final run recorded one interval over 25 ms during 50% dragging and none in the stress scene. Movement-to-frame p95 was 0.6, 0.5 and 0.5 ms. The tests did not establish a consistent slowdown at a specific zoom. Results do not establish physical tablet performance.

## Reproduce

Extract Electricity-Studio-V3-Source.zip in its own directory. Use Node 22.12+ and Chrome. In PowerShell at the project root run the following commands. The baseline extraction enables direct comparison and cached-upgrade tests. The two QA commands write new captures into docs.

```powershell
npm ci
Expand-Archive V2-original.zip tmp/baseline
npm test
npm run compare
npm run build
./scripts/release.ps1
Expand-Archive Electricity-Studio-V3-Pages.zip tmp/pages-verified
$env:PAGES='tmp/pages-verified'
npm run qa:v3
npm run qa
./scripts/release.ps1 -Source
```

For a local preview run `npx vite preview --host 127.0.0.1`. The final package references index-C1yy4pt7.js. The Pages archive SHA-256 is `264c771297252f693e6717207864b2f49b2ebdbdbff814c288f3f3880d5b4faa`. Use its contents directly at the project publishing root after approval. Keep existing paths and use Settings → Check for update while online. No production files were published.

## Migration and rollback

1. Export important experiments as JSON before switching builds. The same origin and browser profile are required for automatic recovery. CSV preserves graph samples separately.
2. V3 accepts version 1 files and writes version 2. It keeps original identifiers, legacy material mappings, saved topology and old lamp defaults. The first version 1 autosave at studio1 is retained as studio1-v2-backup if storage permits and that key is absent. Keep independent downloads.
3. To revert, extract V2-original.zip to a separate empty directory. Verify its SHA-256 against `3075542fc3305f1870d237da1b99f15c75ca195f69796c7bbc2d2075abb35799`. The original dist folder is ready to serve. For source changes use npm ci and npm run build there. Keep V3 exports and source separate.
4. If rolling back an authorised publication, restore the entire V2 dist on the same path. Update the worker online and reload. If the wrong version persists, unregister only the project's service worker and reload online. Avoid clearing site storage.
5. Import the original V2 JSON. To recover a browser backup before opening V2, copy the value of studio1-v2-backup from the browser's local storage into a JSON file and check that it has version 1. V2 cannot interpret V3-only parts. The checkpoints folder contains intermediate source snapshots and the verified source tree.
