# Electricity Studio V3.1 • Compliance and verification

[Quick start and recovery](GUIDE.md) · [Physics and limits](PHYSICS.md) · [Interaction evidence](interaction/README.md) · [Before recording](before/gesture.webp) · [After recording](after/gesture.webp) · [Held stepper](interaction/held.webp)

## Revision and evidence boundary

The local workspace was the editable V3 release, with no .git directory. Its untouched build reproduced index-C1yy4pt7.js and index-DqKoW-wk.css. The original V3 Source and Pages archives remain unchanged. Source SHA-256 was FC397EE3E367125F129F68F28403EEF62C702C03E52E9428F7684B457016ABB1. Pages SHA-256 was 264C771297252F693E6717207864B2F49B2EBDBDBFF814C288F3F3880D5B4FAA.

Before application edits, I archived the workspace including dist, extracted it into tmp/v30 and compared every src file by hash. The [recovery checkpoint](../../checkpoints/V3-before-31.zip) SHA-256 is 0F0499159447B78E73E974FDA292CD95F25BB21EB5C1B8BB66F5E8AC6BB8EAAF. The separate editor, instruments and integrated checkpoints are also included. The older public V2 reference at 56993c012e5709c759a9dba86cfa31529ee3f7ef supplied a comparison for the inherited renderer and gesture paths. No deployment or repository push was performed.

The original build passed [25 engine groups](before/unit.txt) and the [inherited browser checks](before/browser-results.txt). The V3 browser run on this clean baseline also passed its interaction and fixture checks. It skipped its V2 upgrade section because the nested extraction did not have a second copy of the V2 distribution. Separate upgrade checks were run against the candidate.

## Fault reproduction

The development probe is injected only by [tests/audit31.ts](../../tests/audit31.ts) into a separate build. [V3 events](before/events.json) and [V3.1 events](after/events.json) carry gesture number, topology signature revision, result identity revision, first wire, signed amps, renderer, track count, layer visibility, time, phase, resistance and first stripe. Track count includes bound tracks at zero current. The uninstrumented production tests independently observe displayed marker positions and Canvas pixel changes. Recordings are sampled Chrome frames encoded at a fixed playback interval. Use the measured traces for timing.

| Defect | Observed on V3 | Repair and regression |
| --- | --- | --- |
| Flow | In a closed 6 V circuit, [dragging](before/drag.png) hid the overlay while the trunk retained 3 A. The scheduler also suspended the clock. A persistent failure after an ordinary final join did not reproduce. The opening switch correctly had zero current. | In main.ts, pointer.paint no longer clears the SVG layer or hides the canvas. frame advances during movement. updateWire refreshes changed geometry. finish, suspend and visibility handlers restore interrupted gestures. [After drag](after/drag.png) and interaction tests parallel, interruption, tiny and renderer19–21 passed. |
| Interior boundary | The dotted stage was 1156 × 692 CSS pixels. The SVG with overflow hidden measured 1132.9 × 443.8 and began 165 px below the stage top. No interior viewBox or clip-path was needed to reproduce the cutoff. Keyboard focus could separately outline the old box. | sizeStage, camera, originY, point, studio.css and polish.css extend both surfaces to 1156 × 692 and invert the world CTM. Grid and snapping use the same zoom. [Bounds before](before/results.json) and [after](after/results.json). Edge, centre, immersive and pinch tests passed. |
| Configuration on drop | [V3 placement](before/place.png) opened the inspector. place assigned panel = true, and desktop CSS hid the rail. The unwanted panel occurred without a second intentional click. | place preserves the current panel, pointer IDs suppress a compatibility click and CSS permits independent panels. [Ten placements](interaction/ten-parts.png) and [touch drop](interaction/drop-390.png) passed. Explicit series insertion selects its new meter when the old wire is gone. |
| Band latency | A number-box input of 470 left the 3 Ω stripes and solution in place until change. The original range handler was live. [Before blur](before/input.png). | liveOhms shares value, solver, stripe attributes and labels between text, logarithmic slider and held buttons. The control remains mounted while held. [Live edit](after/input.png), held, 1 GΩ, cancel and undo checks. |

