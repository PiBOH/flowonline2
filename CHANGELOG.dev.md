## [2.7.42-beta] - 2027-01-02

**Milestone 98 — PR Test & Auto-Merge Workflow**

### ✨ Added

- [WEB] **PR test and auto-merge workflow (`.github/workflows/pr-test-merge.yml`):** runs `npm install`, `npx tsc --noEmit`, `npm run build` and `npm test` on every pull request, on `/testpr` PR comments and on manual dispatch with a PR number; the read-only check job uploads check logs, and the separate report job comments the result, adds or removes the `approved` label and squash-merges passing PRs. Failure comments list each check result, the last lines of the failing log and fix steps.

### 🔧 Changed

- [WEB] **PR workflow fixes (`.github/workflows/pr-test-merge.yml`):** a comment containing `@testpr` now triggers the workflow like `/testpr`; the `test` job fails when any check fails while the `report` job still posts the failure comment; the failure-comment step no longer fails the report job.
- [WEB] **Empty start (`src/context/FlowContext.tsx`):** opening the app always creates an empty program; the flowchart is no longer restored from localStorage on startup.
- [WEB] **`AGENTS.md`:** documented the PR Test & Auto-Merge workflow and the empty start, and synced version metadata to `2.7.42-beta`.
- [WEB] Version bumped to `2.7.42-beta`.

### 🐛 Fixed

- [WEB] **CI parity tests (`src/flowgorithm/examples-parity.test.ts`):** the macOS example tests skip when the gitignored `.ignore/flowgorithm/examples-macos` fixtures are absent, so the Code Review & Test workflow passes on CI.

## [2.7.41-beta] - 2026-12-28

**Milestone 97 — Core Engine Integration Review Fixes**

### 🔧 Changed

- [WEB] **UI-to-core expression bridge (`src/flowgorithm/bridge.ts`):** translates the editor's unquoted `\n` newline token to `ToChar(13)` and decodes legacy string escapes before core execution, so editing a loaded `.fprg` with `ToChar(13)` keeps running; simplified call expression building.
- [WEB] **FlowContext session handling (`src/context/FlowContext.tsx`):** clears the Main block highlight when the core yields a statement outside the editor tree, resets the in-memory file store on new/cleared programs, reports `FlowSession` construction errors as execution errors, ignores duplicate Run requests while running, and reuses stored session source without the extra program field.
- [WEB] **Dead legacy VM code removed:** deleted the unused `src/utils/parser.ts` and `src/utils/parser.test.ts` (the core engine now owns expression parsing) and the orphaned `OpCode`/`Instruction` types from `src/types/flow.ts`.
- [WEB] **`AGENTS.md`:** documented the review fixes, updated the extension guide for the core engine bridge, and synced version metadata to `2.7.41-beta`.
- [WEB] Version bumped to `2.7.41-beta`.

### 🐛 Fixed

- [WEB] **Review regressions:** newline expressions in edited `.fprg` programs no longer fail with a core `SyntaxError`; function/file statements no longer leave a stale Main highlight; virtual files from a previous program no longer leak into a newly loaded program; invalid numeric inputs such as `+` or `.` are rejected instead of converted to `0`.
- [WEB] **Tests:** added regression coverage in `src/context/FlowContext.test.ts`, `src/flowgorithm/session.test.ts` and `src/flowgorithm/engine.test.ts` (100 tests across the 8 core/UI test files pass).

## [2.7.40-beta] - 2026-12-28

**Milestone 96 — Core Engine Integration in UI Execution**

### ✨ Added

- [WEB] **Interactive core session (`src/flowgorithm/interpreter.ts`):** generator-based execution of statements, expressions and user functions plus `FlowSession` (`step`, `provideInput`, `cancel`, `filesSnapshot`), statement/input/finished events with variable snapshots (`FlowVariableView`), turtle state and outputs, `FlowInputRequest`, `isValidFlowInput` and `FlowExecutionOptions.turtleRunId`; `executeFlowProgram` uses the same engine.
- [WEB] **UI program bridge (`src/flowgorithm/bridge.ts`):** converts UI `Statement[]` to an `FgProgram` with a `WeakMap` of block ids and maps loaded `.fprg` Main statements to UI block ids while skipping file/breakpoint statements not shown by the editor.
- [WEB] **Full `.fprg` execution:** `FprgParser.parse` returns the full `program` from `parseFlowgorithmXml`; Header and MobileApp pass it to `FlowContext.loadProgram`, so real programs with multiple functions, file I/O and turtle run on the core interpreter while the editor shows `Main`.
- [WEB] **FlowContext core execution:** Run/Step/Pause/Stop, speed timer, input pause/validation/resume, console output/errors, variable watch, block highlight, `TurtleState` updates and the in-memory file store now run through `FlowSession`; Flowgorithm error messages and the step limit are shown in the existing console.
- [WEB] **Tests:** `src/flowgorithm/session.test.ts` covers stepping, input, variables, turtle, file I/O, functions and the UI bridge; `src/context/FlowContext.test.ts` covers React run, input validation, stepping, stop and a loaded multi-function `.fprg`.

### 🔧 Changed

- [WEB] **`AGENTS.md`:** documented the interactive session, UI bridge, full `.fprg` loading, FlowContext integration and tests; synced version metadata to `2.7.40-beta`.
- [WEB] Version bumped to `2.7.40-beta`.

## [2.7.39-beta] - 2026-12-28

**Milestone 95 — Core Engine File I/O and Turtle Execution**

### ✨ Added

- [WEB] **Core file I/O (`src/flowgorithm/streams.ts`):** `Open`/`Close`/`Read`/`Write` and `Eof()` now execute with Flowgorithm stream semantics: single read and write streams, mode validation, line-based writes flushed on close and program end, write-open truncation, CRLF/LF/CR line reads, typed conversion (`Integer`, `Real`, `Boolean`, `String`) including array targets, forbidden file-name characters and suffixes, and `FileNotFound`, `FileAlreadyOpen`, `FileNotOpen`, `FileInvalidMode`, `FileReadPastEnd` and `AssignTypeMismatch` errors. The browser-safe core uses an in-memory file store seeded by `options.files`, combines names with `options.folder`, and exposes written files in `result.files`.
- [WEB] **Core turtle execution:** `Forward`, `Turn`, `Home`, `Clear` and `Pen` now run through the shared `src/utils/turtle.ts` model with Flowgorithm numeric validation, screen-oriented geometry, angle normalization, ±1,000,000 fence, bounds expansion by 32, command coalescing and the 10-color palette; `result.turtle` exposes the final `TurtleState`.
- [WEB] **Parity tests:** `src/flowgorithm/io-turtle-parity.test.ts` covers file round trips, CRLF and typed reads, flush on program end, write-open truncation, stream errors, filename validation, turtle square geometry, pen up/turn/color/home/clear, bounds and invalid expressions. Core statements and built-ins no longer raise `UnsupportedFeature`.

### 🔧 Changed

- [WEB] **`AGENTS.md`:** updated the core engine section with file I/O, turtle execution, options/results and test coverage, and synced version metadata to `2.7.39-beta`.
- [WEB] Version bumped to `2.7.39-beta`.

### 🐛 Fixed

- [WEB] **Core file I/O review fixes:** write-mode `Open` now truncates the virtual file at open time like the decompiled `Stream.Open`, so a following read sees an empty file before `Close`; stream reset logic is shared and the dead close-error path was removed.

## [2.7.38-beta] - 2026-12-27

**Milestone 94 — Flowgorithm Core Engine Port (Phase 1)**

### ✨ Added

- [WEB] **Standalone Flowgorithm engine (`src/flowgorithm/`):** typed multi-function model, Flowgorithm value types and arrays, expression tokenizer/parser/evaluator with Flowgorithm operator precedence and type rules, core interpreter, and XML parser/serializer (`parseFlowgorithmXml`, `serializeFlowgorithmXml`, `executeFlowProgram`).
- [WEB] **Execution semantics:** Real arithmetic with 15-digit output formatting, Integer truncation and conversions, scalar concatenation, ordinal string comparisons, eager boolean operators, pre-test `While`, post-test `Do`, inclusive `For` with positive step and exit value, child block scopes, array parameters by reference, scalar parameters by value, function return variables, recursion, and built-in math/string/conversion/array functions plus `Random`.
- [WEB] **XML compatibility:** reads legacy `variables` declarations (including `arr[10]`), modern comma-separated declarations, array/size attributes, missing-attribute defaults and every Flowgorithm statement tag; serializes canonical lowercase Flowgorithm XML preserving metadata, function order, parameters, comments and control flow.
- [WEB] **Parity tests:** `src/flowgorithm/engine.test.ts`, `xml.test.ts` and `examples-parity.test.ts` cover engine semantics, XML round-trips, all 26 `.ignore/flowgorithm/examples-macos` examples, all repository `.fprg-files` examples and exact-output runs of representative programs.
- [WEB] **Core scope limit:** turtle statements, file statements (`open`/`close`/`read`/`write`), `Eof` and turtle drawing raise `UnsupportedFeature`; `comment` and `breakpoint` are no-ops in headless execution until later integration phases.

### 🔧 Changed

- [WEB] **`AGENTS.md`:** documented the `src/flowgorithm/` engine architecture and synced version metadata to `2.7.38-beta`.
- [WEB] Version bumped to `2.7.38-beta`.

## [2.7.37-beta] - 2026-12-27

