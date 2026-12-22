# Map Builder 3D

**Procedural 2D & 3D terrain maps for your games — right in the browser.**

> **Starter README** — initial project brief. This document will be expanded as the project is built. The detailed specification lives in [`PLAN.md`](PLAN.md).

**Status:** Planning / pre-development · **License:** MIT · **Hosting:** GitHub Pages (static, no backend)

---

## Why this project exists

Game developers, worldbuilders and tabletop creators often need a good-looking terrain map quickly — for a level blockout, a design document, a prototype or a campaign. Existing options usually force a trade-off:

- **2D map generators** produce flat images that cannot be used as terrain.
- **3D terrain tools** are powerful but slow to learn and overkill for a quick map.
- **Manual workflows** mean exporting, converting and fixing files in several tools.

**Map Builder 3D** closes that gap: one visual, browser-based editor that generates terrain procedurally, previews it in 2D and 3D, and exports game-ready files.

**No install. No account. No server. Everything runs locally in the browser.**

---

## Objectives

1. **Make procedural map creation accessible** — let anyone create a convincing map through clear presets, simple sliders and immediate visual feedback.
2. **Keep 2D and 3D in sync** — a single generated world powers the 2D map, the 3D terrain view and every export.
3. **Deliver usable exports** — high-resolution 2D images and standard 3D files that open cleanly in Blender and game engines.
4. **Stay fully static and private** — ship as a zero-backend site on GitHub Pages; user data never leaves the browser.
5. **Build a clean, extensible foundation** — a pure, deterministic generator and well-separated modules that can grow with future features.

---

## Goals for v1

### Product goals

- Curated presets: **Continental, Archipelago, Alpine, Arid, Tundra**, plus a **Custom** state when parameters are edited.
- Deterministic generation from a seed: the same seed + parameters always produce the same map.
- Live previews:
  - **2D view:** pan/zoom map with hillshade, rivers, lakes and optional contour lines.
  - **3D view:** orbitable, lit terrain mesh with water plane, vertical exaggeration and auto-orbit.
- Visual controls for terrain, climate, water, palette and rendering, with advanced settings tucked away.
- Export:
  - **2D:** JPEG (primary) at 1K / 2K / 4K, PNG as a lossless bonus.
  - **3D:** **GLB** (primary, self-contained) and **OBJ ZIP** (OBJ + MTL + texture).
- Sharing and persistence: autosave in `localStorage`, shareable URL hash, and `.mapbuilder.json` project files.

### Technical goals

- Strict TypeScript across the codebase.
- Generation runs in a **native Web Worker** bundled by Vite, keeping the UI responsive.
- React state uses **built-in hooks only** — no Zustand, Redux or other state library.
- Exporters build from fresh offscreen/headless resources — no UI objects leak into files.
- Static production build deployable to GitHub Pages under any repository path.
- Automated checks: unit tests for the generator/serialization/exporters and a browser smoke test.

### Success criteria

- [ ] Same seed + parameters ⇒ identical map data across runs.
- [ ] 2D, 3D previews and exports visibly match the same generated world and palette.
- [ ] Exported GLB and OBJ ZIP open in Blender with geometry, texture and materials intact.
- [ ] 2D JPEG exports at up to 4096 × 4096 px contain no UI chrome.
- [ ] The app works from its GitHub Pages URL with no backend requests.
- [ ] CI runs lint, typecheck, tests and build before every deploy.

---

## Milestones

| # | Milestone | Key deliverables | Done when |
| --- | --- | --- | --- |
| **M0** | Foundation | Vite + React + TypeScript scaffold, design tokens, app shell, ESLint/Prettier, Vitest, GitHub Pages workflow | A placeholder build deploys automatically from `main` |
| **M1** | Generator core | Seeded noise, elevation, climate, biomes, hydrology, 2D compositor, native worker + `useMapGenerator` hook | Deterministic test maps render in the browser via the worker |
| **M2** | 2D editor | Presets, all parameter controls, live 2D canvas, inspector stats, seed/randomize, JPEG/PNG export | A full map can be created and downloaded as a JPEG/PNG |
| **M3** | 3D viewport | Three.js scene manager, displaced textured terrain, water, lighting, orbit controls, 2D/3D switch | The generated map can be explored in 3D |
| **M4** | 3D exports & persistence | GLB, OBJ ZIP, export dialog/options, project files, share links, autosave | GLB and OBJ exports open correctly in Blender |
| **M5** | Polish & launch | Responsive layout, accessibility pass, Playwright smoke tests, Blender QA, README/screenshots, final deploy | v1 is live on GitHub Pages with green CI |

Progress is tracked in GitHub Issues / the project board once development starts.

---

## Architecture

### System overview