## Requirement-by-requirement status

Passed describes the specified checks below. Emulated identifies desktop browser simulations. Implementation-only items have not received exhaustive behavioural testing.

| PDF | Requirement | Status and evidence |
| --- | --- | --- |
| 1 | In-place V3 baseline, reversible work, original opening and handover | Passed. [Opening before](before/bench.png), [after](opening.png), source hash and backup above. Original artwork, layout, lessons and Vite entry retained. |
| 2 | Separate faults, compare preset and manual construction, event timeline and cache | Passed for the conditions above. [Probe results](after/results.json), [manual parallel circuit](interaction/parallel.png). The private probe uses a stub worker to isolate rendering. Cache tests use the production worker. |
| 3 | Signed conventional and electron flow, parallel opening, reversal, undo and reload | Passed. The trunk carries 3 A with 2 A and 1 A branches. Opening the 3 Ω branch leaves 1 A. [Open branch](interaction/one-branch.png) and [reversed electrons](interaction/reverse-electrons.png). |
| 3 | Renderer changes, tiny currents, pause and reduced motion, unresolved loops | Passed in [interaction results](interaction/results.json) and [engine tests](unit.txt). Stable wire IDs carry signed phase. The 20-wire handover is retained. Canvas batches paths and caches geometry. SVG follows its native paths. Bounded logarithmic speed is illustrative. Ambiguous ideal loops point to finite leads. |
| 4 | World camera, grid, DPI, off-screen edges, per-view cameras | Passed under [50%](interaction/edges-0.5.png), [100%](interaction/edges-1.png) and [200%](interaction/edges-2.png) viewport/DPR emulation. Positions use world units. The original file validation guard still rejects absolute positions of 100000 units or more. Rendering uses viewport-sized backing storage and marker clipping. SVG uses browser clipping. |
| 4 | Pan, Space-drag, pinch, wheel zoom, fit, centre, edge pan and immersion | Navigation and pinch passed. F, Escape and [touch exit](interaction/immersive-390.png) operate without browser fullscreen permission. Edge auto-pan implemented, sustained movement along every edge not separately timed. |
| 5 | Repeated placement, cancellation, intentional inspection, independent panels | Passed. Ten moves, wiring, switch and one intentional selection. [Touch and desktop methods](interaction/README.md). Enter or I opens a selected component. Escape cancels a live gesture or closes the panel. |
| 6 | 0.01 Ω–1 GΩ, SI conversion, precise entry, live stepper, bands, meter and parser | Passed. Held 990 Ω crosses 1 kΩ before release. [Brown, black, grey, gold](interaction/giga.png) at 1 GΩ. Non-encodable exact values retain numerical markings. Ideal 1 V checks give 1 nA and 100 A. Extended virtual ranges, pA and OL tested. |
| 7 | Classroom sources, signed DC, AC, units, amplitude and phase | Passed. [Instrument checks](studio.txt) include −1000 V, unit changes and phase. [Scope](scope.png) shows 12 V RMS, 16.97 V peak, 33.94 V peak-to-peak, 2 A RMS, 24 W average and a 20 ms period. Regulated current source retained. |
| 7 | AC-only, true RMS, mean, instantaneous, waveform, slow motion and phase scrub | Passed on tested loads. [Phase](phase.png), [slow cycle](slow.png), [AC](ac.png). Fast AC uses a bidirectional symbol. The scope freezes component state for its displayed window. See [numerical limits](PHYSICS.md) for nonlinear, evolving and mixed-frequency cases. |
| 8 | Physical and ideal wire loss, thermal feedback, maps, cooling | Passed. [Wire control](wire.png). 2 A × 2 A × 0.5 Ω = 2 W and 20 J over 10 s. Separate geometry linking is optional. [Fixtures](../../tests/physics31.test.ts) include high-impedance loading and sub-0.01 Ω lead precision. |
| 8 | Legacy protection, melting, pulse survival, parallel isolation and replacement | Passed. [Warming](heating.png), [latched gap](melted.png). A 4 A no-cooling trial reaches 16 A²s at 1 s. Open state survives reload. Replacement is blocked during overload. |
| 9 | Editable lab, two-variable rule, equation, predictions, target solving and return | Passed. [Desktop](lab.png), [tablet](lab1024.png), [phone](lab390.png). 30, 60, 30 mA. 25 mA through 200 Ω requires 5 V. Zero and invalid targets tested. Target solving requires the original ideal DC topology. |
| 9 | Length, diameter, area, resistivity and coupling | Passed for scaling and calculated resistance. [Uniform wire](strand.png). Geometry scales are labelled. Applying to the prior bench inserts the equivalent resistor. |
| 10 | Graph axes, rise/run, live and recorded data, sweep, table, cursor, CSV | Passed. [100 Ω slope](graph.png), [inverse curve](inverse.png), [conductance axis](conductance.png). Reverse slope 0.010 S. Independent 6 V/300 Ω test gives 20 mA. [Test source](../../tests/law31.test.ts). |
| 10 | Three challenges, nonlinear slope, teacher controls and projector use | Implemented. [Filament comparison](filament.png) records temperature and settling state. Worked solutions and fitted values can be suppressed. Teacher mode is a presentation aid. Trial data are session-local. Classroom teaching and physical projector readability remain untested. |
| 11 | Profiling, factor reuse, stable pointer feedback and proportional invalidation | Measured below. Topology and coefficient caches reuse linear work. Drag previews update local geometry. Camera moves do not invoke the solver. Stopped sweeps and scene changes cancel scheduled work. No separate worker is required for the five-point sweep. |
| 11 | Keyboard, responsive layout, motion preferences, offline and tab recovery | Browser and emulated checks passed as described below. Keyboard focus and labelled controls are present. Main controls target 44 CSS pixels. Closely spaced SVG targets can be smaller at low zoom. Physical tablet performance, browser-menu zoom, screen reader and non-Chromium validation remain open. |
| 12 | Reference checks, release documentation and evidence | [Model notes](PHYSICS.md), [teacher guide](GUIDE.md), evidence links and release instructions. Original graphic assets and programmatic SVG/Canvas overlays. No third-party simulation assets imported. |

