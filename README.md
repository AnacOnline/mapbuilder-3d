# Map Builder 3D

**Procedural 2D & 3D map studio that runs entirely in the browser.**

Shape a seeded island in a Blender-style editor, then export crisp 2D maps or game-ready 3D models.
No install, no account, no server — every pixel and byte is produced on your device.

**Live:** [anaconline.github.io/mapbuilder-3d](https://anaconline.github.io/mapbuilder-3d/) → _Open the builder_

---

## What you can do

- **Generate terrain** from a six-digit seed and four hand-tuned presets — Archipelago, Highlands, Dunes and Fjords — with adjustable relief (1–12 units). Generation runs in a native Web Worker, so the editor stays responsive while a 97 × 97 heightfield is built, hydrated with rivers and painted with biome colours.
- **Block out a scene** in a Three.js viewport with orbit, pan and zoom controls. Place boxes, cylinders, cones, spheres and flat planes on the terrain surface, stack extrusions on top of existing objects, then select, move, rotate, scale, duplicate, hide, recolour, rename or delete them.
- **Export 2D maps** as JPEG (compact, quality 0.93) or PNG (lossless) at 1K, 2K or 4K. The top-down render combines a shaded relief raster with optional footprint markers for visible scene objects, and the dialog previews exactly what will be encoded.
- **Export 3D models** as a self-contained **GLB** (vertex-coloured terrain, translucent water sheet and object meshes) or as an **OBJ + ZIP** package (OBJ, MTL and a baked terrain colour texture) for Blender, Godot, Unity, Unreal and other tools.
- **Save and open projects** as `.mapbuilder.json` files. Terrain settings, objects, colours and tool choices are stored; the heightfield is regenerated from the saved preset, seed and relief when the file is opened.
- **Stay local.** There is no backend, no telemetry and no upload step. Project files are the only persistence — refresh the tab and the draft is gone.

---

## Quick start

Requires Node.js 20.19+, 22.12+ or 24+ (Vite 8).

```bash
npm install
npm run dev        # dev server at http://localhost:5173/mapbuilder-3d/
npm run lint       # ESLint
npm run build      # TypeScript project build + production bundle in dist/
npm run preview    # serve the production build locally
npm run deploy     # build, then publish dist/ to the gh-pages branch
```

Routes use `HashRouter`, so both pages work from any static host:

| URL | Page |
| --- | --- |
| `/#/` | Landing page with the project overview |
| `/#/builder` | The editor workspace |

---

## Using the editor

| Area | What lives there |
| --- | --- |
| **Top bar** | Project menu (save/open/rename/new project), Scene and Properties panel toggles, **Export**, and a link back to the landing page |
| **Tool rail** | Select, Move, Rotate, Scale, Draw plane, Add shape, Extrude |
| **Scene panel** (left) | Outliner for selecting and hiding objects, terrain status, project facts |
| **Viewport** (centre) | Three.js stage with terrain or grid, gizmo, orbit navigation and a hint chip for the active tool |
| **Properties panel** (right) | Tabs for **View** (grid, axes, wireframe), **Terrain**, **Object** and **Guide** |
| **Status bar** | Live tool hint, object count, grid state |

### Tools and shortcuts

| Action | Shortcut |
| --- | --- |
| Select / Move / Rotate / Scale | `V` / `G` / `R` / `S` |
| Draw plane / Add shape / Extrude | `P` / `A` / `E` |
| Duplicate selection | `Ctrl+D` (or `Cmd+D`) |
| Delete selection | `Delete` or `Backspace` |
| Deselect or leave the active create tool | `Esc` |

Shortcuts are ignored while typing in a form field. In the viewport, left-drag orbits, right-drag pans and the scroll wheel zooms. Gizmo snapping is 0.5 units on move, 15° on rotate and 0.1 on scale. The **Guide** tab inside the app mirrors this reference.

### Shapes and terrain-aware placement

- **Add shape** places the primitive selected in the tool options (Box, Cylinder, Cone, Sphere) where you click the terrain, resting on the sampled surface height.
- **Draw plane** places a flat 4 × 4 plane resting on the terrain at the click point. Use rotation and scale afterwards to fine-tune it.
- **Extrude** stacks a new extrusion on the top face of the selected object; the height comes from the Extrude tool option.
- The **Object** tab edits transform, size, colour (amber, teal, moss, clay, slate, plum, cream), visibility and name for the selection. **Duplicate** and **Delete** live there too.
- Switching away from the Terrain tab leaves the last heightfield cached. Click **Edit terrain** in the Scene panel to jump back.

### Terrain

| Preset | Character |
| --- | --- |
| **Archipelago** | Lush islands ringed by turquoise shallows and quiet lagoons (default: seed `731942`, relief `3.6`) |
| **Highlands** | Rolling uplands climbing into rocky shoulders and snowy peaks |
| **Dunes** | Sun-baked desert plateaus, clay canyons and rare oases |
| **Fjords** | Cold, steep coastlines carved by deep channels and snowfields |

Presets bundle noise parameters, a landmass mask, climate thresholds and a colour palette (`src/terrain/presets.ts`). Each seed always produces the same heightfield and stats for the same preset and relief. Turning the terrain layer off hides the mesh and water plane but keeps the settings; 2D and 3D exports then require at least one visible object.

### Exporting

Open **Export** in the top bar:

- **2D map** — live square preview plus JPEG/PNG, 1K/2K/4K and a **Scene objects** overlay switch. If the terrain is hidden, failed or still generating with no cached field, the reason is shown and export stays disabled.
- **3D model** — GLB or OBJ + ZIP, with an **Include terrain** switch and a summary of what will be written. Hidden objects are always skipped. Export is disabled when neither terrain nor any visible object would be included.

| File | Contents |
| --- | --- |
| `<slug>-map-<size>.jpg` / `.png` | Top-down terrain raster with hillshade, rivers and optional top-down object markers (no UI chrome) |
| `<slug>-model.glb` | Binary glTF 2.0: vertex-coloured terrain mesh, water plane with a baked RGBA alpha texture, one mesh per visible object |
| `<slug>-model-obj.zip` | Folder `<slug>-model/` holding `.obj`, `.mtl` and `<slug>-model_terrain.png` (1024²) when terrain is included |
| `<slug>.mapbuilder.json` | Project file (see below) |

`<slug>` is the project name lowercased and hyphenated (`toFileSlug`), with `mapbuilder` as a fallback. Exports are built from fresh headless resources in `src/three/export/` and `src/canvas/map/`, never from the live Three.js scene, and canvases are released once encoded. The OBJ material approximates water transparency with a `d` dissolve value because MTL has no alpha texture.

### Project files

Open the project menu in the top bar to **Save project**, **Open project…**, rename the draft, jump to a workspace tab, or start a **New project**. Saving downloads a pretty-printed `.mapbuilder.json`; opening validates it (max 5 MB, max 500 objects) and asks for confirmation before replacing a draft that contains work. Invalid, newer-version or unrelated files produce a specific error message and leave the draft untouched.

```json
{
  "format": "map-builder-3d",
  "version": 1,
  "savedAt": "2026-12-23T11:45:18.963Z",
  "projectName": "Coral Atoll",
  "activeShape": "box",
  "extrudeHeight": 1.5,
  "terrain": {
    "enabled": true,
    "settings": { "preset": "archipelago", "seed": 731942, "heightScale": 3.6 }
  },
  "objects": [
    {
      "id": "c5d267d2-2e62-44fd-9109-520cd9523ff0",
      "name": "Box 1",
      "kind": "box",
      "color": "amber",
      "position": { "x": 2, "y": 2.09, "z": 2 },
      "rotation": { "x": 0, "y": 0, "z": 0 },
      "scale": { "x": 1, "y": 1, "z": 1 },
      "size": { "width": 2, "height": 2, "depth": 2 },
      "visible": true
    }
  ]
}
```

`kind` is one of `box`, `cylinder`, `cone`, `sphere`, `plane`, `extrusion`. Loaded transforms and sizes are clamped to sane ranges, missing or duplicate IDs are regenerated, and opening a project resets the tool, selection and inspector tab while regenerating the terrain in the background.

---

## Architecture

```text
Browser only — static files from GitHub Pages, no backend
│
├─ LandingPage (/) ────────── marketing sections + link into the builder
│
└─ BuilderPage (#/builder, lazy-loaded chunk)  ← Three.js + exporters load on demand
     │
     ├─ state/builder/        React Context + useReducer, serializable scene state
     │      │  dispatch actions (objects, tools, panels, terrain, project load)
     │      ▼
     │   terrain/  ←────────── workers/terrain.worker.ts (native module worker)
     │      │                  posts { requestId, settings }, latest reply wins
     │      ▼
     │   BuilderState.terrain { enabled, status, settings, requestId, data, error }
     │
     ├─ features/builder/     top bar, tool rail, panels, viewport stage, dialogs
     │      ├─ viewport/ViewportStage ──► three/viewport/ViewportEngine (WebGL)
     │      ├─ overlays/ProjectDrawer ──► project/projectFile.ts
     │      └─ overlays/ExportDialog ──► canvas/map/ + three/export/
     │
     ├─ components/ui/        reusable Button, Dialog, ConfirmDialog, SegmentedControl, …
     └─ styles/               the only place CSS is written
```

### How data flows

- **React state is the source of truth.** Objects and terrain settings are plain serializable data owned by the builder reducer. Three.js never owns scene state: `ViewportStage` creates one `ViewportEngine` and forwards state changes through methods such as `syncScene`, `syncTerrain`, `setActiveTool` and `setWireframe`; the engine reconciles meshes from those descriptions.
- **Terrain runs off the main thread.** The reducer bumps a `requestId` whenever settings are applied, `useTerrainGeneration` posts the request to a persistent worker, and replies carrying a stale ID (or arriving after the layer was disabled) are ignored. The heightfield is stored as typed arrays and sampled through `src/terrain/sampleTerrain.ts` for object placement and water height.
- **Exports are headless.** The 2D exporter composites a pixel raster and overlays object markers on a detached canvas. The 3D exporter builds a temporary Three.js scene (`buildExportScene`) with its own geometries, materials and textures, serialises it with `GLTFExporter` or a custom OBJ/MTL writer, and disposes every resource when finished.
- **Project files are explicit.** `serializeProject` writes the versioned JSON document; `parseProjectFile` returns either a validated `ProjectFile` with user-safe `ProjectFileError` messages or throws. Loading dispatches `load-project`, which resets transient UI state and requests fresh terrain.

### Generation pipeline (`src/terrain/`)

1. **Sampling grid** — 97 × 97 vertices spanning 14 × 14 world units (`TERRAIN_RESOLUTION = 96`).
2. **Elevation** — seeded simplex noise: domain-warped fBm blended toward ridged noise according to the preset's `ridge`, shaped by a soft radial island mask, then biased and contrasted.
3. **Hydrology & detail** — heights are softened with a light blur, closed basins are filled by a priority-flood pass so water can reach the sea, and rain routed downhill in high-to-low order produces branching rivers; river cells are recorded for rendering and stats.
4. **Colour** — every vertex gets a palette colour from elevation, moisture and slope (deep/shallow water, sand, lowland, forest, rock, snow, river) plus land-coverage and river-cell statistics.
5. **Consumers** — the same `TerrainData` drives the 3D terrain surface (`three/terrain/`), the 2D raster (`canvas/map/renderTerrainRaster.ts`) and both 3D exports.

### Folder map

| Path | Responsibility |
| --- | --- |
| `src/pages/`, `src/App.tsx`, `src/main.tsx` | Route shell; landing page loads eagerly, builder page is a `React.lazy` chunk behind `Suspense` |
| `src/features/landing/` | Hero, feature grid, workflow and CTA sections plus the decorative terrain SVG |
| `src/features/builder/` | Workspace assembly: `BuilderWorkspace`, `layout/` (top bar, tool rail, status bar), `panels/` (scene, inspector, tabs), `viewport/ViewportStage`, `overlays/` (export dialog, project drawer) and hooks for shortcuts and terrain generation |
| `src/state/builder/` | `types.ts`, `initialState.ts`, `builderReducer.ts`, `objectFactory.ts`, context/provider/hook (`useBuilder`) |
| `src/terrain/` | Pure generator (`generateTerrain.ts`), presets, limits, normalisation, sampling helpers; safe to reuse in workers and tests |
| `src/workers/terrain.worker.ts` | Native module worker entry point; imports only from `terrain/` |
| `src/three/viewport/` | Renderer, camera, controls, lighting, stage helpers, theme colours and the `ViewportEngine` facade |
| `src/three/terrain/` | `createTerrainGeometry.ts` (shared vertex-coloured heightfield mesh) and `createTerrainSurface.ts` (viewport mesh + water) |
| `src/three/objects/` | Geometry, materials, mesh creation, transform syncing and per-object updates |
| `src/three/interaction/` | `pickInScene.ts` raycast selection and `createTransformGizmo.ts` (`TransformControls`) |
| `src/three/export/` | `buildExportScene.ts`, `exportGlb.ts`, `exportObjZip.ts`, `terrainTexture.ts` |
| `src/three/shared/` | `disposeObject3D.ts` resource cleanup |
| `src/canvas/map/` | `renderTerrainRaster.ts` (per-pixel colour + NW hillshade), `renderMap2D.ts` (object overlays), `exportMap2D.ts` (format table + `toBlob`) |
| `src/project/projectFile.ts` | `.mapbuilder.json` format constants, `createProjectFile`, `serializeProject`, `parseProjectFile`, `getProjectFileName` |
| `src/components/ui/` | Shared primitives: `Button`, `IconButton`, `Badge`, `Logo`, `NumberField`, `ToggleSwitch`, `SegmentedControl`, native-`<dialog>` `Dialog` (modal, drawers), `ConfirmDialog`, `GitHubIcon` |
| `src/components/layout/` | Landing `SiteHeader` (with drawer navigation) and `SiteFooter` |
| `src/utils/` | `download.ts` (blob saving, slugging, byte formatting, ArrayBuffer-safe blobs), `png.ts` (minimal RGBA PNG encoder), `sceneCatalog.ts`, `scrollToSection.ts` |
| `src/styles/` | `tokens.css`, `base.css`, `components.css`, `landing.css`, and `builder/` (`layout`, `panels`, `terrain`, `viewport`, `overlays`) — all styling lives here |
| `public/` | `favicon.svg`, `logo.svg`, `logo-wordmark.svg` |
| `.github/workflows/ci.yml` | CI: install, lint and build on pushes and pull requests |

---

## Conventions for contributors

- **TypeScript everywhere, strict mode.** `tsc -b` runs as part of `npm run build`.
- **React built-ins only.** State lives in Context + `useReducer`; no Zustand, Redux or other state library. Refs hold Three.js objects and worker handles.
- **Three.js stays in `src/three/`**, grouped by use case. UI code talks to the engine through `ViewportEngine` methods or the export functions — never by importing renderer internals into components.
- **All styling lives in `src/styles/`.** Components use semantic class names (`.export-preview`, `.builder-topbar`); no CSS-in-JS, CSS modules or inline design styles.
- **Reusable UI first.** Modals and side drawers share the `Dialog` primitive (native `<dialog>`, variants `modal`, `drawer-left`, `drawer-right`); confirmations use `ConfirmDialog`; exclusive choices use `SegmentedControl`. Follow those patterns for new overlays.
- **Close to basic React.** Relative imports, one component per file, short comments explaining the "why". New tools start in `features/builder/tools.ts`, new shapes in `utils/sceneCatalog.ts`, new terrain presets in `terrain/presets.ts`.
- **Lint before pushing:** `npm run lint && npm run build`.

### Dependencies

Runtime: `react`, `react-dom`, `react-router-dom`, `three`, `simplex-noise`, `fflate`, `lucide-react`.
Tooling: `vite`, `typescript`, `eslint` + `typescript-eslint`, `eslint-plugin-react-hooks`, `@vitejs/plugin-react` with the React Compiler preset, `gh-pages` for publishing.
Deliberately absent: backend/database, auth, state libraries, worker wrappers (Comlink), UI kits, CSS frameworks and CDN runtime calls.

---

## Deployment

The production site is static and served from GitHub Pages at
[anaconline.github.io/mapbuilder-3d](https://anaconline.github.io/mapbuilder-3d/).

- Vite is configured with `base: '/mapbuilder-3d/'`, and `index.html` loads icons through `%BASE_URL%`. `HashRouter` handles `/` and `/builder` without server rewrites.
- **Publish:** `npm run deploy` runs `npm run build` and pushes `dist/` to the `gh-pages` branch with the `gh-pages` package. GitHub Pages is configured to serve that branch from the repository root.
- **CI:** `.github/workflows/ci.yml` runs `npm ci`, `npm run lint` and `npm run build` on every push to `main` or `feature/developement` and on pull requests. Deployment is intentionally a separate, explicit step.
- **Bundle shape:** the landing page loads ~296 kB JS (~94 kB gzip). The builder — Three.js, exporters and the workspace — is a separate on-demand chunk (~757 kB, ~199 kB gzip) fetched only when `/builder` is opened, and the terrain generator ships as its own worker chunk.

---

## Current limits and next steps

- No autosave, undo/redo, URL-shared settings or local drafts yet: save a `.mapbuilder.json` project file to keep work across reloads.
- Terrain is a single 14-unit island layer; there are no brushes, erosion tools, multiple layers or tile streaming yet.
- Exports have no normal/roughness maps, LODs or collision meshes; OBJ water transparency is approximated in MTL (`d 0.55`).
- Automated tests are not in the repo yet; CI currently covers linting and the production build.
