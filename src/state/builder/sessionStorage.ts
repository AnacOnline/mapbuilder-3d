import {
  WORLD_BRUSHES,
  WORLD_DEFAULT_GRID_SIZE,
  type WorldBrush,
} from "../../world";
import { parseHistorySnapshot } from "../../project/projectFile";
import {
  applyHistoryDocument,
  createSessionHistorySnapshot,
  createTimelineFromSnapshot,
  historyDocumentsEqual,
} from "./history";
import { createInitialBuilderState } from "./initialState";
import type {
  BuilderState,
  BuilderTool,
  BuilderViewMode,
  HistorySnapshot,
  HistoryState,
  InspectorTab,
  PanelVisibility,
  ViewportSettings,
} from "./types";

/**
 * Browser-side session persistence. The draft, its undo timeline and the
 * workspace preferences are mirrored into localStorage so a reload (or a tab
 * crash) comes back where the user left off. Everything is optional: when
 * storage is unavailable or full the editor simply keeps working in memory.
 */

/** localStorage key holding the autosaved session record. */
export const SESSION_STORAGE_KEY = "mapbuilder-3d:builder-session";
const SESSION_STORAGE_VERSION = 1;
/** Quiet period after the last change before the session is rewritten. */
export const SESSION_AUTOSAVE_DELAY_MS = 450;
/** When localStorage quota is tight, older steps are dropped in stages. */
const QUOTA_FALLBACK_ENTRY_LIMITS = [12, 4, 1] as const;

const BUILDER_TOOLS: readonly BuilderTool[] = [
  "select",
  "move",
  "rotate",
  "scale",
  "plane",
  "shape",
  "extrude",
  "paint",
];
const INSPECTOR_TABS: readonly InspectorTab[] = [
  "view",
  "terrain",
  "world",
  "cast",
  "object",
  "guide",
];

interface BuilderSessionUi {
  activeTool: BuilderTool;
  viewMode: BuilderViewMode;
  inspectorTab: InspectorTab;
  panels: PanelVisibility;
  viewport: ViewportSettings;
  brush: WorldBrush;
  activeLayerId: string | null;
  selectedId: string | null;
  selectedLayerId: string | null;
}

interface BuilderSessionRecord {
  version: typeof SESSION_STORAGE_VERSION;
  savedAt: number;
  history: HistorySnapshot;
  ui: BuilderSessionUi;
}

interface LoadedSession {
  savedAt: number;
  history: HistorySnapshot;
  /** Validated field by field when applied so a partial record still helps. */
  ui: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function readOptionalId(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value === "string" && value.length > 0) return value;
  return undefined;
}

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Storage can be blocked (privacy mode, sandboxed iframe).
    return null;
  }
}

function captureSessionUi(state: BuilderState): BuilderSessionUi {
  return {
    activeTool: state.activeTool,
    viewMode: state.viewMode,
    inspectorTab: state.inspectorTab,
    panels: { ...state.panels },
    viewport: { ...state.viewport },
    brush: state.world.brush,
    activeLayerId: state.activeLayerId,
    selectedId: state.selectedId,
    selectedLayerId: state.selectedLayerId,
  };
}

/** Keep at most `limit` steps around the cursor so the newest ones survive. */
function trimSnapshot(
  snapshot: HistorySnapshot,
  limit: number,
): HistorySnapshot {
  if (snapshot.entries.length <= limit) return snapshot;
  const start = Math.max(0, snapshot.cursor + 1 - limit);
  const end = Math.min(snapshot.entries.length, start + limit);
  const entries = snapshot.entries.slice(start, end);
  return {
    cursor: Math.min(snapshot.cursor - start, entries.length - 1),
    entries,
  };
}

/**
 * Write the draft, timeline and UI preferences to localStorage. Retries with
 * a shorter timeline when quota is exceeded. Returns the save timestamp, or
 * null when storage is unavailable or the write failed entirely.
 */
export function saveBuilderSession(state: BuilderState): number | null {
  const storage = getSessionStorage();
  if (!storage) return null;

  const savedAt = Date.now();
  const ui = captureSessionUi(state);
  const history = createSessionHistorySnapshot(state.history);
  const attempts: HistorySnapshot[] = [
    history,
    ...QUOTA_FALLBACK_ENTRY_LIMITS.map((limit) =>
      trimSnapshot(history, limit),
    ),
  ];

  for (const snapshot of attempts) {
    const record: BuilderSessionRecord = {
      version: SESSION_STORAGE_VERSION,
      savedAt,
      history: snapshot,
      ui,
    };
    try {
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(record));
      return savedAt;
    } catch {
      // Most likely QuotaExceededError: retry with fewer history steps.
    }
  }
  return null;
}

/** Synchronous save used by exports and page-hide handlers. */
export function flushBuilderSession(state: BuilderState): number | null {
  return saveBuilderSession(state);
}