**Milestone 93 — Turtle Graphics Support (Issue #5)**

### ✨ Added

- [WEB] **Turtle Graphics blocks:** all five Flowgorithm statements — `Forward` (`expression`, `pen`: down/up), `Turn` (`expression`, `rotate`: right/left), `Home`, `Clear` and `Pen` (10 colors) — are available from the desktop palette, the mobile block list and the mobile editor.
- [WEB] **Flowgorithm block UI:** `BlockNode.tsx` draws the Flowgorithm shapes and palette colors (green forward arrow and eraser, yellow double-arrow turn, house home and crayon pen) with localized verbose captions; `Modals.tsx` adds the Flowgorithm-styled Forward, Turn and Pen dialogs (blue header, textarea, Pen Down checkbox, Right/Left radios, 10-color palette); Home and Clear open no dialog.
- [WEB] **Flowgorithm XML support:** `FprgParser` reads and writes `<forward expression="..." pen="down|up"/>`, `<turn expression="..." rotate="right|left"/>`, `<home/>`, `<clear/>` and `<pen color="..."/>` blocks, including the issue #5 `quadrato.fprg` sample.
- [WEB] **Flowgorithm turtle semantics:** start at (0,0) heading 90°, screen-oriented y, angles normalized to [0,360), bounds expanded by 32 and ±1,000,000 fence; `Clear` resets drawing/bounds/color while `Home` keeps the drawing; the turtle resets on every new Run/Step.
- [WEB] **Turtle window:** `TurtleWindow.tsx` reproduces the Flowgorithm window with a 600×400 canvas, toolbar (show turtle, dark mode, grid with spacing label, thinner/thicker pen, save SVG/Logo, copy PNG to clipboard, clear, run, step, pause, stop), auto-fit drawing, grid and preferences reset per `runId`; `src/utils/turtle.ts` adds SVG/Logo export, bounds/transform geometry and the light/dark 10-color palette.
- [WEB] **Source code generation:** `languageProfiles.ts` matches Flowgorithm templates for all 33 targets — Python `import turtle` / `draw = turtle.Turtle()` (`penup`, `forward`, `pendown`, `left`, `right`, `home`, `clearscreen`, `pencolor`), QBasic `DRAW`/`CLS`/`DRAW "C..."`, comment/pseudocode templates for the others and the unsupported-target warning header where Flowgorithm emits it.
- [WEB] **Translations:** all 23 catalogs in `src/utils/translations.ts` include the turtle block, shape, color, dialog and window labels.
- [WEB] **Tests:** `src/utils/turtle.test.ts` covers the issue #5 XML parse, all five block serialization/parsing, square geometry, Home/Clear/Pen semantics, SVG/Logo export, Python/QBasic codegen and comment/warning templates.

### 🔧 Changed

- [WEB] **`AGENTS.md`:** added the Turtle Graphics implementation notes and synced the version metadata to `2.7.37-beta`.
- [WEB] Version bumped to `2.7.37-beta`.

### 🐛 Fixed

- [WEB] **Turtle review fixes:** Forward and Turn accept only finite numeric expressions, Pen colors go through one normalizer for `.fprg`, UI and runtime, command coalescing and the Logo turn sign match Flowgorithm, the grid covers the full visible canvas, and the PNG clipboard copy includes it; removed unused turtle exports and duplicate `PenColor` definitions.

## [2.7.36-beta] - 2026-12-27

**Milestone 92 — CHANGELOG.md Generated From CHANGELOG.dev.md**

### ✨ Added

- [WEB] **`scripts/split_changelog.py`:** Generates `CHANGELOG.md` from `CHANGELOG.dev.md` following the `PiBOH/axolotl-music` script. Headings and notes are copied; each `[WEB]` bullet is reduced to its bold head or first sentence. `--check` verifies sync without writing.
- [WEB] **Legacy release entries migrated:** the 25 releases that existed only in `CHANGELOG.md` now live in `CHANGELOG.dev.md`, so the dev file is the complete record.

### 🔧 Changed

- [WEB] **`AGENTS.md` section 5:** `CHANGELOG.md` is generated from `CHANGELOG.dev.md`; never edit it by hand; regenerate it in the same change as the dev entry.
- [WEB] **`CHANGELOG.md`:** regenerated by the script from `CHANGELOG.dev.md`.
- [WEB] **Version metadata:** `AGENTS.md` AI Mode/GEO version fields synced to `2.7.36-beta`.
- [WEB] Version bumped to `2.7.36-beta`.

## [2.7.35-beta] - 2026-12-27

**Milestone 91 — English-Only Documentation Policy**

### 🔧 Changed

- [WEB] **Documentation language rule:** all documentation except `MANUAL.md` is English only; the rule is recorded in `AGENTS.md` section 2 (`Documentation Language`).
- [WEB] **`docs/SECURITY.md`, `docs/PRIVACY.md`, `docs/DISCLAIMER.md`:** removed the Italiano, Deutsch, Français and Español translations and the language index; the English text is unchanged.
- [WEB] **`.github/pull_request_template.md`:** removed the Italian duplicate text.
- [WEB] **Version metadata:** the `AGENTS.md` AI Mode/GEO reference (`Canonical version` and all 24 `softwareVersion` fields) synced to `2.7.35-beta`.
- [WEB] Version bumped to `2.7.35-beta`.

## [2.7.34-beta] - 2026-12-27

**Milestone 90 — Milestone Log Moved to CHANGELOG.dev.md**

### 🔧 Changed

- [WEB] **Milestone log moved out of `AGENTS.md`:** the architectural milestone history now lives in `CHANGELOG.dev.md`, newest first, one dated entry per release (`## [<version>] - YYYY-MM-DD`), with `### ✨ Added`, `### 🔧 Changed` and `### 🐛 Fixed` sub-headings and `[WEB]`-tagged bullets, following the `PiBOH/axolotl-music` convention.
- [WEB] **`AGENTS.md` section 5** now only points to `CHANGELOG.dev.md`; the mandatory rules require updating `CHANGELOG.dev.md` together with `AGENTS.md`, `version.txt` and `CHANGELOG.md`.
- [WEB] **References updated:** `CONTRIBUTORS.md` and `README.md` point to `CHANGELOG.dev.md` instead of the removed `AGENTS.md` milestone log.
- [WEB] Version bumped to `2.7.34-beta`.

## [2.7.33-beta] - 2026-12-27

**Milestone 89 — AI Mode Reference Merged into AGENTS.md**

### 🔧 Changed

- [WEB] **`docs/aimode.md` merged into `AGENTS.md`:** The 24-language AI Mode and GEO reference (language index, localized GEO sections, JSON-LD templates and editorial guidance) now lives inside the single authoritative `AGENTS.md`. `docs/aimode.md` is removed.
- [WEB] **Version metadata sync:** The merged GEO reference version fields now match `version.txt` (`2.7.33-beta`).
- [WEB] **Single source of truth:** `AGENTS.md` is the only reference for both repository rules and the AI Mode/GEO content; other docs must not contradict it.
- [WEB] Version bumped to `2.7.33-beta`.

## [2.7.32-stable] - 2026-10-12

**Milestone 88 — Version Taken From version.txt**

### 🔧 Changed

- [WEB] `version.txt` is the single source of truth for the release version; `package.json` and `package-lock.json` are synced from it (2.7.32-stable).

## [2.7.31-stable] - 2026-10-12

**Milestone 87 — Single-Click Example Opening**

### 🐛 Fixed

- [WEB] Examples Explorer rows open the selected example with a single click instead of a double click.
- [WEB] The favorite star cell stops click propagation, so clicking ★ only toggles the favorite and never loads the example.

## [2.7.30-stable] - 2026-10-04

**Milestone 86 — Compact desktop block selector**

### 🐛 Fixed

- [WEB] Selecting an IF or loop selects all descendants in deterministic paste order; overlays match the block shape and numbers are centered.

## [2.7.29-stable] - 2026-10-04

### 🐛 Fixed

- [WEB] Finalized the stable mobile block-selector restoration and viewport behavior.

## [2.7.28-beta] - 2026-10-04

### 🔧 Changed

- [WEB] Restored the compact two-column block selector on mobile, matching the 2.6.19 behavior, while keeping the horizontal palette on desktop.

## [2.7.27-beta] - 2026-10-04

### 🔧 Changed

- [WEB] Made the block-selection palette develop horizontally on desktop while remaining viewport-safe on mobile.

## [2.7.26-beta] - 2026-10-04

### ✨ Added

- [WEB] Rebuilt the block picker as a Flowgorithm-style palette with supported categories and columns.

### 🐛 Fixed

- [WEB] Simplified the Do-loop FALSE exit to remove the incorrect overlapping route.

## [2.7.25-beta] - 2026-10-04

### ✨ Added

- [WEB] Restyled the block inserter to resemble the Flowgorithm palette layout.

### 🐛 Fixed

- [WEB] Separated Do-loop TRUE return and FALSE exit lanes.

## [2.7.24-stable] - 2026-10-04

### ✨ Added

- [WEB] Styled the block inserter with Flowgorithm-like category headers.

### 🐛 Fixed

- [WEB] Reset title and author when creating a new empty flowchart.
- [WEB] Corrected the Do-loop TRUE return lane.

## [2.7.23-stable] - 2026-10-04

### ✨ Added

- [WEB] Added ascending and descending sorting controls to the Examples Explorer.

### 🐛 Fixed

- [WEB] Removed the example URL hash after an example is loaded.
- [WEB] Kept the changelog entries organized with Keep a Changelog categories.

## [2.7.22-beta] - 2026-10-04

### 🐛 Fixed

- [WEB] Made the mobile block inserter fully viewport-safe and scrollable.
- [WEB] Preserved recursive deletion of control-block subtrees.

## [2.7.21-beta] - 2026-10-04

### ✨ Added

- [WEB] Reworked Examples Explorer with draggable/resizable WinUI behavior, folder navigation, and sortable columns.
- [WEB] Close button now uses the standard red hover behavior.

## [2.7.20-beta] - 2026-10-04

### ✨ Added

- [WEB] Added a Windows-style Examples Explorer with favorites, name/author/content search, file type and modification columns.
- [WEB] Corrected Do-loop TRUE return trajectory.

## [2.7.19-stable] - 2026-10-04

### 🐛 Fixed

- [WEB] Corrected loop branch labels and compacted empty-loop routing.
- [WEB] Improved loop trajectory alignment for While, For and Do blocks.

## [2.7.18-stable] - 2026-10-04

### 🗑 Removed

- [WEB] Removed the examples-list JSON export action.
- [WEB] Added a live percentage indicator and tooltip to the speed slider.

## [2.7.17-beta] - 2026-10-04

### ✨ Added

- [WEB] Improved bundled example catalogue: recursive FPRG/JSON discovery, search by name/content/author, format tags, duplicates, favorites, recents, direct example URLs, and JSON metadata export.
- [WEB] Added safe replacement confirmation and empty/error states for examples.
- [WEB] GitHub Pages already redeploys automatically on every push to `main`.

## [2.7.16-beta] - 2026-10-04

### 🐛 Fixed

- [WEB] Fix loop FALSE/TRUE routing lanes.
- [WEB] Hide selection veil and order numbers for ordinary single-block selection.
- [WEB] Preserve compound conditions containing `or`, `and`, `&&`, `||`, and XML `&amp;`.

## [2.7.15-stable] - 2026-10-03

### 🐛 Fixed

- [WEB] **Hierarchical selection veil:** selecting an IF or loop selects its complete subtree in paste order. The veil now matches diamonds/loop headers, is less opaque, and places its order number at the centre of each selected block.

## [2.7.14-beta] - 2026-10-03

**Milestone 70 — Recursive Loop TRUE Clearance**

### 🐛 Fixed

- [WEB] Each nested IF or loop contributes 100px recursively to its enclosing loop TRUE lane, on top of the 140px base clearance.

## [2.7.13-beta] - 2026-10-03

**Milestone 69 — Loop Clearance, Safe Menus, and Selection Order**

### ✨ Added

- [WEB] Selected blocks display a translucent order veil and paste-order number.

### 🐛 Fixed

- [WEB] Inserter menus are clamped to the viewport.
- [WEB] Loop TRUE routing receives extra right-side clearance only for loop layouts.
- [WEB] Landscape viewports default to Flowchart Only.

## [2.7.12-beta] - 2026-10-03

**Milestone 68 — Terminal Loop Exit Lane**

### 🐛 Fixed

- [WEB] Terminal loops keep FALSE on a dedicated left exit lane to END and TRUE on a separate body-return lane; no artificial bottom horizontal connector is emitted.

## [2.7.11-beta] - 2026-10-03

**Milestone 67 — Explicit Loop Branch Lanes**

### 🐛 Fixed

- [WEB] Loop TRUE exits right and returns through the bottom vertex; FALSE exits left and continues from the merge row on a separate lane.

## [2.7.10-beta] - 2026-10-03

**Milestone 66 — Restore Branch Labels**

### 🐛 Fixed

- [WEB] True/False labels are rendered recursively for every IF and loop from the shared layout coordinates.
- [WEB] Patch beta versions may continue sequentially beyond `2.7.9-beta` (for example `2.7.10-beta`); do not jump to `2.8.0-beta` for a backward-compatible fix.

## [2.7.9-beta] - 2026-10-03

**Milestone 65 — Dialog Outside-Click and Examples Menu**

### 🔧 Changed

- [WEB] The live examples menu now supports search, grouping, scrolling, and direct opening.

### 🐛 Fixed

- [WEB] Win32-style dialogs close when the user clicks outside their window.

## [2.7.8-beta] - 2026-10-03

**Milestone 64 — Fixed Variable Watch Edge and Loop Lanes**

### 🐛 Fixed

- [WEB] Variable Watch now uses a border-box fixed side panel with no residual right gap.
- [WEB] Loop return and exit routes remain separate lanes, preventing the back-edge arrow from landing beside or over the exit path.

## [2.7.7-beta] - 2026-10-03

**Milestone 63 — Direct IF/Loop Convergence Routing**

### 🐛 Fixed

- [WEB] IF branches now meet directly at the merge point without a diamond-to-merge internal wire.
- [WEB] Loop exit flow starts at the header bottom; the loop body return remains the only back-edge.

## [2.7.6-beta] - 2026-10-03

**Milestone 62 — Merge-Point Arrow Ownership**

### 🐛 Fixed

- [WEB] IF and loop internal convergence wires no longer carry arrowheads; the next-list connector owns the single arrow beginning at the exact merge row.

## [2.7.5-beta] - 2026-10-03

**Milestone 61 — Variable Watch Edge Alignment**

### 🐛 Fixed

- [WEB] Desktop workspace padding and split-layout gaps are zeroed so the Variable Watch panel aligns flush with the application edge.

## [2.7.4-beta] - 2026-10-03

**Milestone 60 — Compact Empty Branch Routing**

### 🐛 Fixed

- [WEB] Empty IF branches and loop bodies now have zero content width during layout, preventing phantom 180px columns and oversized horizontal connectors.

## [2.7.3-beta] - 2026-10-03

**Milestone 59 — IF Merge Arrow Routing**

### 🐛 Fixed

- [WEB] IF branch elbows are plain wires; the single vertical merge continuation owns the arrival arrow, avoiding overlapping/fanned arrowheads in nested layouts.

## [2.7.2-beta] - 2026-10-03

**Milestone 58 — SEMAFORO Geometry Oracle and Live Examples**

### ✨ Added

- [WEB] `.fprg-files/**` is loaded into File > Examples through a live Vite glob.

### 🐛 Fixed

- [WEB] Loop exit and IF continuation segments in `ConnectorPlan` now terminate with explicit arrival arrows.
- [WEB] The real SEMAFORO `.fprg` fixture is covered by a numeric geometry harness.

### ✅ Validation

- [WEB] TypeScript, Vitest, production build, and `git diff --check` pass.

## [2.7.1-beta] - 2026-10-03

**Milestone 57 — Connector Plan and Profile Engine Consolidation**

### ✨ Added

- [WEB] Numeric connector-plan regression assertions covering IF branches, loops, arrow endpoints, and nested layouts.
- [WEB] The File menu loads the checked-in `.fprg-files/**` catalogue through a Vite glob, so examples are not hard-coded in the UI.

### 🐛 Fixed

- [WEB] `FlowchartCanvas` now renders `computeConnectorPlan()` directly; the SVG renderer no longer has a second geometry implementation.
- [WEB] Python, C++, Java, JavaScript, and C# are profile entries, so every target uses the same generator engine.

### ✅ Validation

- [WEB] TypeScript, Vitest (194 tests, 7 files), production build, and `git diff --check` pass.

## [2.7.0-beta] - 2026-10-02

**Milestone 56 — Full Flowgorithm Language Set + Connector Geometry Rewrite**

### ✨ Added

- [WEB] **`src/utils/languageProfiles.ts`:** Data-driven code-generation engine. Each target language is a profile of templates (`@name`, `@type`, `@expr`, `@cond`, `@start`, `@end`, `@step`, `@args`, `@declarations`) plus operator/type/quote rules; one shared tree walker renders all of them.
- [WEB] **28 new code targets** matching the Flowgorithm language dialog: Ada 95, AppleScript, AutoHotKey, Bash, Caddis Pseudocode, Fortran 2003, Groovy, IBO Pseudocode, Kotlin, Lua, MATLAB, NetRexx, Nim, Pascal, Perl, PHP, PowerShell, QBasic, Ruby, Scala, Smalltalk, Swift, Transact-SQL, TypeScript, VBA, VBA (Excel), Visual Basic .NET, Auto Pseudocode. Together with the five legacy generators (Python, C++, Java, JavaScript, C#) the picker now exposes the full `CODE_LANGUAGES` list (33 entries).
- [WEB] **Engine features:** declaration hoisting for languages that require it (Pascal `var`, Ada declarative part, Fortran), per-language variable sigils (`$` in PHP/Perl/PowerShell, `@` in Transact-SQL) applied to expressions too, per-language string-quote normalisation, `do-while` emulation for languages without one, math-library mapping (`Math.`, `math.`, `SQRT`, `Sqr`, `[Math]::Sqrt`, ...) and per-type input casting.
- [WEB] **`src/utils/flowchartLayout.ts`:** the layout engine of `FlowchartCanvas` extracted into a pure module (`computeListLayout`, `alignCoordinates`, `measureBounds`, `buildDiagram`) so geometry is unit-testable.
- [WEB] **Tests:** `languageProfiles.test.ts` (48 cases: smoke test over every target, no leaked template tokens, hoisting, sigils, quote handling, operator conversion, do-while strategies) and `flowchartLayout.test.ts` (10 cases: merge-line invariants, branch columns, bounds, deeply nested programs).

### 🔧 Changed

- [WEB] **`CodeGenerator.generate()`** accepts every target id: all five historical targets are profile-backed and every target is dispatched to `generateWithProfile()`; an unknown id returns a comment instead of `undefined`.
- [WEB] **Sidebar language picker** now lists the full `CODE_LANGUAGES` catalogue.
- [WEB] **`arenaai.md` renamed to `AGENTS.md`** and documented as the mandatory instruction file of the repository.
- [WEB] **Commit trailers:** this repository records no `Co-authored-by:` trailer and no "generated with" footer — only the `v<version>` message line plus the summary body.
- [WEB] Version bumped to `2.7.0-beta`.
- [WEB] Validation completed: TypeScript (`tsc --noEmit`), Vitest (**194 tests, 7 files, all green**) and whitespace checks.

### 🐛 Fixed

- [WEB] **`IF` branch geometry:** the merge line was computed with a different formula than the one used to draw the returning elbows, so branches used to join the spine at the wrong height and the closing wire could be drawn backwards. There is now a single source of truth: `node.bottom === node.mergeY`, asserted by the new tests.
- [WEB] **Wrong diamond metrics:** `IF_W`/`IF_H` were `150x70` while the SVG diamond is `160x64`, so every connector landed slightly inside the shape instead of on its vertex.
- [WEB] **Arrowheads:** the `#arrow` marker used `refX="6"` with an 8-unit tip, pushing the tip past the line end (arrowheads fell inside the blocks). It is now `refX="10"` on a 10-unit tip, so the tip lands exactly on the shape border.
- [WEB] **Disappearing "+" inserters:** connectors and inserters were painted in the same layer, under the blocks, so any inserter close to (or overlapping) a block was hidden by it. Inserters now live on their own SVG layer painted above every block, they keep a constant screen size when the canvas is zoomed out, and they are tagged `data-export-remove` so PNG/PDF exports stay clean.
- [WEB] **Canvas centring:** the viewBox is now derived from the real horizontal bounds of the drawing instead of a guessed `width * 1.5 + 200`.

### 🏗 Architecture invariants

- [WEB] The canvas never recomputes branch geometry while drawing: connectors are derived exclusively from the coordinates stored by `alignCoordinates()`.
- [WEB] A code target never hard-codes a tree walk: it only declares templates.
- [WEB] Every new target must be added to both `PROFILES` and `CODE_LANGUAGES`, and it must pass the per-language smoke test.

## [2.6.19-beta] - 2026-08-02

**Milestone 59 — GitHub Pages Artifact and Version Detection Fix**

### 🐛 Fixed

- [WEB] **GitHub Pages artifact:** `.github/workflows/deploy-pages.yml` now copies `404.html` and `version.txt` into `dist` before the Pages artifact is uploaded.
- [WEB] **Version detection:** `Header.tsx` reads the deployed `version.txt` using `import.meta.env.BASE_URL`, with the build-time Vite value and `0.0.0-UNKNOWN` as safe fallbacks.
- [WEB] Version bumped to `2.6.19-beta`.

## [2.6.18-beta] - 2026-08-02

**Milestone 58 — Custom 404 Page Added**

### ✨ Added

- [WEB] **`404.html`:** Branded, theme-aware (light/dark) "Page Not Found" page for GitHub Pages, styled to match the Flowonline2 design and colors.
- [WEB] Version bumped to `2.6.18-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

## [2.6.17-beta] - 2026-08-02

**Milestone 57 — README Badges Updated**

### 🔧 Changed

- [WEB] **README.md license badge:** Updated to the `0066cc` blue variant with a `link` pointing to the `LICENSE` file and `cacheSeconds=60`.
- [WEB] **README.md version badge:** Updated to the `009933` green color with `cacheSeconds=60`.
- [WEB] Version bumped to `2.6.17-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

## [2.6.16-beta] - 2026-08-02

**Milestone 56 — Milestone Log Reordering & Heading Unification**

### 🔧 Changed

- [WEB] **Milestone ordering:** All 60 milestone entries in this section are now ordered chronologically (oldest → newest) by semantic version, instead of the previous mixed layout where milestones 1–39 used `###` headings (with 33/34 swapped and a descending 39–45 tail) and milestones 40–55 sat outside the section as `##` headings in reverse order.
- [WEB] **Heading unification:** Every milestone now uses a `### Milestone` heading (inner `### Added/Changed/Fixed` demoted to `####`) so the section hierarchy is consistent.
- [WEB] **No content removed or renamed:** every milestone entry was preserved verbatim; only ordering and heading levels changed. The section-5 annotation was updated from 2.6.10-beta to 2.6.15-beta.
- [WEB] Version bumped to `2.6.16-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

## [2.6.15-beta] - 2026-08-02

**Milestone 55 — Disclaimer Icon Replaced with Bookmark-Tabs SVG**

### 🔧 Changed

- [WEB] **Disclaimer icon:** The Help-menu Disclaimer entry (desktop `Header.tsx`, mobile `MobileToolsView` / `MobileSidebar`) now uses `IconBookmarkTabs` (stacked pages with colorful bookmark tabs, emoji-style) instead of the balance-scale `IconScale`. The obsolete `IconScale` component was removed.
- [WEB] Version bumped to `2.6.15-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

### 🏗 Architecture invariants

- [WEB] All Help-menu policy entries keep emoji-derived SVG icons for cross-platform consistency.
- [WEB] Desktop and mobile help surfaces stay in sync.

## [2.6.14-beta] - 2026-08-02

**Milestone 54 — Disclaimer in Help Menu + MANUAL Link Fixes + Tighter Menu Bar**

### 🔧 Changed

- [WEB] **MANUAL.md:** All `Flowgorithm` mentions now link to https://flowgorithm.org/ ; Security/Privacy/Disclaimer links in all 5 language sections now use full GitHub blob URLs instead of relative `docs/` paths.
- [WEB] **Help menu (desktop):** New `Disclaimer` entry with `IconScale` (golden balance-scale SVG) opening a WinUI dialog that dynamically loads `docs/DISCLAIMER.md` (GitHub remote → local → hardcoded fallback), mirroring Security/Privacy.
- [WEB] **Help (mobile):** `Disclaimer` item in the Tools Help card (`MobileToolsView`) and navigation drawer (`MobileSidebar`), wired in `MobileApp`.
- [WEB] **Translation keys:** `disclaimerPolicy` / `disclaimerRepoLoaded` / `disclaimerFallbackLoaded` for all 23 languages in `Header.tsx`.
- [WEB] **Menu bar spacing:** menu buttons `px-[6px]` (was `px-[10px]`), wrappers `ml-0.5` (was `ml-1`).
- [WEB] Version bumped to `2.6.14-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

### 🏗 Architecture invariants

- [WEB] All document dialogs share the same fetch pattern and StatusDot source indicators.
- [WEB] Desktop and mobile help surfaces stay in sync.

## [2.6.13-beta] - 2026-08-02

**Milestone 53 — Disclaimer Document Added**

### ✨ Added

- [WEB] **`docs/DISCLAIMER.md`:** Multilingual disclaimer (no warranty, no liability, educational purpose, third-party content) in the same languages as the README (EN, IT, DE, FR, ES) with an initial language index, mirroring the SECURITY.md/PRIVACY.md structure. Explicitly quotes and implements AGPL-3.0 license sections **15 (Disclaimer of Warranty)** and **16 (Limitation of Liability)**.
- [WEB] **README.md / MANUAL.md:** Policies links extended to include the Disclaimer in all language sections.

### 🔧 Changed

- [WEB] Version bumped to `2.6.13-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

### 🏗 Architecture invariants

- [WEB] Documentation-only change — no functional impact.

## [2.6.12-beta] - 2026-08-02

**Milestone 52 — Security Acknowledgment Window Updated to 2 Weeks**

### 🔧 Changed

- [WEB] **`docs/SECURITY.md`:** The vulnerability-report acknowledgment window changed from 72 hours to **2 weeks** in all five language sections (EN, IT, DE, FR, ES).
- [WEB] Version bumped to `2.6.12-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

### 🏗 Architecture invariants

- [WEB] Documentation-only change — no functional impact.

## [2.6.11-beta] - 2026-08-02

**Milestone 51 — Security & Privacy Policies Linked in Help Menu**

### ✨ Added

- [WEB] **Help menu entries (desktop):** `Security Policy` and `Privacy Policy` items added to the `Help` dropdown in `Header.tsx`, opening WinUI dialogs that dynamically load `docs/SECURITY.md` and `docs/PRIVACY.md` from the official GitHub repository (with local `./docs/` fallback), mirroring the existing Manual/Changelog dialog pattern.
- [WEB] **Help entries (mobile):** `Security Policy` and `Privacy Policy` items added to `MobileToolsView` Help card and `MobileSidebar`, loading the docs via `MobileApp.tsx` (docs map refactor: `manual` / `changelog` / `security` / `privacy`).
- [WEB] **New SVG icons:** `IconShield` and `IconLock` in `EmojiIcons.tsx`.
- [WEB] **Translation keys:** `securityPolicy` / `privacyPolicy` / `securityRepoLoaded` / `securityFallbackLoaded` / `privacyRepoLoaded` / `privacyFallbackLoaded` for all 23 languages in `Header.tsx`.
- [WEB] **MANUAL.md:** EN/IT/DE/FR/ES sections now link to the policies.

### 🔧 Changed

- [WEB] Version bumped to `2.6.11-beta`.
- [WEB] Validation completed: TypeScript, Vitest, production build, and whitespace checks.

### 🏗 Architecture invariants

- [WEB] All document dialogs follow the same fetch pattern (GitHub remote first, local fallback, hardcoded fallback last).
- [WEB] Desktop and mobile help surfaces stay in sync.

## [2.6.10-beta] - 2026-08-02

**Milestone 50 — Security & Privacy Policies**

### ✨ Added

- [WEB] **`docs/SECURITY.md`:** Multilingual security policy (supported versions, private vulnerability reporting via GitHub Security Advisories, disclosure policy, scope) in the same languages as the README (EN, IT, DE, FR, ES) with an initial language index.
- [WEB] **`docs/PRIVACY.md`:** Multilingual privacy policy (client-side only, no personal data, local storage, third-party hosting, user choices) in the same languages as the README (EN, IT, DE, FR, ES) with an initial language index.

### 🔧 Changed

- [WEB] **CHANGELOG grouping:** Releases `2.6.5-beta` through `2.6.10-beta` (the AGPL-3.0 license migration + wording pass series) grouped into a single changelog section.
- [WEB] Version bumped to `2.6.10-beta`.

### 🏗 Architecture invariants

- [WEB] No functional change — documentation only.
- [WEB] Validation completed: TypeScript, 136 Vitest tests, production build, and whitespace checks.

## [2.6.9-beta] - 2026-08-02

**Milestone 49 — License Spelling Unified to AGPL-3.0**

### 🔧 Changed

- [WEB] **Spelling unified:** All references previously written as `AGPL 3.0` are now written `AGPL-3.0` (standard SPDX-style spelling) across source, translations (23 languages), docs, and metadata.

### 🏗 Architecture invariants

- [WEB] No functional change — only spelling/metadata.
- [WEB] Validation completed: TypeScript, 136 Vitest tests, production build, and whitespace checks.

## [2.6.8-beta] - 2026-08-02

**Milestone 48 — Attribution Phrases End at AGPL-3.0**

### 🔧 Changed

- [WEB] **Attribution phrases shortened:** The developer attribution sentences in `README.md` and `MANUAL.md` (English + Italian) now stop at `under/sotto AGPL-3.0.` instead of continuing with a trailing description clause.

### 🏗 Architecture invariants

- [WEB] No functional change — only documentation wording.
- [WEB] Validation completed: TypeScript, 136 Vitest tests, production build, and whitespace checks.

## [2.6.7-beta] - 2026-08-02

**Milestone 47 — Language Label Kept in English**

### 🔧 Changed

- [WEB] **Language selector label is now always English:** The desktop header toolbar label (`Header.tsx`), the language picker dialog title (`Select Language`), the mobile menu language entry, and the source-code language label in `Sidebar.tsx` no longer localize the word `Language` — it always renders as `Language` / `Select Language`.

### 🏗 Architecture invariants

- [WEB] No functional change — only UI wording.
- [WEB] Validation completed: TypeScript, 136 Vitest tests, production build, and whitespace checks.

## [2.6.6-beta] - 2026-08-02

**Milestone 46 — License Wording Simplification to AGPL-3.0**

### 🔧 Changed

- [WEB] **License wording simplified:** All long-form license references replaced with the plain text `AGPL-3.0` across source, translations, docs, and metadata. `package.json` / `package-lock.json` `license` field is now `AGPL-3.0`; version bumped to `2.6.6-beta`.

### 🏗 Architecture invariants

- [WEB] No functional or UI change — this is a pure licensing/metadata wording pass.
- [WEB] Validation completed: TypeScript, 136 Vitest tests, production build, and whitespace checks.

## [2.6.5-beta] - 2026-08-02

**Milestone 45 — License Migration to AGPL-3.0**

### 🔧 Changed

- [WEB] **Full project license migration:** Every remaining pre-migration license reference was replaced with AGPL-3.0, matching the updated `LICENSE` file.
- [WEB] **`package.json` / `package-lock.json`:** `license` field updated to AGPL-3.0; version bumped to `2.6.5-beta`.
- [WEB] **`src/components/Header.tsx`:** Hardcoded fallback license text and its variable renamed from `gplLicenseTextFallback` to `agplLicenseTextFallback`.
- [WEB] **`src/utils/translations.ts` + `src/types/flow.ts`:** Translation catalog key `gplLicenseTextFallback` renamed to `agplLicenseTextFallback` in all 23 languages with updated AGPL text.
- [WEB] **`src/utils/codeGenerator.ts` / `codeGenerator.test.ts`:** Generated-code headers now cite AGPL-3.0.
- [WEB] **`src/utils/fprgParser.ts`:** `.fprg` `about` attribute now reads `Created with Flowonline2 - PiBOH under AGPL-3.0`.
- [WEB] **`src/mobile/MobileApp.tsx`:** About text now reads `Licensed under AGPL-3.0.`
- [WEB] **Docs:** `README.md`, `MANUAL.md` (incl. stale Italian MIT line), `CHANGELOG.md`, `arenaai.md`, and `docs/aimode.md` (24 languages + JSON-LD `agpl-3.0.html` URLs) all updated to AGPL-3.0.

### 🏗 Architecture invariants

- [WEB] No functional or UI change — this is a pure licensing/metadata migration.
- [WEB] Validation completed: TypeScript, 136 Vitest tests, production build, and whitespace checks.

## [2.6.4-beta] - 2026-08-01

**Milestone 44 — WinUI Close Button Pointer Fix**

### ✨ Added

- [WEB] **`src/components/WinUIDialog.test.ts`:** Regression coverage confirms that pointer interaction on the `X` invokes `onClose`.

### 🐛 Fixed

- [WEB] **Resizable WinUI close buttons:** The title-bar close button now stops its `pointerdown` event before it reaches the draggable title bar. This prevents `setPointerCapture()` and `preventDefault()` from suppressing the button's click event.

### 🏗 Architecture invariants

- [WEB] Dialog dragging, manual resizing, default-size reset, and `.fprg` opening/saving remain unchanged.
- [WEB] Validation target: TypeScript, 136 Vitest tests, production build, and whitespace checks.

## [2.6.3-beta] - 2026-08-01

**Milestone 43 — Device-Aware Mobile Detection**

### ✨ Added

- [WEB] **`src/mobile/useViewport.test.ts`:** Regression tests for resized desktop windows, desktop touchscreens, Android, iPhone, iPadOS desktop mode, and mobile landscape.

### 🐛 Fixed

- [WEB] **Desktop resize classification:** `src/mobile/useViewport.ts` no longer treats a desktop browser with a narrow CSS window as mobile. The decision combines User-Agent/platform identity, touch capability, screen dimensions, CSS viewport dimensions, and portrait orientation.
- [WEB] **Touchscreen desktops:** Windows/macOS/Linux desktop browsers with touch support remain on the desktop layout instead of entering the rotated mobile surface.
- [WEB] **iPadOS desktop mode:** Safari reporting `MacIntel` is recognized as a mobile/tablet device only when touch points are available; a coarse pointer alone does not reclassify a Mac desktop.
- [WEB] **Landscape handling:** A mobile device already in landscape is not rotated a second time.

### 🏗 Architecture invariants

- [WEB] Desktop behavior is preserved when resizing a desktop browser window.
- [WEB] `.fprg` opening, parsing, serialization, and saving behavior is unchanged.
- [WEB] Validation completed: TypeScript, 135 Vitest tests, production build, and whitespace checks.

## [2.6.2-beta] - 2026-08-01

**Milestone 42 — AI-Mode Language Index**

### ✨ Added

- [WEB] **`docs/aimode.md` language index:** Added a compact three-column Markdown table at the top of the document linking directly to all 24 localized sections.
- [WEB] **Stable language anchors:** Added explicit `lang-*` anchors for every section, including accented, CJK, Cyrillic, RTL, and symbol-based headings, so navigation does not depend on renderer-specific slugification.

### 🔧 Changed

- [WEB] **Version synchronization:** Bumped the canonical release metadata to `2.6.2-beta` across `version.txt`, package metadata, `CHANGELOG.md`, `arenaai.md`, and `docs/aimode.md`.

### 🏗 Architecture invariants

- [WEB] Documentation-only change; no application runtime or `.fprg` parsing/serialization behavior changed.
- [WEB] All 24 localized GEO and JSON-LD sections remain complete and in the original order.

## [2.6.1-beta] - 2026-08-01

**Milestone 41 — Mobile Surface Compatibility and Interaction Hardening**

### 🔧 Changed

- [WEB] **Shared desktop surface on mobile:** Portrait mobile viewports reuse the existing `MainLayout` inside a scoped landscape presentation wrapper. Landscape touch devices are not rotated twice.
- [WEB] **Viewport detection:** `useViewport` now handles touch orientation changes, resize events, and browsers without `matchMedia`.

### 🐛 Fixed

- [WEB] **localStorage persistence:** Clearing saved data cancels pending debounced writes in both modes, preventing the removed backup from being recreated immediately. The optional current-work Flag remains disabled by default.
- [WEB] **WinUI dialogs:** Dragging and manual resizing use Pointer Events for mouse, pen, and touch support, including coordinate conversion inside the rotated surface.
- [WEB] **CSS compilation:** Removed the stray closing brace that blocked the production build.

### 🏗 Architecture invariants

- [WEB] `.fprg` opening, parsing, serialization, and saving behavior is unchanged.
- [WEB] Desktop behavior remains outside the `.desktop-mobile-mode` scope.
- [WEB] Validation completed: TypeScript, 126 Vitest tests, production build, and whitespace checks.

## [2.6.0-beta] - 2026-08-01

**Milestone 40 — Mobile Interface Rebuild**

### ✨ Added

- [WEB] **Touch-friendly mobile shell:** Rebuilt the mobile interface under `src/mobile/` with a top app bar, navigation drawer, bottom navigation, cards, dialogs, FAB controls, consistent spacing, classic elevation, and touch-sized controls. The desktop interface remains unchanged.
- [WEB] **Dedicated mobile flow renderer:** `MobileCanvasView.tsx` now renders an isolated accessible statement tree with explicit TRUE/FALSE branches and loop bodies. It does not import or mount the desktop `FlowchartCanvas` or `BlockNode` components.
- [WEB] **Optional storage Flag:** Mobile clear-localStorage keeps the active work by default. A user-controlled Flag can explicitly clear the current flowchart as well.
- [WEB] **Mobile editing and export:** The canvas exposes a block-type picker for all supported statements, nested branch/body insertion, deletion, and a typed block editor. A persistent mobile SVG target keeps SVG, PNG, and PDF export working from every mobile view.

### 🐛 Fixed

- [WEB] **Drawer accessibility:** A closed mobile drawer is unmounted, so hidden navigation controls cannot receive keyboard focus.
- [WEB] **Mobile action wiring:** Tools keeps file operations, exports, language selection, community links, execution controls, and storage actions connected to existing application state and helpers.
- [WEB] **Version consistency:** The canonical application version is `2.6.0-beta` in `version.txt`, package metadata, changelog, and release documentation. No `BETA` prefix is used in the version value.

### 🏗 Architecture invariants

- [WEB] Desktop components and desktop styles were not modified by this milestone.
- [WEB] Mobile selectors are scoped to the mobile surface and do not alter the desktop layout.
- [WEB] Project source strings and operational documentation for this milestone are written in English.
- [WEB] Validation: `npx tsc --noEmit`, `npx vitest run` (126 tests), and `npm run build` all pass.

## [2.5.9-beta] - 2026-07-21

### 🔧 Changed

- [WEB] **CHANGELOG fixup:** added the missing 2.5.8-beta section that the prior commit (`e17ad28`) shipped without. Also bumps version one more step to 2.5.9-beta per ad-ogni-messaggio rule.

### 🏗 Architecture invariants

- [WEB] Pure documentation catch-up; no source-code change.
- [WEB] 126/126 vitest still passing. tsc --noEmit clean.

## [2.5.8-beta] - 2026-07-21

### 🔧 Changed

- [WEB] **MobileTabBar.tsx deletion finally committed:** staging-state orphan from Phase 5 sidebar-drawer rework now resolved (file had been rm'd but never git rm'd + committed). Captured via `git rm` + commit so `git status --short` returns to a known-clean baseline.
- [WEB] **LF/CRLF drift ghosts purged:** 7 src/ files showed ` M` due to line-ending noise from earlier `sed -i` ops; reset via `git checkout HEAD --` (no content change since `git diff` was empty on every file). Imported files: App.tsx, Console.tsx, FlowchartCanvas.tsx, WinUIDialog.tsx, FlowContext.tsx, codeGenerator.ts, translations.ts.

### 🏗 Architecture invariants

- [WEB] MobileTabBar.tsx deletion has zero downstream importers (verified by `grep -rn "MobileTabBar" src/` returning NONE).
- [WEB] 126/126 vitest still passing. tsc --noEmit clean.

## [2.5.7-beta] - 2026-07-21

### 🔧 Changed

- [WEB] **Lifecycle-prefix strip pass (followup):** completed the remaining cleanup that the prior commit (e1bbbf1) only partially executed. Confirmed the 8 CHANGELOG.md inline refs and 5 src/components/{Header,BlockNode}.tsx comments are stripped (`**Version:** Bumped to 2.3.1.`, `(2.0.12 / 2.1.0 New feature!)`, etc.). Enhanced regex now covers bare `RC` form too.

### 🏗 Architecture invariants

- [WEB] No source-code behavioral changes; only docstring + prose references altered.
- [WEB] 126/126 vitest still passing. tsc --noEmit clean.

## [2.5.5-beta] - 2026-07-21

### 🐛 Fixed

- [WEB] **Inserter menu count badges:** Both left-click and right-click paste rows now suppress the `(N)` clipboard count when `copiedBlocks.length === 0`, preventing visually misleading `Paste (0)` labels.
- [WEB] **Dead import:** Removed unused `IconPlus` import from `FlowchartCanvas.tsx` (resolved TS6133 leftover from the Phase 5.2 inserter rewrite).

### 🔧 Changed

- [WEB] **v-prefix release prep:** Anchored the auto-release workflow on the fresh `2.5.6-beta` tag (previous v-prefix commit was on `v2.5.4-beta`). No code changes; this entry exists purely to record the schematic-version bump and trigger the next `[bot]` GitHub release.

## [2.5.4-beta] - 2026-07-21

### 🐛 Fixed

- [WEB] **Single-step "Add block" UX (Phase 5.2).** Clicking the inserter arrow on the canvas now opens ONE menu showing both **Paste** (the clipboard count, with Ctrl+V shortcut hint) and **New block** (the 10-type grid). The previous two-step prompt ("paste or new?" then a second picker) is gone. Same applies to the right-click context menu on the inserter: it now shows JUST "Paste Block" with the clipboard count and Ctrl+V hint, since left-click already provides the unified insert menu.

### 🏗 Architecture invariants

- [WEB] Desktop and mobile bundles unchanged except for the targeted FlowchartCanvas.tsx edits.
- [WEB] The Paste row is disabled (`disabled={copiedBlocks.length === 0}`) when no blocks have been copied, preserving the existing UX for that case.
- [WEB] Viewport coordinates of the popup (`activeInserter.x / y`) are unchanged — no layout regression.

## [2.5.3-beta] - 2026-07-21

**Milestone 45 — Re-release 2.5.3-beta**

### 🔧 Changed

- [WEB] **Version bumped** from `2.5.2-beta` → `2.5.3-beta` to escape the broken `2.5.2-beta_bot` tag the auto-release workflow already published on the broken commit `f516b39`. The next v-prefix release will re-create a clean tag on a working HEAD.
- [WEB] **User action required:** Manually yank the broken `2.5.2-beta_bot` release via the GH Releases UI.

### 🐛 Fixed

- [WEB] `src/components/Header.tsx`: reverted `export const menuTranslations` to `const` (TS1184 because it was inside the function body).
- [WEB] `src/mobile/MobileSidebar.tsx`: corrected the same `}`→`]` useMemo close typo carried over from the full rewrite.
- [WEB] `src/mobile/MobileApp.tsx`: six fixes — strip dead `<IconCode size={1} />` watermark block + its import; add `message=""` to all 3 WinUIDialog overlays (required prop); refactor `mt` useMemo to cast `catalogs as any` first then index; drop unused `openerRef`; restore `MobileLanguageSheet` to its 2-prop minimal shape. 126/126 vitest passing.

### 🏗 Architecture invariants

- [WEB] Desktop bundle byte-for-byte unchanged except for Header.tsx initial-state change.
- [WEB] Mobile bundle: 12 → 11 files (`MobileTabBar.tsx` removed). All selectors strictly scoped to `.m-root`.

## [2.5.2-beta] - 2026-07-21

**Milestone 44 — Mobile UX Rework (Phase 5) — Sidebar Drawer + Slim Execution Topbar + Vite Version Injection**

### ✨ Added

- [WEB] **`src/mobile/MobileSidebar.tsx`** (~301 lines): backdrop-dimmed slide-in drawer from the LEFT over `.m-root`. Width `min(320px, 88vw)`. Body-scroll lock while open. Each main row supports `tap-the-row-to-navigate` (also closes drawer) OR `tap-the-chevron-to-expand` (reveals a sub-list). Help section is pinned at the footer with its own `aria-expanded` chevron. RTL-safe via `dir` attribute read from language.
- [WEB] **MobileSidebar a11y (Phase 5.1 patch):** ESC closes drawer (`window.addEventListener('keydown', onKey)` inside a useEffect keyed on `[props.open, props.onClose]`). Focus moves to the close button on open (`closeBtnRef.current?.focus()` inside `requestAnimationFrame`) and restores to the opener (`document.activeElement` snapshot) on close. Body-scroll lock + cleanup. Focus trap is naive but satisfies the standard drawer contract.
- [WEB] **`vite.config.ts` version.txt loader:** synchronous `fs.readFileSync(path.resolve(process.cwd(), 'version.txt'), 'utf-8')` at Vite config-load time; trimmed string inlined into the React bundle as `import.meta.env.VITE_APP_VERSION` via `define`. Falls back to `'0.0.0-UNKNOWN'` if the file is missing/unreadable. Verified at `npm run build` and `npm run dev`.
- [WEB] **`src/mobile/MobileApp.tsx` Path-C sidebar-action wiring:** 270-line orchestrator now owns a hidden file-input ref for `.fprg` load, 3 `<WinUIDialog>` overlays (About / Manual-from-GitHub / Changelog-from-GitHub), and a `<MobileLanguageSheet>` re-use. New / Open / Save .fprg / Backup JSON / Export SVG+PNG+PDF / Clear Local Storage all route to useFlow + `FprgParser` + `exportUtils` directly. Bug / Feature / Fork buttons `window.open` to GitHub.

### 🔧 Changed

- [WEB] **Mobile UI:** Bottom 5-tab navigation rail **eliminated**. New layout: a single 52px top bar with a `☰` hamburger button on the **left** + Run/Step/Pause/Stop execution controls on the **right**. A slide-in sidebar drawer hosts every other option.
- [WEB] **Top bar height:** 60px → 52px. Brand chip + subtitle removed; execution controls now have the entire visible top bar to themselves and stay reachable from any view.

### 🐛 Fixed

- [WEB] **`src/components/Header.tsx` `appVersion` initial state** was hardcoded `'0.0.0-UNKNOWN'` and only ever overwritten by an unreliable GitHub raw fetch. Now sourced from `import.meta.env.VITE_APP_VERSION` at first render. `version.txt` is the **single source-of-truth** for both the in-app About dialog and the `.fprg` filename prefix.

### 🗑 Removed

- [WEB] **`src/mobile/MobileTabBar.tsx`** (and its CSS block): eliminated; the bottom 72px tab strip is gone. `<main>` view now fills the full viewport below the topbar — zero dead space.
- [WEB] **Debug watermark** in MobileApp (was a `<div data-component="MobileApp" data-version=...>` placeholder). Redundant with the actual topbar.

### 🏗 Architecture invariants

- [WEB] **Desktop bundle byte-for-byte unchanged** except for one keyword in `Header.tsx` (`const menuTranslations` → `export const menuTranslations` so the mobile sidebar can render the same labels).
- [WEB] Mobile bundle: 12 → 11 files (`MobileTabBar.tsx` removed). Every selector strictly scoped to `.m-root`.
- [WEB] 126/126 vitest passing. `tsc --noEmit` clean.

## [2.5.1-beta] - 2026-07-21

**Milestone 43 — localStorage clear bug fix + "Flag: Also clear current work" toggle**

### ✨ Added

- [WEB] **`src/mobile/MobileToolsView.tsx`** — `'Flag: Also clear current work'` toggle inside the WinUI confirmation dialog. Off by default. UI: a red-bordered `FLAG` pill + a 18×18 checkbox with `accent-color: #dc2626`. When activated, the dialog border + body become red-tinted and `clearLocalStorage({ alsoClearCurrentWork: true })` is invoked; toast switches from `"legacy saved program removed ✓ (current work kept)"` to `"localStorage fully cleared ✓ (including current work)"`. Also resets `alsoClearCurrent` to false on both `onClose` and after `onOk` so the next clear starts with the conservative default.