```text
Browser (static site, no backend)
│
├─ React UI ────────────── TopBar · controls · Inspector · Viewport · ExportDialog
│      │ dispatch actions
│      ▼
├─ State (React built-ins)
│    projectReducer ──► useMapGenerator (debounce, job IDs, latest result)
│      │                              │ postMessage(params)
│      ▼                              ▼
│  Persistence                 Native Web Worker (Vite module)
│  localStorage, URL hash,     map.worker.ts ──► generator/ pipeline
│  project JSON                  (elevation → climate → biomes → hydrology → raster)
│                                     │ transferable arrays
│                                     ▼
├─ Latest GeneratedMap (heights, fields, rivers, stats)
│    ├──► MapView2D       Canvas 2D preview, pan/zoom, layers
│    ├──► View3D          Three.js terrain + water + lights + orbit
│    └──► Export builders (user-triggered, independent of live viewport)
│           ├─ JPEG / PNG  → canvas → download
│           ├─ GLB         → headless scene → GLTFExporter(binary)
│           ├─ OBJ ZIP     → OBJ + MTL + albedo → ZIP → download
│           └─ Project     → versioned JSON
```

### How the parts connect

| Module | Responsibility | Connects to |
| --- | --- | --- |
| `src/components/` | User interface: layout, controls, presets, 2D/3D viewports, export dialog, feedback | Dispatches updates into `state/`; renders views; calls `export/`; mounts `three/` through `View3D` |
| `src/state/` | Owns serializable project state, worker lifecycle, generation status and persistence | Uses React built-ins; calls `worker/client.ts`; reads/writes `utils/urlState.ts` and `export/projectFile.ts` |
| `src/worker/client.ts` | Typed messaging protocol between main thread and worker; tracks job IDs | Used by `useMapGenerator`; posts messages to `map.worker.ts` |
| `src/worker/map.worker.ts` | Entry point of the background worker; receives params, calls the generator, returns/transfers typed arrays | Imports only from `generator/` |
| `src/generator/` | Pure deterministic pipeline: seeded noise → elevation → climate → biomes → hydrology → 2D raster layers | No DOM, React, Three.js or worker imports; imported by the worker and export helpers |
| `src/three/` | WebGL scene, terrain mesh from heights + albedo texture, water plane, lighting, resize/dispose; headless export scene | Consumes `GeneratedMap`; hosted by `View3D`; `exportScene.ts` is used by `export/exportGlb.ts` |
| `src/export/` | Creates downloadable files: JPEG/PNG, GLB, OBJ ZIP, project JSON; validates project files | Triggered by `ExportDialog`; reads latest `GeneratedMap` + current options; independent of the live viewport |
| `src/utils/` | Shared helpers: color conversion, URL encoding, debounce, formatting | Used across `state/`, `export/` and `generator/` |
| `src/styles/` | Design tokens and application styling | Applied by components |

**Dependency direction**

```text
components ──► state ──► worker/client ──► worker/map.worker ──► generator
     │            └──► persistence helpers (utils, export/projectFile)
     ├──► three   (via View3D)
     └──► export  (via ExportDialog)
```

### Key architectural decisions

- **Single source of truth.** The 2D map, 3D terrain and all exports derive from the same `GeneratedMap`. 2D adds baked hillshade and rivers; 3D uses raw albedo with real-time lighting; the exporter builds from the same data.
- **Pure generator.** All generation logic is deterministic TypeScript with typed arrays and no DOM dependency, so it can run in the worker and be unit-tested directly.
- **Latest request wins.** Every generation request gets a job ID; results from outdated requests are discarded. Slider changes are debounced.
- **State stays light.** Serializable params live in React state; buffers, worker handles, job IDs and Three.js objects live in refs. Only serializable data is persisted or shared.
- **Exports are headless.** Export code never reads the live scene or canvas UI; it builds fresh resources from the latest map and options.
- **Static by design.** Vite builds a static `dist/` with relative base paths; no server code, environment secrets or runtime APIs exist.

### Map generation pipeline

1. **Seed & randomness** — hash the seed, seed the PRNG, derive noise permutations.
2. **Elevation** — domain-warped fBm, ridged mountains with a mask, island/edge falloff; normalized to `[0, 1]`.
3. **Climate** — temperature from latitude, altitude and noise; moisture from independent noise and coastal influence.
4. **Biomes** — classify by elevation, temperature and moisture; blend colors from the active palette.
5. **Hydrology** — steepest-descent flow routing and accumulation; rivers as polylines, inland basins as lakes.
6. **Raster composition** — sample fields at the requested resolution, apply hillshade/contours for 2D; produce albedo for 3D.
7. **Output** — heights, albedo/2D rasters, river polylines and stats, ready for views and exporters.

### Project layout