function readSessionRecord(storage: Storage): LoadedSession | null {
  let text: string | null;
  try {
    text = storage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!text) return null;

  try {
    const raw: unknown = JSON.parse(text);
    if (!isRecord(raw) || raw.version !== SESSION_STORAGE_VERSION) {
      throw new Error("Unsupported session record.");
    }
    const history = parseHistorySnapshot(raw.history);
    const savedAt =
      typeof raw.savedAt === "number" && Number.isFinite(raw.savedAt)
        ? raw.savedAt
        : Date.now();
    return { savedAt, history, ui: raw.ui };
  } catch {
    // Corrupt or outdated session data must never block the editor.
    try {
      storage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore removal failures; the editor simply starts clean.
    }
    return null;
  }
}

/** Overlay stored workspace preferences onto restored state, field by field. */
function applySessionUi(state: BuilderState, rawUi: unknown): BuilderState {
  const ui = isRecord(rawUi) ? rawUi : {};

  const viewMode: BuilderViewMode =
    ui.viewMode === "2d" || ui.viewMode === "3d" ? ui.viewMode : state.viewMode;
  const activeTool =
    typeof ui.activeTool === "string" &&
    (BUILDER_TOOLS as readonly string[]).includes(ui.activeTool)
      ? (ui.activeTool as BuilderTool)
      : state.activeTool;
  const inspectorTab =
    typeof ui.inspectorTab === "string" &&
    (INSPECTOR_TABS as readonly string[]).includes(ui.inspectorTab)
      ? (ui.inspectorTab as InspectorTab)
      : state.inspectorTab;

  const rawPanels = isRecord(ui.panels) ? ui.panels : {};
  const panels: PanelVisibility = {
    left: readBoolean(rawPanels.left) ?? state.panels.left,
    right: readBoolean(rawPanels.right) ?? state.panels.right,
  };

  const rawViewport = isRecord(ui.viewport) ? ui.viewport : {};
  const viewport: ViewportSettings = {
    showGrid: readBoolean(rawViewport.showGrid) ?? state.viewport.showGrid,
    showAxes: readBoolean(rawViewport.showAxes) ?? state.viewport.showAxes,
    wireframe: readBoolean(rawViewport.wireframe) ?? state.viewport.wireframe,
  };

  const brush =
    typeof ui.brush === "string" &&
    (WORLD_BRUSHES as readonly string[]).includes(ui.brush)
      ? (ui.brush as WorldBrush)
      : state.world.brush;

  const storedSelectedId = readOptionalId(ui.selectedId);
  const selectedId =
    storedSelectedId &&
    state.objects.some((object) => object.id === storedSelectedId)
      ? storedSelectedId
      : null;
  const storedSelectedLayerId = readOptionalId(ui.selectedLayerId);
  const selectedLayerId =
    selectedId === null &&
    storedSelectedLayerId &&
    state.layers.some((layer) => layer.id === storedSelectedLayerId)
      ? storedSelectedLayerId
      : null;
  const storedActiveLayerId = readOptionalId(ui.activeLayerId);
  const activeLayerId =
    storedActiveLayerId &&
    state.layers.some((layer) => layer.id === storedActiveLayerId)
      ? storedActiveLayerId
      : state.activeLayerId;

  return {
    ...state,
    // In the 2D map the Tiles paint gesture is always the active tool.
    activeTool: viewMode === "2d" ? "paint" : activeTool,
    viewMode,
    inspectorTab,
    panels,
    viewport,
    world: { ...state.world, brush },
    activeLayerId,
    selectedId,
    selectedLayerId,
  };
}

function restoreBuilderSession(
  base: BuilderState,
  record: LoadedSession,
): BuilderState {
  const snapshot = record.history;
  const activeEntry = snapshot.entries[snapshot.cursor];
  if (!activeEntry) return base;

  const applied = applyHistoryDocument(base, activeEntry.document);
  // The stage frames the world once on mount when the token is non-zero;
  // restored tile maps (or a non-default grid / terrain-off canvas) ask for
  // that framing, while a plain island keeps its default view.
  const hasTiles = applied.world.cells.some((kind) => kind !== "void");
  const shouldFrame =
    hasTiles ||
    applied.world.gridSize !== WORLD_DEFAULT_GRID_SIZE ||
    !applied.terrain.enabled;
  const next = applySessionUi(
    {
      ...applied,
      world: { ...applied.world, focusToken: shouldFrame ? 1 : 0 },
    },
    record.ui,
  );

  const restoredFromSession =
    snapshot.entries.length > 1 ||
    snapshot.cursor > 0 ||
    !historyDocumentsEqual(
      base.history.timeline[0].document,
      activeEntry.document,
    );

  const history: HistoryState = {
    timeline: createTimelineFromSnapshot(snapshot),
    cursor: snapshot.cursor,
    revision: 0,
    restoredFromSession,
    savedAt: record.savedAt,
    savedRevision: 0,
    coalesceKey: null,
    coalesceAt: 0,
  };

  return { ...next, history };
}

/**
 * Reducer initializer: start from the default workspace, then restore the
 * autosaved draft, timeline and UI preferences when a valid session exists.
 */
export function createInitialBuilderStateWithSession(): BuilderState {
  const base = createInitialBuilderState();
  const storage = getSessionStorage();
  if (!storage) return base;

  const record = readSessionRecord(storage);
  if (!record) return base;

  try {
    return restoreBuilderSession(base, record);
  } catch {
    try {
      storage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore; the editor still starts from the clean defaults.
    }
    return base;
  }
}