### 🐛 Fixed

- [WEB] **`src/context/FlowContext.tsx`** — `clearLocalStorage` no longer silently lets the 500ms debounced save resurrect the cleared state. The implementation is restructured into two phases split across the `try/catch` boundary:
    *   **Phase A (inside try):** `window.localStorage.removeItem(STORAGE_KEY)` always; if `opts.alsoClearCurrentWork === true`, also `clearTimeout(saveTimeoutRef.current)` + overwrite `latestSaveRef.current = { statements: [], programTitle: 'Untitled Program', programAuthor: '' }` + removeItem `AUTHOR_KEY` / `'flowonline2_mobile_view'` / `'flowonline2_autosave'`. On any thrown error: `console.warn` + early `return`.
    *   **Phase B (outside try):** if `alsoClearCurrentWork`, run `setStatements([])` / `setProgramTitleState('Untitled Program')` / `setProgramAuthorState('')` / `setUndoStack([])` / `setRedoStack([])` / `setSelectedBlockIds([])` / `stopRun()`. Never partial.
- [WEB] A failed localStorage write (private mode / quota) no longer half-clears the user's chart — it leaves the in-memory state intact.
- [WEB] Default no-arg `clearLocalStorage()` behavior is preserved (backward-compatible with the existing desktop call site at `Header.tsx:2123`).