```text
mapbuilder-3d/
├─ .github/workflows/deploy.yml   # CI + GitHub Pages deploy
├─ public/                        # favicon, social preview
├─ src/
│  ├─ components/                 # layout, controls, presets, viewport, export, feedback
│  ├─ state/                      # projectReducer, useMapGenerator, presets, persistence
│  ├─ worker/                     # map.worker.ts, client.ts
│  ├─ generator/                  # pure procedural generation pipeline
│  ├─ three/                      # SceneManager, terrainMesh, waterMesh, lighting, exportScene
│  ├─ export/                     # exportImage, exportGlb, exportObj, projectFile, download
│  ├─ utils/                      # urlState, color, debounce, format
│  └─ styles/                     # tokens.css, app.css
├─ tests/                         # Vitest unit tests + Playwright smoke test
├─ PLAN.md                        # full specification
├─ README.md                      # this document
└─ ...
```

The complete file-by-file tree is in [`PLAN.md`](PLAN.md#7-project-structure).

---

## Technologies used

| Layer | Technology | Role in the project |
| --- | --- | --- |
| Language | **TypeScript** (strict) | Shared types for params, worker messages, generator data and exporters |
| Build tool | **Vite** | Dev server, static production build, native module-worker bundling, `base: './'` for Pages |
| UI framework | **React** | Component-based editor UI rendered with `.tsx` |
| UI state | **React built-ins** — `useState`, `useReducer`, `useContext`, `useRef` | Project params and view state; refs for worker/buffers/scene objects; no state library |
| Background processing | **Native Web Worker** | Off-main-thread map generation; bundled via `new Worker(new URL('./map.worker.ts', import.meta.url), { type: 'module' })` |
| 3D rendering | **Three.js** (direct API) | WebGL renderer, camera, `OrbitControls`, terrain/water meshes, lighting; `GLTFExporter` for GLB |
| 2D rendering | **Canvas 2D API** | Raster compositing, JPEG/PNG encoding via `toBlob` |
| Noise | **simplex-noise** + custom seeded PRNG | Deterministic terrain and climate fields |
| Export packaging | **fflate** | ZIP archive for OBJ + MTL + texture; GLB handled by Three.js `GLTFExporter` |
| Icons | **lucide-react** | Consistent UI icons |
| Styling | **Hand-written CSS** with design tokens | Studio layout and theme without a CSS framework |
| Testing | **Vitest** + **Playwright** | Unit tests (generator, serialization, exporters) and browser smoke tests |
| Quality | **ESLint** + **Prettier** | Consistent code style, enforced in CI |
| CI/CD | **GitHub Actions → GitHub Pages** | Lint, typecheck, test, build and deploy static site |

**Runtime dependencies:** `react`, `react-dom`, `three`, `simplex-noise`, `fflate`, `lucide-react`. Everything else is a browser API, a React built-in or a dev tool.

**Deliberately not used:** backend/server, database, authentication, state library (Zustand/Redux), worker wrapper (Comlink), UI kit, CSS framework, runtime CDN calls, analytics.

---

## Exports

| Format | Category | Contents / notes |
| --- | --- | --- |
| **JPEG** | 2D image | 1024 / 2048 / 4096 px, quality 80–100 %, hillshade + rivers + optional contours; no UI chrome |
| **PNG** | 2D image | Lossless bonus, same rendering pipeline |
| **GLB** | 3D (recommended) | glTF 2.0 binary: terrain mesh, normals, UVs, PBR material, embedded albedo texture; optional separate water node |
| **OBJ ZIP** | 3D (compatibility) | `terrain.obj`, `terrain.mtl`, `albedo.png` (plus water files if enabled) |
| **Project JSON** | Project file | Seed, params, palette and schema version; validated on import |

All exports are generated locally in the browser and downloaded directly. Nothing is uploaded.

---

## Hosting & deployment

- **Target:** GitHub Pages at `https://<username>.github.io/mapbuilder-3d/` (placeholder until the repository is created).
- **Pipeline:** push to `main` → GitHub Actions installs dependencies → lint → typecheck → test → build → deploy `dist/`.
- **No backend:** the site is a set of static assets; sharing uses URL hash parameters and saving uses local browser storage.
- **One-time setup:** repository **Settings → Pages → Source: GitHub Actions**.

---

## Out of scope for v1

- Erosion simulation, hand-editing brushes, object/city placement.
- Texture splat maps, normal maps, LODs, collision meshes, FBX/STL/USDZ exports.
- Heightmap import, cloud saves, accounts, multiplayer.
- PWA offline install, custom domain, localisation.

These are candidates for later versions.

---

## Contributing & development

This is the initial brief; the codebase has not been scaffolded yet. Setup instructions, scripts, coding conventions and contribution guidelines will be added here once M0 lands. Until then, [`PLAN.md`](PLAN.md) is the reference for scope and design decisions.