## Performance

Windows, Intel Core i5-8300H, headless Chrome 159.0.8154.108. The original benchmark uses 20 drags at each workbench zoom and samples requestAnimationFrame. The movement and release measurements are event-to-next-frame proxies. They exclude physical input, compositing and display scanout.

| Desktop benchmark | 50% | 100% | 200% | 50 parts, 75 wires |
| --- | ---: | ---: | ---: | ---: |
| [V2 release](../v2/performance.json), p95 release ms | 13.7 | 13.9 | 13.8 | 60.1 fps |
| [V3 checkpoint](before/performance.json), p95 release ms | 13.8 | 13.5 | 14.3 | 60.1 fps |
| [V3.1 ZIP](../performance.json), p95 release ms | 13.2 | 14.6 | 13.7 | 60.1 fps |

The V3.1 movement-to-frame p95 was 0.5 ms at all three zooms. Two intervals exceeded 25 ms at normal zoom and none in the dense run. Normal zoom release p95 rose 1.1 ms versus the V3 checkpoint. An [earlier integration run](performance-integration.json) measured 58.4 fps on the dense case. The renderer now batches marker paths, interpolates cached positions and skips light and heater queries for unrelated parts. The final desktop dense run matched V3. [Tablet viewport](interaction/results.json) measured 60.05 fps with p95 of 16.9 ms at 1024 × 768 on desktop hardware.