### 🏗 Architecture invariants

- **`clearLocalStorage` is the single source of truth** for "clear storage" — UI components must not call `localStorage.removeItem` directly. Future persisted keys (layout, colorScheme, etc.) belong in this function, not at any call site.
- Mobile `MobileToolsView.handleClearLocalStorage` is now a thin wrapper that just translates UI state to the optional flag; no manual `removeItem` calls remain in component code.
- Desktop (`Header.tsx:2123`) is unchanged for now — it still hits the legacy-only path. Desktop Flag-toggle parity is a candidate for the next iteration.
- `tsc --noEmit` clean; `npx vitest run` 126/126 passed.

## [2.5.0-beta] - 2026-07-21

**Milestone 41 — Mobile Bundle Phase 3 — From-Scratch Rewrite + Dot-on-Hover Status Badges + Version Fallback**

### ✨ Added

- [WEB] **`src/components/StatusDot.tsx`** — Shared desktop + mobile status component. Default state is a tiny colored dot (8px). On hover / focus / tap, smoothly expands into a pill containing the label. Touch users get a tap-and-shows-briefly behavior (auto-collapse after 2.4s, outside-click also collapses). Variants: `live` (green, optional glow), `fallback` (amber), `done` (blue), `error` (red), `info` (slate). Accessible: `role="status"`, `aria-label` always present, focusable for keyboard users.
- [WEB] **`src/mobile/mobile.css`** — Full design-token rewrite. Tokens (spacing, type scale, motion easings, shadows, color palette) defined under `.m-root`. Tab bar with animated top accent indicator, card-based sections, sheets, FAB stack. Every selector strictly scoped under `.m-root` so the desktop bundle can never pick up mobile rules.
- [WEB] **`src/mobile/MobileApp.tsx`** (rewritten) — Hoisted `RTL_LANGS` Set to module scope. Persists the user's selected tab in localStorage (`flowonline2_mobile_view`). Sets `dir='rtl'|'ltr'` on the mobile root depending on whether the active language is Persian / Arabic / Hebrew.
- [WEB] **`src/mobile/MobileTopBar.tsx`** (rewritten) — 60px sticky glassy top bar with brand + contextual title + autosave `StatusDot` + Save-JSON icon button. Persistence status derived from a cheap O(1) comparison on `(statements.length, last-id, programTitle)` instead of a full-tree JSON.stringify on every keystroke.
- [WEB] **`src/mobile/MobileTabBar.tsx`** (rewritten) — 5-tab bottom navigation rail using colorful SVG icons from the shared `EmojiIcons.tsx` library (IconChart, IconPencil, IconPlay, IconChatBubble, IconTools). Smooth animated top accent indicator on tab change. 72px tall + safe-area bottom inset.
- [WEB] **`src/mobile/MobileCanvasView.tsx`** (rewritten) — Wraps `<FlowchartCanvas>` with a top status overlay (statement count + zoom) and a bottom-right zoom FAB stack.
- [WEB] **`src/mobile/MobileEditView.tsx`** (rewritten) — Card-based sections (Selection / Clipboard / History / Canvas). Copy / Cut / Paste / Undo / Redo / Clear-canvas with proper disabled-state and a `WinUIDialog` confirm for clear (no `window.confirm`).
- [WEB] **`src/mobile/MobileRunView.tsx`** (rewritten) — Top `StatusDot` for execution state + 2×2 action grid (Run / Step / Pause / Stop) + speed slider (1–600%) + Notes section.
- [WEB] **`src/mobile/MobileConsoleView.tsx`** (rewritten) — Minimal mobile-safe wrap of the existing `<Console>`.
- [WEB] **`src/mobile/MobileToolsView.tsx`** (rewritten) — 5 card sections: Program title / author, Settings (language / color / layout), Export (SVG / PNG / PDF), Help (about+license / user manual / changelog / bug+feature / fork repository), Storage (clear localStorage). About / Manual / Changelog rows now show a per-row `StatusDot` for load state (live from repo, fallback, or idle).
- [WEB] **`src/mobile/MobileLanguageSheet.tsx`** (rewritten) — 23-language picker as a bottom sheet with colorful SVG `FlagIcon`s + a translation-accuracy warning in the sheet header.
- [WEB] **`src/mobile/MobileBottomSheet.tsx`** (rewritten) — Minor polish; functional behavior unchanged (snap points, drag-down dismiss, scroll lock, Escape-to-close, portaled to `document.body`).
- [WEB] **`CONTRIBUTORS.md`** (rewritten) — Full credits listing PiBOH (creator / maintainer) + AlexGiulioBerton (active lead collaborator) + lmarena (acknowledged model-tooling contributor) + `@arenaai` (upstream handle). Documents the `Co-authored-by:` trailer convention used in every commit.