| Scene | Fit | V3 frame p95 ms | V3.1 frame p95 ms | V3 solve p95 ms | V3.1 solve p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4 parts, 5 wires | 91% | 16.8 | 16.8 | 1.817 | 0.229 |
| 18 parts, 19 wires | 80% | 16.8 | 16.8 | 0.380 | 0.292 |
| 19 parts, 20 wires | 80% | 16.8 | 16.8 | 0.230 | 0.263 |
| 20 parts, 21 wires | 80% | 16.8 | 16.7 | 0.160 | 0.136 |
| 50 parts, 75 wires | 74% | 16.8 | 16.8 | 0.871 | 0.929 |
| 200 parts, 200 wires | 25% | 33.3 | 16.8 | 6.989 | 2.454 |

[Before](before/results.json) and [after](after/results.json) each sample 63 frame intervals and 35 Node solver calls per scene. No long tasks were reported during those sampled windows. The two small solve increases of 0.033 and 0.058 ms did not cause slower p95 frames. These are short runs. Complex nonlinear AC scenes and sustained thermal throttling can have different costs.

## Build, release and independent verification

- [Engine results](unit.txt) and [43 V2 comparisons](../compatibility.txt).
- [Original bench checks](legacy-bench.txt), [V3 lessons and V2 cache](legacy-v3.txt), [V3 cache](upgrade.txt), [V3.1 interactions](interactions.txt) and [instrument and classroom checks](studio.txt).
- The inherited bench suite now asserts that the inspector stays closed after a drop, replacing two clicks that previously closed it. Pan setup at high zoom uses the unobstructed area as the expanded SVG includes the toolbar. The series insertion regression was repaired before the final run.
- Touch, reciprocal viewport/DPR zoom, and visibility transitions were emulated. Headless Chrome did not supply a reliable background-tab transition. The test dispatched visibility events and recorded this fallback. Explicit pointer capture loss was exercised independently.
- No remaining failures in the executed suites. Hardware and accessibility limits are listed in the checklist. No publication was requested.

From an empty extraction of the source ZIP, run these PowerShell commands with Node 22.12+ and Chrome. Archive creation expects unused output names. Retain previous distributions separately.

```powershell
npm ci
Expand-Archive V2-original.zip tmp/baseline
Expand-Archive checkpoints/V3-before-31.zip tmp/v30
npm test
npm run compare
npm run build
./scripts/release31.ps1
Expand-Archive Electricity-Studio-V3.1-Pages.zip tmp/31-release
$env:BEFORE='1'
npm run audit
$env:BEFORE=''
npm run audit
$env:PAGES='tmp/31-release'
npm run qa
npm run qa:interaction
npm run qa:studio
npm run qa:v3
$env:FROM_V3='1'
$env:CACHE_ONLY='1'
npm run qa:v3
./scripts/release31.ps1 -Source
```

The production archive contains 37 files. Root index.html loads index-CKsX4vPR.js and index-D7dFkQpc.css. Pages SHA-256 is A001AB8889EC5998B7F0BDC6A492E4A308F10FDFF587F618B7AF9A880C5E1BA8. The service worker uses a fresh cache timestamp on each build. The static publishing root is the extracted contents, served in QA under /Electricity-V2-Prompt-Build-1/.

## References

The [Ohm’s Law learning goals](https://phet.colorado.edu/en/simulations/ohms-law) informed the fixed-variable activity. The [Vishay colour chart](https://www.vishay.com/docs/49411/resistor_color_code_calculator.pdf) supplies digit, multiplier and tolerance conventions. [OpenStax AC power](https://openstax.org/books/university-physics-volume-2/pages/15-4-power-in-an-ac-circuit) and the [Littelfuse fuse guide](https://m.littelfuse.com/~/media/electronics/product_catalogs/littelfuse_fuseology_selection_guide.pdf%20.pdf#page=8) provide context for the teaching approximations. No endorsement or equipment protection ratings are implied.