### 🔧 Changed

- [WEB] **`src/components/Header.tsx`** — Replaced 4 colored source-status chips (version, license, manual, changelog) with `<StatusDot>` calls. The chips used to say things like "loaded from GitHub" or "fallback path" and were invasive (always rendered a pill on the page even when the user wasn't looking at them); the new dots are silent at rest and surface their label only on hover / focus / tap.
- [WEB] **Version fallback string** in `Header.tsx` is now `'0.0.0-UNKNOWN'` (both the React `useState` initial value and the final fallback after both GitHub and local fetches fail). No more hardcoded `'2.1.0'` lies — the user is told exactly when the version could not be loaded.
- [WEB] **`.ignore/.assetsai/README.md`** — Stale MIT-License mentions cleaned up (the directory is `.gitignore`'d but keeping dev's local notes consistent with the current AGPL-3.0 license reduces confusion).

### 🐛 Fixed

- [WEB] **`MobileToolsView` useEffect cleanup bug** — The 3 fetch effects (about / manual / changelog) used to return `() => { cancelled = true; }` from inside an async IIFE; `useEffect` receives a Promise and discards. The cleanup is now hoisted outside the IIFE so the `cancelled` flag flips correctly on unmount or language change. Stale state-update warnings are gone.
- [WEB] **`mobile.css !important` override** — The rule `.status-dot[data-open='true']` was forcing a slate-100 background even when `StatusDot`'s inline style set a per-variant tinted background. The `!important` is gone; the per-variant pill tint (e.g. amber for fallback) survives on expansion.
- [WEB] **`StatusDot` pill max-width** bumped 260 → 320 so longer German ("Lizenz dynamisch von GitHub geladen") + Asian license / manual labels don't truncate visibly.

### 🏗 Architecture invariants

- **Desktop bundle stays put**: only `Header.tsx` was edited, and only at the 4 source-status locations plus the version fallback string. `MainLayout` (in `App.tsx`), `FlowchartCanvas`, `Sidebar`, `Console`, `Modals`, `WinUIDialog`, `BlockNode` are byte-for-byte identical.
- **Mobile CSS stays scoped under `.m-root`** (zero desktop bleed).
- **Tests pass**: `tsc --noEmit` clean, `npx vitest run` 126/126 passed, `npm run build` succeeds.
- **State reuse**: every mobile component still pulls from `useFlow()` — no duplication of state.
- **TranslationCatalog reuse**: mobile components import the shared `translations` map from `src/utils/translations.ts`. The per-row `StatusDot` source indicators reuse the per-language i18n labels introduced in Milestone 40 (`mt.versionRepoLoaded`, `mt.licenseRepoLoaded`, `mt.manualRepoLoaded`, `mt.changelogRepoLoaded`, etc.).

## [2.4.0-beta] - 2026-07-21

**Milestone 40 — Mobile Bundle Phase 2.5 — About/Manual/Changelog i18n + RTL**

### ✨ Added

- [WEB] **`src/utils/translations.ts`** — 6 new top-level keys × 23 language entries: `aboutTitle`, `manualTitle`, `changelogTitle`, `agplLicenseTextFallback`, `manualTextFallback`, `changelogTextFallback`. The 3 `*Fallback` fields render with `white-space: pre-wrap` and provide brief load-failed messaging pointing users to LICENSE / MANUAL.md / CHANGELOG.md in the repository.
- [WEB] **`src/types/flow.ts`** — `TranslationCatalog` interface extended with 6 top-level string fields (placed after `errors`).
- [WEB] **`src/mobile/MobileToolsView.tsx`** — Pulls dialog titles + bodies from `translations[language]` (no more hardcoded English constants). Three `useState` initializers use the active language's fallback; a `useEffect([language])` resets on language switch; the three fetch effects depend on `[open, language]` so a dialog opened mid-switch re-fetches live content in the new locale. RTL direction (`dir="rtl"` for `ar`/`he`/`fa`) applied to dialog body containers.
- [WEB] **RTL support** — `RTL_LANGS = ['ar', 'he', 'fa']` module-level constant + `isRtl` derivation inside the component + per-dialog `dir` attribute. Browser bidi algorithm then renders Latin filenames (`LICENSE`, `MANUAL.md`, `CHANGELOG.md` etc.) inline correctly inside RTL script.

### 🏗 Architecture invariants

- **Desktop bundle byte-for-byte unchanged**: `Header.tsx`, `FlowchartCanvas.tsx`, `Sidebar.tsx`, `Console.tsx`, `Modals.tsx`, `WinUIDialog.tsx`, `BlockNode.tsx` — ZERO edits.
- **State reuse**: mobile components pull from `useFlow()` — no duplication.
- **TranslationCatalog reuse**: mobile components import the shared `translations` map from `src/utils/translations.ts`. Desktop `Header.tsx` keeps its inline `langTranslations` map (a Phase 2.6+ opportunity to unify).
- **CSS scoping**: every mobile selector lives under `.mobile-app-root` or `.m-*` — zero desktop bleed.
- **Bundle isolation**: changes affect mobile-side consumers; the lazy chunk continues to share its scope.

### Recovery

- [WEB] During the initial implementation pass, a Python state-machine script accidentally dropped the Persian (`fa`) entry from `src/utils/translations.ts`. The entry was recovered from `git show HEAD:src/utils/translations.ts` and re-inserted with the 6 new keys appended before the closing `  },`. Verifier: per-key grep count is 23, brace balance is 0, `tsc --noEmit` clean, `vitest run` 126/126 passed.

## [2.3.35-beta] - 2026-07-21

**Milestone 39 — Mobile Bundle Phase 2 + 3 — Views + Orchestrator + App Routing**

### ✨ Added

- [WEB] **`src/mobile/MobileTopBar.tsx`** — Sticky top bar (56px + safe-top inset). Brand + view title + dynamic status pill (idle/running/paused/done) + Save-as-JSON button. No desktop impact.
- [WEB] **`src/mobile/MobileCanvasView.tsx`** — Wraps the existing `<FlowchartCanvas>` in a touch-friendly container with a small overlay (statement count + zoom controls). Phase 2.5 will add long-press-to-action-menu detection.
- [WEB] **`src/mobile/MobileEditView.tsx`** — Selection status row + Copy / Cut / Paste / Undo / Redo / Clear-canvas rows. Reactive to `useFlow()` for `selectedBlockId`, `copiedBlock`, `canUndo`, `canRedo`.
- [WEB] **`src/mobile/MobileRunView.tsx`** — Big touch-friendly Run / Step / Pause / Stop action grid + speed slider (1–600%) + status pill. All actions disabled-with-tooltip when state doesn't allow.
- [WEB] **`src/mobile/MobileConsoleView.tsx`** — Wraps existing `<Console>` in a mobile-safe container.
- [WEB] **`src/mobile/MobileToolsView.tsx`** — Settings list: program title + author inputs (live), language picker (opens `<MobileLanguageSheet>`), color-scheme select, layout select, export menu (SVG / PNG / PDF via existing engine), About+License / User Manual / Changelog (fetched + opened in `<WinUIDialog>`), Bug-report/Fork links (open in new tab), Clear-localStorage with confirm.
- [WEB] **`src/mobile/MobileApp.tsx`** — Orchestrator: localStorage-backed view router (`flowonline2_mobile_view`), top-bar + active-view + tab-bar layout, long-press detection on the canvas container (500ms threshold + 8px movement cancel) opening the pre-existing `<MobileActionMenu>`.
- [WEB] **`src/App.tsx`** — Pure-additive directory upgrade. Imports `Suspense`, the new `useViewport` hook, and lazy-loads `./mobile/MobileApp`. Adds `AppShell` component that asks `useViewport()` and renders `<MobileApp>` on ≤767px or `<MainLayout>` on ≥768px. `MainLayout`'s existing code is byte-for-byte preserved (header imports + lazy import + AppShell added ABOVE the existing code; `<MainLayout />` reference inside `App()` swapped for `<AppShell />`).

### 🏗 Architecture invariants

- **Desktop files byte-for-byte unchanged**: `Header.tsx`, `FlowchartCanvas.tsx`, `Sidebar.tsx`, `Console.tsx`, `Modals.tsx`, `WinUIDialog.tsx`, `BlockNode.tsx` — ZERO edits.
- **State reuse**: every mobile component pulls from `useFlow()` — no duplication of state.
- **CSS scoping**: every mobile selector lives under `.mobile-app-root` or `.m-*`.  - **Bundle isolation**: `MobileApp` is `React.lazy()`-loaded inside `AppShell`. Desktop users never download `mobile.css` or any mobile component.

## [2.3.33-beta] - 2026-07-21

**Milestone 38 — Mobile Bundle Phase 1 — Foundation + Reusable Components**

### ✨ Added

- [WEB] **`src/mobile/useViewport.ts`** — Reactive hook returning `{ isMobile, width }` driven by `window.matchMedia('(max-width: 767px)')` with Safari < 14 fallback and safe resize listener cleanup.
- [WEB] **`src/mobile/mobile.css`** — All mobile-only CSS, strictly scoped under a `.mobile-app-root` class so desktop bundle is never affected.
- [WEB] **`src/mobile/MobileBottomSheet.tsx`** — Headless iOS / Material 3-style bottom sheet: snap points, swipe-down-to-dismiss, backdrop tap-to-close, body-scroll lock while open, Escape-to-close, portaled to document.body so it sits above TopBar (z-30) and TabBar (z-40).
- [WEB] **`src/mobile/MobileActionMenu.tsx`** — Block context menu as a bottom sheet (Edit / Copy / Cut / Paste / Delete). Replaces the desktop Win32 right-click.
- [WEB] **`src/mobile/MobileLanguageSheet.tsx`** — 23-language picker as a bottom sheet (with `FlagIcon` SVG flags; reuses existing component from desktop bundle — no extra dependency).
- [WEB] **`src/mobile/MobileTabBar.tsx`** — 5-tab bottom navigation (Canvas, Edit, Run, Console, Tools): 64px tall + safe-bottom inset, Material-3 active color (`#2563eb`), `role="tab"` semantics.

### 🏗 Architecture invariants

- [WEB] **Desktop is byte-for-byte untouched.** `Header.tsx`, `FlowchartCanvas.tsx`, `Sidebar.tsx`, `Console.tsx`, `Modals.tsx`, `WinUIDialog.tsx`, and existing MainLayout in `App.tsx` were not modified in this commit.
- [WEB] **No state duplication.** Mobile bundle will reuse the existing `FlowContext` hook (`useFlow`) for all state (undo/redo, copy/cut/paste, language, layout, run/step/pause/stop, etc.). Verification: only `useFlow()` is imported by the new mobile files (plus `FlagIcon` from `EmojiIcons` and `Language` from `types/flow`).
- [WEB] **CSS scoping.** All new CSS selectors are prefixed with `.mobile-app-root` or `.m-` (mobile namespace) so there is zero bleed into the desktop bundle.

### Companion-only import graph at commit time

- `MobileActionMenu.tsx` → `MobileBottomSheet.tsx`
- `MobileLanguageSheet.tsx` → `MobileBottomSheet.tsx` + `useFlow` + `FlagIcon`
- Nothing else imports these files yet. **Phase 2** will add `MobileApp.tsx` orchestrator + 5 view components (`MobileCanvasView`, `MobileEditView`, `MobileRunView`, `MobileConsoleView`, `MobileToolsView`) + `MobileTopBar`. **Phase 3** will wire viewport routing into `App.tsx` (additive — MainLayout remains unchanged).

## [2.3.32-beta] - 2026-07-21

**Milestone 37 — BETA-Classic Two-Row Mobile Header**

### 🔧 Changed

- [WEB] **`src/index.css`:** replaced the `@media (max-width: 767px) { .desktop-menu { display: none } }` rule that previously hid the classic menu bar on mobile. New behavior:
    *   `.desktop-menu` is now visible on mobile as a 44px-tall horizontally-scrollable row inside the existing menu bar (the fledgling hamburger-only fallback is now obsolete).
    *   Direct children (`.desktop-menu > div`) are kept flex-shrink: 0 with `min-height: 44px` so each menu label stays tappable (Apple/Material 44pt minimum).
    *   Inner buttons get `min-width: 44px`, `padding: 0 12px`, and `white-space: nowrap` so labels never wrap.
- [WEB] **Hamburger / slide-out hidden on mobile:** `.hamburger-btn`, `.mobile-only`, `.mobile-menu-panel`, `.mobile-menu-overlay` are now `display: none !important` at the mobile breakpoint — the menus reachable inline.
- [WEB] **No Header.tsx structural changes** required. Existing JSX already renders the desktop menus in `.desktop-menu`; flipping visibility via CSS brings them onto mobile row 2.

### Net effect on mobile (≤767px)

| Row | What renders                                    |
|-----|-------------------------------------------------|
| 1   | Window title (Flowonline2 + version + Untitled) + minimize / maximize / close |
| 2   | File · Edit · Style · Tools · Program · Help · Globe (horizontally scrollable) |
| 3   | Run · Step · Pause · Stop · undo · redo · zoom · file ops (existing desktop-toolbar, unchanged) |
| –   | Hamburger slide-out panel → hidden              |

## [2.3.31-stable] - 2026-07-21

**Milestone 36 — Auto-Release Pipeline Polish — Tag Prefix Strip + Stable Channel**

### 🔧 Changed

- [WEB] **Tag prefix removal:** `.github/workflows/auto-release.yml` derives the GitHub release tag from the *already-stripped* `NAME` rather than from the raw `version.txt`. Eliminates the `BETA_2.3.28` / `STABLE_2.3.28` prefixes in tag names.
- [WEB] **NAME derivation unchanged:** `NAME = sed -E 's/^(BETA|ALPHA|RC|STABLE)\s+//i'($VERSION) + ' [bot]'`.
- [WEB] **TAG derivation updated:** `TAG = sed 's/ \[bot\]$//' | sed 's/ /_/g'($NAME) + '_bot'`.
- [WEB] **Prerelease rule inverted:** Auto-release now sets `prerelease=false` **only** when `version.txt` *ends* with `-stable`. All other lifecycles (BETA, ALPHA, RC*, or no suffix) default to `prerelease=true` as a safe fall-back.
- [WEB] **`2.3.31-stable` lands as a Stable release** (no pre-release badge).

### Operational cheat sheet (post-2.3.31)

| `version.txt` content   | Channel    | Tag                       | Name                       |
|-------------------------|------------|---------------------------|----------------------------|
| `2.3.x-beta`       | Pre-release| `2.3.x-beta_bot`          | `2.3.x-beta [bot]`         |
| `2.3.x-alpha`      | Pre-release| `2.3.x-alpha_bot`         | `2.3.x-alpha [bot]`        |
| `2.3.x-rc1`             | Pre-release| `2.3.x-rc1_bot`           | `2.3.x-rc1 [bot]`          |
| `2.3.x-stable`     | **Stable** | `2.3.x-stable_bot`        | `2.3.x-stable [bot]`       |
| `2.3.x`                 | Pre-release| `2.3.x_bot`               | `2.3.x [bot]`              |

## [2.3.30-beta] - 2026-07-21

### 🔧 Changed

- [WEB] **Bump + auto-release workflow test:** verision bumped to `2.3.30-beta` to validate end-to-end auto-release behavior.
  - Tag derivative logic in `.github/workflows/auto-release.yml` now strips `BETA/ALPHA/RC/STABLE` prefix → expected tag `2.3.30-beta_bot` and name `2.3.30-beta [bot]`.
  - Prerelease regex `\-stable$` keeps this version marked as `prerelease=true` (pre-release channel), consistent with `2.3.29-beta`.

## [2.3.29-beta] - 2026-07-21

**Milestone 35 — P0 Memory Leak Fixes + Language Selector on Right + err:unknown**

### 🔧 Changed

**Closed P0 leaks:**
- `Sidebar.tsx`: `copyTimeoutRef = useRef<number | null>(null)` + dedicated `useEffect(() => () => window.clearTimeout(...))` unmount cleanup. `handleCopy` now clears existing ref before scheduling a new one.
- `FlowContext.tsx`: Keyboard listener converted from `[selectedBlockIds, copiedBlocks]` deps → `[]` deps + `selectedBlockIdsRef`/`copiedBlocksRef` synced each render. Listener registers ONCE on mount. Handler reads refs via `.current`, avoiding stale closures on rapid selection changes.
- `vite-env.d.ts` (new): `/// <reference types="vite/client" />\` reference so `import.meta.env?.DEV` type-checks correctly.
**UX fix:**
- `Header.tsx`: desktop-menu wrapper className `flex items-center` → `flex items-center flex-1`. Combined with `ml-auto mr-2` on the Globe pill, this anchors Globe at the right edge of the menu bar (instead of the right edge of the wrapper).
- 5 `catch (err: any)` clauses changed to `catch (err: unknown)` + `err instanceof Error ? err.message : String(err)` extraction (Header ×2, FlowContext ×2, Modals ×1).
**Known followup (NOT in this commit):**
- `Header.tsx` 4 fetch useEffects (version/LICENSE/MANUAL/CHANGELOG) lack `AbortController`. They still leak on unmount. Suggested fix: extract a `useRepoFile(url, fallback?)` custom hook so `controller` is in a single-useEffect closure (avoiding past TS scope errors when controller was inside `if (!showX)` branches).
- 6+ `console.warn` calls in Header.tsx + 4 in FlowContext.tsx remain un-gated with `import.meta.env?.DEV`. P2 production noise fix.
- Refactor opportunity: `selectedBlockIdsRef.current = selectedBlockIds;` runs on every render — could be moved into `useEffect(() => { ref.current = state }, [state])` for clarity.

## [2.3.28-beta] - 2026-07-21

**Milestone 34 — Mobile UI Hamburger + Toolbar Visibility Fix**

### 🔧 Changed

**Problem (persistent across multiple commits):** The header hamburger button and the desktop toolbar were both invisible on mobile (≤767px):
- The menu bar parent had `h-[24px]` (24px fixed), but the hamburger button is `height: 40px` from the `.hamburger-btn` CSS — button visibly overflowed the parent and was effectively hidden.
- The toolbar was hidden entirely via `@media (max-width: 767px) { .desktop-toolbar { display: none; } }`.
**Fix:**
1. `src/components/Header.tsx` (line ~2047) — Menu bar className: `h-[24px]` → `h-[44px] md:h-[24px]`. The 40px hamburger now fits cleanly inside the 44px menu bar on mobile, while desktop stays at the original 24px.
2. `src/index.css` — Removed the `.desktop-toolbar { display: none; }` rule inside the mobile media query. Replaced with mobile-friendly sizing:
   - `height: 44px; overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch;`
   - Buttons/child divs: `min-width: 44px; min-height: 44px; flex-shrink: 0;`
   - Custom 3px scrollbar inside the toolbar.
**Result:** Hamburger button AND all toolbar actions (New, Open, Save, Run, Step, Pause, Stop, Undo, Redo, Color scheme, Zoom) are now reachable on mobile. The toolbar stays at 44px tall, scrolls horizontally if too wide for the screen.

## [2.3.23-beta] - 2026-07-20

### 🔧 Changed

- [WEB] **Colorful SVG icons:** All 26 EmojiIcons.tsx components now use fixed hex colors matching emoji appearance instead of monochrome `currentColor`.
- [WEB] **New media-control SVG icons:** `IconPlay` (green), `IconStep` (blue), `IconPause` (orange), `IconStop` (red), `IconMonitor` (dark+blue).
- [WEB] **23 country flag SVGs:** Replaced all flag emojis (`FLAGS_EMOJI` constant) with `FlagIcon` component using simplified SVG flag representations (horizontal/vertical tricolors, bicolors, circles, stars). Fallback uses `IconGlobe` SVG (no emoji).
- [WEB] **Remaining emoji cleanup:** Replaced ▶⏭⏸⏹ in toolbar/dropdown with media SVG icons. Replaced 🖥️ in layout buttons with `IconMonitor`. Czech flag differentiated from Poland with blue triangle.

## [2.3.22-beta] - 2026-07-20

**Milestone 33 — Commit Naming Convention for Releases**

### ✨ Added

- [WEB] **Release commit naming rule:** All commits that should trigger the auto-release workflow MUST start with lowercase `v`. The `auto-release.yml` job condition uses `startsWith(github.event.head_commit.message, 'v')` — commits without the `v` prefix are silently skipped.

### Convention

| Prefix | Example | Release? |
|---|---|---|
| `v` | `v2.3.23: Release BETA` | ✅ Triggered |
| No `v` | `2.3.23: Fix bug` | ❌ Skipped |
| No `v` | `Fix CI pipeline` | ❌ Skipped |
**Rule for AI agents:** When bumping the version (updating `version.txt` + `CHANGELOG.md` + `AGENTS.md`), always use a commit message starting with `v` followed by the version number. Example:
```
v2.3.23: Summary of changes
```
**Rule for AI agents — commit trailers:** Commits MUST NOT contain participation
or provenance trailers: no `Co-authored-by:`, no `Signed-off-by:` added by
tooling, no "generated with" footer. The commit message is the version line plus
a plain summary body — nothing else. Contributors are credited in
`CONTRIBUTORS.md`, never through commit trailers.

## [2.3.21-beta] - 2026-07-20

**Milestone 32 — GitHub Actions CI/CD — Auto Review, Test, and Release**

### ✨ Added

- [WEB] **code-review-and-test.yml (CI):** GitHub Actions workflow triggered on push/PR to `main` and manual `workflow_dispatch`. Four sequential jobs:
    *   `lint`: Runs ESLint (`npm run lint`) with tolerant warning threshold.
    *   `typecheck`: Runs `tsc --noEmit` for strict TypeScript validation.
    *   `build`: Runs `npm run build` (depends on typecheck) and verifies `dist/` output exists.
    *   `test`: Runs `npm test` (Vitest 126 tests, depends on typecheck). Uploads failure logs as artifacts on failure.
    All jobs use Node 20, npm caching, ubuntu-latest.
- [WEB] **auto-release.yml (CD):** GitHub Actions workflow triggered on push to `main` when `version.txt` changes, or manual `workflow_dispatch` (supports draft mode).
    *   Reads `version.txt` and strips `BETA`/`ALPHA`/`RC`/`STABLE` prefix to extract the release tag (e.g., `2.3.21-beta` → tag `2.3.21-beta`).
    *   Detects prerelease flag from suffix (`alpha`/`beta`/`rc` → `prerelease: true`).
    *   Extracts the relevant section from `CHANGELOG.md` (strips suffix to match header format).
    *   Creates a GitHub Release via `softprops/action-gh-release@v2` with:
        *   **Tag:** version number with suffix (e.g., `2.3.21-beta`)
        *   **Title:** `2.3.21-beta [bot]`
        *   **Body:** Automated template with version, commit hash (linked), date, trigger info, actor, and changelog section.
    *   Uses `GITHUB_TOKEN` for authentication with `contents: write` permission.

## [2.3.20-beta] - 2026-07-20

**Milestone 31 — Emoji → SVG Conversion for Cross-Platform Consistency**

### 🔧 Changed

- [WEB] **EmojiIcons.tsx (NEW):** Created 26 SVG icon components replacing all platform-dependent emoji across the application. Each icon is a 16×16 viewBox inline SVG with `currentColor` stroke and configurable `size`/`className` props. Icons: ChatBubble, FolderOpen, Books, Palette, Refresh, Magnifier, Plus, Close, Minimize, Maximize, Warning, Error, Clipboard, Trash, Save, Document, Globe, Info, Question, Chart, Lightbulb, Wrench, Scissors, Inbox, Pencil, Code.
- [WEB] **WinUIDialog.tsx:** Replaced string emojis (ℹ️, ⚠️, ❌, ❓, ✕) in `typeColors.icon` with React SVG components. Changed `icon` type from `string` to `React.ReactNode`.
- [WEB] **Console.tsx:** Replaced 💬 emoji in header with `<IconChatBubble>`, ❌ in error messages with `<IconError>`. Console title now renders SVG icon alongside clean text.
- [WEB] **FlowchartCanvas.tsx:** Replaced all context menu emojis (📝, ✂️, 📋, ❌, 📥, ➕) with SVG components (IconPencil, IconScissors, IconClipboard, IconError, IconInbox, IconPlus).
- [WEB] **Header.tsx:** Replaced ALL 25+ emoji across menu bar, toolbar, layout buttons, and dropdown menus with SVG components. Includes window controls (─ → IconMinimize, ▢ → IconMaximize, ✕ → IconClose), file menu (📄📂💾🗑️), edit menu (✂️📋📥), view menu (🔍🔄), style menu (🎨), help menu (📋📚ℹ️💡), language selector (🌐), layout buttons (📊💬📝 → IconChart, IconChatBubble, IconCode), toolbar (📄📂💾🔍-🔍+🔄), and disclaimer (⚠️ → IconWarning). Fixed `layoutButtons` label type from `string` to `React.ReactNode`.
- [WEB] **translations.ts:** Removed legacy 💬 emoji prefix from all 23 `console.title` translations — now rendered via `<IconChatBubble>` component in Console.tsx.

### 🐛 Fixed

- [WEB] **Cross-Platform Emoji Rendering:** Emoji characters render inconsistently across operating systems and browsers (Windows shows monochrome outlines, macOS shows colorful designs, Linux may show nothing). SVG icons guarantee pixel-identical appearance everywhere.

## [2.3.19-beta] - 2026-07-20

**Milestone 30 — Unit Test Suite — Vitest, 126 Tests, 3 Critical Modules**

### ✨ Added

- [WEB] **Vitest Testing Framework:** Installed `vitest` and `jsdom` as devDependencies. Configured `vitest.config.ts` with jsdom environment, globals enabled, targeting `src/**/*.test.ts`.
- [WEB] **parser.test.ts (79 tests):** Comprehensive coverage of `ExpressionParser` — arithmetic operators (+, -, *, /, %, ^), precedence and parentheses, string concatenation (& and +), unquoted `\n` token, escape sequences, boolean literals (`true`/`false`), logical operators (`&&`, `||`, `!` + `and`/`or`/`not` keywords), relational operators (=, `==`, `!=`, `<>`, `<`, `>`, `<=`, `>=`), alphabet string comparison, variable resolution (scalar + array, case-insensitive), built-in PI constant, array indexing with bounds checking, error cases (division by zero, undefined variable, out of bounds, scalar/array misuse), and all built-in functions: `abs`, `sin`, `cos`, `tan`, `sqrt`, `log`, `log10`, `ln`, `len`/`size`, `toFixed`, `random`, `Char`, `ToCode`, `ToChar`, `ToInteger`, `ToReal`, `ToString`, `Int`, `Sgn`, `Arcsin`, `Arccos`, `Arctan`.
- [WEB] **codeGenerator.test.ts (27 tests):** Coverage of all 5 target languages (Python, JavaScript, C++, Java, C#) and all 10 block types (declare, assign, input, output, if-else, while, for, do, call, comment). Includes expression translation tests (&& → `and`, pi → `M_PI`/`Math.PI`, abs → `Math.Abs`), for-loop directions, do-while simulation in Python, multi-block programs, and edge cases (empty program, no-newline output).
- [WEB] **fprgParser.test.ts (20 tests):** `generateId` uniqueness, XML parsing for all 10 block types (including nested if direct-child isolation, `expression`/`value` attribute fallback, `ToChar(13)` → `\n` normalization), serialization (all block types, `\n` → `ToChar(13)` denormalization, XML special character escaping), and round-trip integrity (parse → serialize → parse).
- [WEB] **npm scripts:** Added `test` (`vitest run`) and `test:watch` (`vitest`) to `package.json`.

### 🔧 Changed

- [WEB] **tsconfig.json:** Added `"exclude": ["node_modules", "dist"]` for cleaner compilation.

## [2.3.18-beta] - 2026-07-20

**Milestone 29 — Critical Bugfixes — Stale Closure, Deep Clone, and IF Labels**

### 🐛 Fixed

- [WEB] **pushHistory Stale Closure (Critical):** The `pushHistory` helper in `FlowContext.tsx` was saving the undo entry using closure-captured `statements`, `programTitle`, and `programAuthor` instead of the explicit params `newStmts`, `newTitle`, and `newAuthor`. This caused undo to snapshot stale state when title/author changed. Fixed by referencing the params directly in the undo entry: `{ statements: newStmts, title: newTitle, author: newAuthor }`.
- [WEB] **JSON.parse(JSON.stringify()) → structuredClone():** Replaced 5 deep-clone sites (4 in `addBlock`, `updateBlock`, `deleteBlocks`, `pasteBlocks` + 1 in `regenerateBlockIds`) with the native `structuredClone()` API. Benefits: ~2× faster, handles edge cases (undefined, Date), and works on Transferable objects. No import needed (global API since Chrome 98, Firefox 94, Safari 15.4).
- [WEB] **Hardcoded IF Labels → Translations:** Replaced the hardcoded Italian/English `VERO (True)` and `FALSO (False)` labels in `FlowchartCanvas.tsx` with dynamic translation keys `{t.canvas.trueBranch}` and `{t.canvas.falseBranch}`. Added multilingual `trueBranch`/`falseBranch` keys to the `canvas` section of all 23 languages in `translations.ts` and the `TranslationCatalog` type in `types/flow.ts`:
    - EN: TRUE / FALSE
    - IT: VERO / FALSO
    - DE: WAHR / FALSCH
    - FR: VRAI / FAUX
    - ES: VERDADERO / FALSO
    - ZH: 真 / 假
    - JA: 真 / 偽
    - RU: ИСТИНА / ЛОЖЬ
    - AR: صحيح / خاطئ
    - (and 14 more languages)

## [2.3.17-beta] - 2026-07-20

**Milestone 28 — Keyboard Listener Memory Leak Fix**

### ✨ Added

- [WEB] **GitHub Release 2.3.17-beta:** Created via API with tag `2.3.17`.

### 🐛 Fixed

- [WEB] **Keyboard Listener Memory Leak:** The `useEffect` managing `keydown` event listener in `FlowContext.tsx` had `statements` in its dependency array. Since `statements` is a new array reference on every mutation (via `JSON.parse(JSON.stringify(...))` in every edit action: add, delete, paste, update), this caused `addEventListener`/`removeEventListener` to re-register on every single keystroke and diagram edit — generating continuous garbage collection.
- [WEB] **Fix:** Removed `statements` from the dependency array. `handleKeyDown` only uses stable callbacks (`deleteBlocks`, `copyBlocks`, `cutBlocks`, `pasteBlocks`) that internally close over the latest state via React's state updater functions. The listener now only re-registers when `selectedBlockIds` or `copiedBlocks` change.

## [2.3.16-beta] - 2026-07-20

**Milestone 27 — Logo Compression and Unused Dependency Removal**

### ✨ Added

- [WEB] **GitHub Release 2.3.16-beta:** Created via API with tag `2.3.16`.

### 🔧 Changed

- [WEB] **logo.png Compression:** Compressed from 1,573,036 bytes (1.5 MB) to 18,069 bytes (18 KB) — a 98.9% reduction. Applied to both `public/logo.png` (web app) and root `logo.png` (GitHub README). Settings: 550px width, palette PNG with 128 colors, compression level 9, quality 80, transparent background preserved. Generated via `sharp` one-time script, then cleaned up.

### 🗑 Removed

- [WEB] **Unused ESLint Plugins:** Removed `@typescript-eslint/eslint-plugin` and `@typescript-eslint/parser` (never used in the project, no ESLint config exists).
- [WEB] **package-lock.json:** Reduced by additional 1,552 lines.

## [2.3.15-beta] - 2026-07-20

**Milestone 26 — Dynamic Version Badge and GitHub Release**

### ✨ Added

- [WEB] **GitHub Release 2.3.15-beta:** First automated release created via GitHub API with tag `2.3.15`, title `2.3.15-beta`, description "Code backup", and prerelease flag.

### 🔧 Changed

- [WEB] **README.md Version Badge:** Replaced static hardcoded badge (`version-2.0.13-orange`) with dynamic shields.io GitHub Releases badge that auto-reads the latest release tag:
    ```html
    <img src="https://img.shields.io/github/v/release/PiBOH/flowonline2?include_prereleases&display_name=release&style=for-the-badge&label=VERSION">
    ```
    Now always shows the live version without manual updates.

## [2.3.14-beta] - 2026-07-20

**Milestone 25 — Dependency Cleanup**

### 🗑 Removed

- [WEB] **sharp DevDependency:** Uninstalled `sharp` (~25MB) — `favicon.ico` already generated permanently, no longer needed.
- [WEB] **Temporary Files:** Cleaned up `/tmp/icon_*.png`, `/tmp/generate_ico.js`, `/tmp/refactor_persist.py`.
- [WEB] **package-lock.json:** Reduced by 655 lines after removing all transitive sharp dependencies.

## [2.3.13-beta] - 2026-07-20

**Milestone 24 — Assets in public/ and Multi-Resolution favicon.ico**

### ✨ Added

- [WEB] **Multi-Resolution favicon.ico:** Generated `favicon.ico` (16×16, 32×32, 48×48 px, 5.6KB) from `icon.png` via `sharp`. Multi-size ICO provides maximum cross-browser compatibility (legacy IE, all modern browsers).
- [WEB] **index.html:** `favicon.ico` (`image/x-icon`) as primary favicon with `icon.png` and `logo.svg` as fallbacks.

### 🐛 Fixed

- [WEB] **Favicon Deploy:** Moved `icon.png`, `logo.svg`, `logo.png` from project root to `public/` directory. Vite only copies files from `public/` into `dist/` — before this fix, favicon assets were excluded from build output, breaking the tab icon on GitHub Pages.

### 🗑 Removed

- [WEB] One-time `generate_ico.cjs` script and duplicate root `logo.svg` cleaned up after generation.

## [2.3.12-beta] - 2026-07-20

### 🐛 Fixed

- [WEB] **Favicon Deploy:** Moved `icon.png`, `logo.svg`, `logo.png` to `public/` directory so Vite copies them to `dist/`. Before this, assets in project root were excluded from build output, breaking favicon on GitHub Pages.

## [2.3.11-beta] - 2026-07-20

**Milestone 23 — Favicon PNG and DRY Refactor**

### ✨ Added

- [WEB] **icon.png:** 500×500 transparent PNG favicon generated from `logo.svg` via `sharp-cli` for universal browser tab icon support.
- [WEB] **index.html:** `icon.png` as primary favicon, `logo.svg` as SVG fallback, `apple-touch-icon` using `icon.png`.

### 🔧 Changed

- [WEB] **DRY Refactor — persistToStorage:** Extracted duplicate localStorage save logic (previously copy-pasted in debounce effect and unmount effect) into a single `persistToStorage(s, t, a)` helper function.
- [WEB] **Unmount Error Logging:** localStorage errors during unmount save now logged via `console.warn` (previously silently ignored with empty `.catch()`).

## [2.3.10-beta] - 2026-07-20

### ✨ Added

- [WEB] **icon.png:** 500×500 transparent PNG favicon generated from `logo.svg` via `sharp-cli`.

### 🔧 Changed

- [WEB] **index.html:** `icon.png` now primary favicon, `logo.svg` as SVG fallback, `apple-touch-icon` uses `icon.png`.

## [2.3.9-beta] - 2026-07-20

**Milestone 22 — IDLE Freeze Fix and localStorage Optimization**

### 🐛 Fixed

- [WEB] **IDLE Freeze:** `localStorage.setItem` was being called synchronously on every state change, blocking the main thread. Now debounced at 500ms via `saveTimeoutRef`.
- [WEB] **Stale Closure on Unmount:** Page-close save now uses `latestSaveRef` (a `useRef` tracking the latest state) to prevent data loss — previously captured initial values via empty dependency array `[]`.
- [WEB] **Save Race Condition:** `saveTimeoutRef` now properly cleared on dependency changes to prevent stale saves overwriting newer state.

## [2.3.8-beta] - 2026-07-20

**Milestone 21 — CPU/RAM Real-Time Tab Title**

### ✨ Added

- [WEB] **CPU Usage Estimation:** Tab title now shows estimated CPU usage percentage via `requestAnimationFrame` frame timing jitter analysis (delta from expected 16.67ms vs actual frame time).
- [WEB] **RAM Display:** JS heap used memory shown in MB via Chrome `performance.memory.usedJSHeapSize` API.
- [WEB] **Format:** `Flowonline2 | CPU 2.3% | RAM 234MB` — throttled to update once per second (not every frame) to avoid overhead.

### 🔧 Changed

- [WEB] **Tab Title Format:** Simplified to `CPU X.X% | RAM XXXMB` (removed "Flowonline2" prefix for cleaner look).
- [WEB] **Cross-Browser Favicon:** Added `icon.png` fallback and `apple-touch-icon` for universal browser support (Firefox, Safari, Chrome). Kept SVG favicon for modern Chromium browsers.
- [WEB] RAM hidden on non-Chrome browsers (Firefox/Safari lack `performance.memory` API).

### 🐛 Fixed

- [WEB] rAF loop properly stopped on component unmount via `running` flag.
- [WEB] Frame deltas clamped to 100ms max to prevent tab-switch CPU spikes.

## [2.3.7-beta] - 2026-07-20

### ✨ Added

- [WEB] **CPU/RAM Tab Title:** Tab title now shows estimated CPU usage (via `requestAnimationFrame` frame timing jitter) and JS heap RAM in MB (via Chrome `performance.memory` API). Format: `Flowonline2 | CPU 2.3% | RAM 234MB`.
- [WEB] RAM hidden on non-Chrome browsers (Firefox/Safari lack `performance.memory` API).

### 🐛 Fixed

- [WEB] Title throttled to update once per second (not every frame).
- [WEB] rAF loop properly stopped on unmount via `running` flag.
- [WEB] Frame deltas clamped to 100ms max to prevent tab-switch CPU spikes.

## [2.3.6-beta] - 2026-07-19

**Milestone 20 — Dynamic Tab Title, Favicon, and Menu Polish**

### ✨ Added

- [WEB] **Dynamic Tab Title with Memory:** Browser tab now shows JS heap memory usage (e.g., `Flowonline2 | Heap: 45/2048 MB`) via Chrome's `performance.memory` API, refreshed every 5 seconds with cleanup on unmount.
- [WEB] **Favicon from logo.svg:** Tab icon now uses the Flowgorithm 4-box logo SVG file instead of a generic green rectangle, providing proper branding in browser tabs.

### 🔧 Changed

- [WEB] **Menu Clarity:** Removed the `(MANUAL.md)` suffix from all 22 language translations of the User Manual menu entry (e.g., "User Manual..." instead of "User Manual (MANUAL.md)...") for cleaner appearance.

## [2.3.5-beta] - 2026-07-19

**Milestone 19 — Freeze Prevention, Memory Safeguards, and Logo Hardcoding**

### 🔧 Changed

- [WEB] **Hardcoded Logo SVG:** Replaced `logo_crop.png` references in title bar and About modal with the full inline SVG from `logo.svg` (Flowgorithm 4-box colored logo with gradients and glow effects), ensuring consistent rendering across all browsers.

### 🐛 Fixed

- [WEB] **License Textarea Size:** Changed from `flex-1` to explicit `h-[300px]` with proper overflow to restore full visibility of AGPL-3.0 license text in the About dialog.
- [WEB] **Execution Speed Cap:** Minimum execution delay at max speed raised from 1ms to 16ms (60 FPS cap) to prevent UI thread lockup during continuous execution.
- [WEB] **Interval Leak:** Added `clearInterval` cleanup before `setInterval` in both `startRun` and `submitInput` to prevent multiple concurrent execution timers.
- [WEB] **Console Memory Cap:** `addConsoleMessage` capped at 1000 items (FIFO removal) to prevent memory exhaustion from infinite output loops.
- [WEB] **Undo Stack Cap:** `pushHistory` undo stack capped at 50 states to prevent unbounded memory growth on large diagrams.

## [2.3.3-beta] - 2026-07-19

**Milestone 18 — Language Flags, Resize Behavior, and Logo Polish**

### ✨ Added

- [WEB] **Language Picker Flags:** Each language in the WinUI picker now displays its national flag emoji (🇺🇸 🇬🇧 🇮🇹 🇩🇪 🇫🇷 🇪🇸 🇨🇳 🇳🇱 🇵🇹 🇬🇱 🇷🇺 🇺🇦 🇨🇿 🇵🇱 🇭🇺 🇸🇮 🇯🇵 🇹🇭 🇮🇩 🇲🇳 🇦🇪 🇮🇱 🇮🇷) next to the language name for quick visual identification.
- [WEB] **Translation Disclaimer:** A notice below the language picker grid warns: "⚠️ Translations may not be 100% accurate. Some text is machine-translated."

### 🔧 Changed

- [WEB] **logo_crop.png:** Title bar and About modal now display the cropped logo image (`logo_crop.png`) instead of inline SVG for more reliable rendering.

### 🐛 Fixed

- [WEB] **Manual Resize Only:** WinUIDialog now uses `height` instead of `minHeight` CSS property, preventing automatic content-driven expansion. Windows stay at user-set size with scrollbars and can only be resized by dragging the bottom-right corner handle.

## [2.3.2-beta] - 2026-07-19

**Milestone 17 — WinUI About/Manual/Changelog Dialogs**

### 🔧 Changed

- [WEB] **About Modal → WinUIDialog:** Converted from inline JSX modal to draggable/resizable WinUI dialog (700×525 px default, resets on close).
- [WEB] **User Manual → WinUIDialog:** Converted the 800×600 px Markdown-rendered manual viewer to a draggable/resizable WinUI dialog.
- [WEB] **Changelog → WinUIDialog:** Converted the changelog viewer to a draggable/resizable WinUI dialog (750×550 px default).
- [WEB] **WinUIDialog Size Props:** Added optional `defaultWidth` and `defaultHeight` props to WinUIDialog for per-dialog custom default dimensions and proper centering.

### 🐛 Fixed

- [WEB] **Language Picker Centering:** Increased default dimensions to 480×400 px so the 22-language grid is properly centered on screen instead of appearing too low.

## [2.3.1-beta] - 2026-07-19

**Milestone 16 — WinUI Language Picker, Help Menu Links, and Selectable Text**

### ✨ Added

- [WEB] **Language Picker WinUI Dialog:** Replaced the cramped HTML `<select>` dropdown with a full WinUI dialog (`WinUIDialog.tsx`) showing all 22 supported languages in a responsive grid with current-language highlighting.
- [WEB] **Help Menu Links:** Added "Report a Bug" (→ GitHub Issues), "Request a Feature" (→ GitHub Issues), and "Fork & Contribute" (→ GitHub Fork) entries to the Help dropdown menu, all opening in new browser tabs.
- [WEB] **Selectable Modal Text:** All text in Warning, Manual, About, and Changelog modals is now user-selectable via the `select-text` CSS utility class.
- [WEB] **WinUIDialog Custom Content:** Extended `WinUIDialog` component with an optional `children` prop for rendering fully custom dialog content (used by language picker, about, manual, changelog).

### 🔧 Changed

- [WEB] **Language Selector UI:** Now a styled button in the header bar opening a WinUI dialog, replacing the unstyled `<select>` element.
- [WEB] **Translations:** Added `bugReport`, `featureRequest`, `forkContribute`, and `selectLanguage` keys to all 22 supported languages.

## [2.3.0-beta] - 2026-07-19

**Milestone 15 — 22-Language Full Localization and WinUI Export Dialogs**

### ✨ Added

- [WEB] **22 Language Menu Translations:** Full localization of all header menu labels, toolbar tooltips, export messages, and system dialogs for 22 languages: English, English (GB), Italian, German, French, Spanish, Chinese, Dutch, Portuguese, Galician, Russian, Ukrainian, Czech, Polish, Hungarian, Slovenian, Japanese, Thai, Indonesian, Mongolian, Arabic, Hebrew, and Persian.
- [WEB] **Custom Export Icons:** PNG and PDF menu items display inline SVG icons (from Icons8) instead of generic emojis for professional appearance.

### 🔧 Changed

- [WEB] **WinUI Export Feedback:** PNG/PDF export success and error messages now shown in draggable, resizable WinUI dialogs (`WinUIDialog.tsx`) instead of native browser `alert()` popups.
- [WEB] **exportUtils.ts:** `exportToPNG` and `exportToPDF` now return `Promise<ExportResult>` objects so callers can display WinUI dialogs with success/error details.
- [WEB] **Header.tsx:** Export handlers updated to `await` export results and show WinUI dialogs with appropriate messages.

## [2.2.0-beta] - 2026-07-19

**Milestone 14 — Tools Menu, Export Engines, and Author Auto-Detection**

### ✨ Added

- [WEB] **Tools Menu:** New dedicated "Tools" dropdown in the menu bar (between Style and Program) with Export SVG, Export PNG, and Export PDF options. Export entries also duplicated in the File menu.
- [WEB] **Export PNG Engine:** High-resolution PNG export (`src/utils/exportUtils.ts`) via offscreen Canvas rendering with `devicePixelRatio` HiDPI/Retina support, interactive element cleanup (removes inserter buttons and CSS classes), white background padding, and preservation of all 6 color schemes.
- [WEB] **Export PDF Engine:** PDF export via jsPDF with automatic orientation detection (landscape for wide diagrams, portrait for tall), print-quality 2x rendering, and clean formatting.
- [WEB] **Author Auto-Detection:** Author name field now persisted independently in `localStorage` (key: `flowonline_author`) and restored on next visit even after clearing the flowchart, allowing the user's name to persist across sessions.
- [WEB] **Clear LocalStorage Confirmation:** Added WinUI-styled confirmation dialog before clearing saved flowchart backup from localStorage.

### 🐛 Fixed

- [WEB] **Issue Templates Validation:** Fixed `validations` YAML key being incorrectly nested inside `attributes` in all 4 GitHub issue form templates (`bug_report-en.yml`, `bug_report-it.yml`, `feature_request-en.yml`, `feature_request-it.yml`). Moved `validations.required` to top-level form schema.

## [2.1.0-beta] - 2026-07-17

**Milestone 13 — Polish Release — Tutorial, Galleria Esempi, Export PNG & Bug Fixes**

### ✨ Added

- [WEB] **Interactive Tutorial Onboarding:** Created 8-step interactive walkthrough (`Tutorial.tsx`) that auto-shows on first visit (via `localStorage`) and can be opened from the Help menu. Includes keyboard navigation (arrows/escape), progress indicator, skip/finish controls, and "Don't show again" persistence.
- [WEB] **Example Gallery:** Built a complete gallery modal (`ExampleGallery.tsx`) with 8 built-in example programs (Hello World, Area Circle, Even/Odd, Sum 1 to N, Max of 3, Factorial, Multiplication Table, Guess the Number). Features search bar, category filters, and multilingual descriptions (EN, IT, DE, FR, ES). Accessible via **File → 📚 Example Gallery** or the 📚 toolbar button.
- [WEB] **Export PNG Image:** Added SVG-to-PNG conversion via Canvas (`handleExportPng` in `Header.tsx`). Includes interactive element cleanup, HiDPI/Retina support via `devicePixelRatio`, white background, and padding. Accessible via **File → 📸 Export PNG Image**.

### 🔧 Changed

- [WEB] **Empty Default Canvas:** Removed the pre-loaded sample program so new users start with a blank diagram (paired with the Tutorial for onboarding).
- [WEB] **GitHub Pages Configuration:** Set `base: './'` in `vite.config.ts` for relative asset paths.
- [WEB] **`.gitignore` Sanitization:** Removed obsolete entries (`.assetsai/`, `.logo-images/`, `arenaai.md`, `-e`) and added standard excludes for `node_modules/`, `dist/`, `.env`, `.ignore/`, and IDE files.
- [WEB] **Version Source Alignment:** Bumped `version.txt` and `arenaai.md` to `2.1.0` in sync.

### 🐛 Fixed

- [WEB] **Version Overwrite (Critical):** Moved `setAppVersion('2.0.13')` inside the `.catch()` block to prevent always overriding the live GitHub version.
- [WEB] **Undo Flooding on Title Edit:** Changed `setProgramTitle`/`setProgramAuthor` to update state directly without pushing history on every keystroke.
- [WEB] **Misleading Undo/Redo Messages:** Added `safeStopRun()` that checks execution status before calling `stopRun()` during undo/redo.
- [WEB] **Hardcoded IF Labels:** Replaced `'VERO (True)'`/`'FALSO (False)'` with language-specific translations.
- [WEB] **Duplicate SVG Gradients:** Made gradient IDs unique per block (`processGrad-${id}-${scheme}`) instead of per color scheme.
- [WEB] **Step Mode Lost After Input:** Added `stepModeRef` to preserve step-by-step mode after `submitInput` instead of switching to continuous run.
- [WEB] **IF Diamond Height Mismatch:** Corrected `IF_H` constant from 70 to 64 to match actual diamond SVG dimensions.
- [WEB] **Paste Button Logic:** Fixed paste disable condition to use `copiedBlock` (derived from `copiedBlocks.length > 0`).
- [WEB] **Hardcoded Console Strings:** Translated "Svuota" (Clear) and "Pronto" (Ready) to all supported languages.
- [WEB] **Browser `process.stdout.write`:** Replaced with `console.log` in `codeGenerator.ts` for browser compatibility.
- [WEB] **Interval Leak in `submitInput`:** Added cleanup of existing interval before creating a new one.
- [WEB] **SVG Export Cleanliness:** Removed inserter buttons, delete buttons, and interactive CSS classes from exported SVG/PNG images.

## [2.0.13-beta] - 2026-06-XX

### 🔧 Changed

**Milestone 11 — Keyboard Block Selection, Copy & Paste Clipboard, and Right-Click Context Menus**

- [WEB] **Keyboard Deletion and Block Selection:** Integrated single-click selection on any block shape (glowing blue dotted border) with support for pressing `Delete` or `Backspace` to instantly remove blocks.
- [WEB] **Win32 Context Menu (Tasto Destro):** Developed a complete custom desktop-style right-click context menu:
    *   **Right-clicking a block:** Opens floating menu with Edit (Modifica), Cut (Taglia), Copy (Copia), Paste After (Incolla), and Delete (Elimina) options.
    *   **Right-clicking an inserter dot:** Opens a menu to Paste Block or Insert Block.
- [WEB] **Clipboard Copy-Paste Buffering:** Created copy, cut, and paste context handlers that recursively clone blocks, regenerate all nested block IDs to prevent UUID collisions, and support Ctrl+C, Ctrl+X, and Ctrl+V keyboard shortcuts.
- [WEB] **Spacious 800x600 px User Manual Viewer:** Enlarged the MANUAL.md Win32 dialog box to exactly `800x600px` and implemented a fully-functional, custom Markdown-to-JSX compiler to render titles, blockquotes, code-snippets, lists, and tables inline with rich styles!

**Milestone 12 — Direct Branch Target Propagations and True/False Visual Correction**

- [WEB] **Nested Branch Inserter Contexts:** Fixed the missing `parentContext` parameter inside recursive `renderLinesAndArrows` calls, allowing nested inserters to correctly propagate their target IDs (`branch_end:parentId:branchType`) instead of defaulting to `'main_end'`.
- [WEB] **True/False Visual Alignment:** Corrected the inverted visual labeling of condition branches: the `thenBranch` on the left is now correctly labeled **VERO (True)** in vibrant green, and the `elseBranch` on the right is labeled **FALSO (False)** in standard contrast color, matching the standard desktop layout of Flowgorithm perfectly.

## [2.0.12-beta] - 2026-06-XX

**Milestone 10 — Auto-Scrolling, JSON Backup Upload, and Twilight Dark Themes**

### 🔧 Changed

- [WEB] **Auto-scrolling Active Executing Block:** Added a React `ref` with `useEffect` on `isHighlighted` in `BlockNode.tsx` to automatically scroll and center the active executing block within the user's viewport.
- [WEB] **Top Alignment on Load:** Added a scroll-to-top handler in `FlowchartCanvas.tsx` to center the "Main" start block whenever an algorithm is loaded.
- [WEB] **JSON Backup Upload:** Upgraded the file loader inside `Header.tsx` to automatically detect `.json` files, parse them as backup states, and populate the canvas.
- [WEB] **Inequality Operator (<>):** Mapped the alternative inequality operator `<>` directly to `!=` inside the lexical analyzer.
- [WEB] **Twilight Global Dark Mode:** Sychronized the 6 color schemes so they colorize the Variable Watch grid, Console bubbles, Source Code, and canvas workspace altogether.
- [WEB] **Auto-Open Console:** Configured the VM runner to automatically open the Console/Triple-split layout upon executing code if it was closed.
- [WEB] **Dynamic Version Badge:** Added an automatic fetch to load the live version from the remote GitHub `version.txt` file and display the loaded source as a decorative notification badge.

## [2.0.10-beta] - 2026-06-XX

**Milestone 9 — Unquoted Newlines and XML Auto-Translation**

### 🔧 Changed

- [WEB] **Unquoted Newline Constant (\\n):** Modified the string tokenizer (`src/utils/parser.ts`) to intercept unquoted `\n` characters (e.g., `text & \n & min`) and parse them directly as first-class Line Feed (`\n`) string tokens.
- [WEB] **FPRG Import/Export Normalization:** Extended `FprgParser.ts` to automatically translate all `ToChar(13)` expressions inside files loaded from the PC to unquoted `\n` constants inside the web application, and translate them back to standard `ToChar(13)` when saving/exporting.

## [2.0.9-beta] - 2026-06-XX

**Milestone 8 — Hover Slide-To-Active Menus & Global Click Closures**

### 🔧 Changed

- [WEB] **Win32 Hover Dropdown Sliding:** Added `onMouseEnter` handlers across all dropdown menu headers, allowing dropdowns to activate automatically on hover when a dropdown is already open.
- [WEB] **Global Click closures:** Created a global document `mousedown` listener to close dropdowns when clicking outside, emulating standard desktop window menus.
- [WEB] **DPI-Aware 600% Zoom Toolbar:** Added Zoom In (`🔍+`), Zoom Out (`🔍-`), zoom percentage, and Reset Zoom (`🔄`) controls on the upper-right side of the toolbar.
- [WEB] **Win32 About Dialog Sizing:** Resized the Win32 About dialog to exactly `700px` width by `525px` height.

## [2.0.8-beta] - 2026-06-XX

**Milestone 7 — Alphabetical Ordering, Newlines and UI Emulation**

### 🔧 Changed

- [WEB] **Lexicographical String Comparison:** Fixed a bug where string comparative relational operations (like checking `x < z` alphabetically) failed because the evaluator forced numeric conversions (`Number(val) < Number(right)`). Removed the numeric forcing wrappers, allowing JavaScript's native comparative operators to lexicographically compare strings and numerically compare numbers with 100% precision.
- [WEB] **ToChar(13) Carriage Return Parsing:** Pre-wrap rendering collapses `\r` (carriage return, ASCII 13) into simple whitespaces on Webkit/Blink browsers. Resolved by adding a global regex replace in the console message renderer (`src/components/Console.tsx`) converting `\r` into Line Feeds `\n`. This successfully restored beautiful, multiline output layouts in standard dialogue balloons.
- [WEB] **Toolbar "Open" (📂) Button Activation:** Fixed a React DOM reference bug where `<input type="file">` was nested inside the conditional drop-down. Moved it outside the dropdown, enabling the toolbar "Open" button to trigger file selections at all times.

## [2.0.7-beta] - 2026-06-XX

**Milestone 6 — If Nesting and Operator Compatibility**

### 🔧 Changed

- [WEB] **Equality Operator (=):** Flowgorithm allows a single `=` to represent comparison (equality) in conditions (e.g. `If x = 5`). Added tokenization mapping to convert a single `=` to the relational equality operator `==` inside `src/utils/parser.ts`.
- [WEB] **Direct Child Node Selection:** Fixed a major bug in nested `If` branches where `getElementsByTagName` recursively traversed descendants, causing outer `If` blocks to "steal" inner `If` blocks' `<else>` or `<then>` nodes. Replaced with strict direct-child lookups using `Array.from(el.children).find(...)`.

## [2.0.6-beta] - 2026-05-XX

**Milestone 5 — Critical FPRG XML Parsing Fix**

### 🔧 Changed

- [WEB] **Challenge:** Opened `.fprg` files from Flowgorithm loaded without evaluating assignments. Variables remained at their default values (`0`, `""`, or `false`) throughout execution.
- [WEB] **Discovery:** Flowgorithm's XML schema represents assignments using the `expression` attribute, e.g., `<assign variable="x" expression="10"/>`, while our early XML parser incorrectly attempted to read the `value` attribute (`el.getAttribute('value')`). This caused every imported assignment expression to load as empty (`""`).
- [WEB] **Resolution:** Patched `FprgParser.elementToStatement` to retrieve `expression` as the primary attribute (with `value` as a fallback), and updated the XML serializer (`FprgParser.serializeStatements`) to output standard `expression="..."` XML tags for assignments. This successfully restored fully functional variable assignments on all imported `.fprg` files.

## [2.0.5-beta] - 2026-05-XX

**Milestone 4 — Graphic Sfumature & Shape Outlines**

### 🔧 Changed

- [WEB] **Declare Tab:** Created an authentic SVG outline path for `DeclareBlock` rendering a folder tab on top, matching the visual cues of Flowgorithm.
- [WEB] **Terminal & Shape Colors:** Mapped all blocks to the exact color scheme in PiBOH's `flowonline` stylesheet (`--cs-terminal`, `--cs-process`, `--cs-io`, `--cs-decision`, `--cs-loop`, `--cs-call`).
- [WEB] **Blue Dot Inserters:** Styled connector hover states to draw the classic glowing 3D blue inserter circles that expand and show a golden drop-shadow when hovered.

## [2.0.4-beta] - 2026-05-XX

**Milestone 3 — Support for Character and Type Conversions**

### 🔧 Changed

- [WEB] **Challenge:** Flowgorithm represents characters as strings of length 1 and manipulates them using a specific set of intrinsic helper functions. Imported `.fprg` files processing arrays of characters failed to compile or execute.
- [WEB] **Resolution:** Extended the recursive expression evaluator (`src/utils/parser.ts`) to support Flowgorithm's built-in conversion and string intrinsic functions:
    *   **Caratteri:** `Char(s, i)` (extract character), `ToCode(c)` (char to ASCII code), `ToChar(n)` (ASCII code to char).
    *   **Conversioni:** `ToInteger(s)`, `ToReal(s)`, `ToString(n)`.
    *   **Matematiche/Trigonometriche:** `Int(n)` (whole value trunc), `Sgn(n)` (sign function), `Arcsin`, `Arccos`, `Arctan`.

## [2.0.3-beta] - 2026-05-XX

### 🔧 Changed

**Milestone 1 — Windows MDI (Multiple Document Interface) Desktop Frame**

- [WEB] **Aero Glass Gradient Header:** Redesigned the main app header with a dual gradient (`#5B8DC4` -> `#2F5A8C`), standard Windows system controls (`─`, `▢`, `✕`), and the Flowgorithm 4-box colored vector logo.
- [WEB] **System Menu & Toolbar:** Added standard retro dropdown menus (`File`, `Modifica`, `Programma`) and a standard `32x32px` flat-button toolbar.
- [WEB] **Workspace Splitting:** Introduced an MDI layout context parameter (`AppLayout`) with five switchable layouts (`flowchart_only`, `flow_variables`, `flow_console`, `triple_split`, `flow_code`), allowing the canvas, variable watch, and console windows to be docked or closed in real-time.
- [WEB] **Triple Split Layout:** Simulated Flowgorithm's default configuration: flowchart canvas on the left, and a vertical stack containing the variable watch on top and the console on the bottom on the right.

**Milestone 2 — Variable Case-Insensitivity**

- [WEB] **Challenge:** Flowgorithm is case-insensitive for variable lookups and assignments. The web prototype was case-sensitive, making loaded `.fprg` files fail to resolve symbols (e.g. declaring `MyVar` but assigning to `myvar`).
- [WEB] **Resolution:** Modified both `ExpressionParser` (`src/utils/parser.ts`) and the VM executor step routines (`src/context/FlowContext.tsx`) to resolve variables using case-insensitive comparisons.
