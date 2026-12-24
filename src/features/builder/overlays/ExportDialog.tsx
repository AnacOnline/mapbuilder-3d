import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Box,
  CircleCheck,
  Download,
  LoaderCircle,
  Map as MapIcon,
  Mountain,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import {
  exportMap2D,
  MAP2D_FORMATS,
  renderMap2D,
  type Map2DFormat,
  type Map2DResolution,
} from "../../../canvas/map";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import {
  SegmentedControl,
  type SegmentedOption,
} from "../../../components/ui/SegmentedControl";
import { ToggleSwitch } from "../../../components/ui/ToggleSwitch";
import {
  flushBuilderSession,
  getVisibleObjects,
  useBuilder,
  type TerrainStatus,
} from "../../../state/builder";
import { buildExportScene, exportGlb, exportObjZip } from "../../../three/export";
import {
  bytesToBlob,
  downloadBlob,
  formatBytes,
  toFileSlug,
} from "../../../utils/download";

type ExportTab = "map" | "model";
type ModelFormat = "glb" | "obj";
type BusyKind = "map" | "glb" | "obj";

interface Feedback {
  tone: "success" | "error";
  message: string;
}

interface ExportDialogProps {
  onClose: () => void;
}

/** Square preview resolution: crisp on high-DPI screens, quick to redraw. */
const MAP_PREVIEW_SIZE = 640;

const TABS: Array<{ id: ExportTab; label: string; icon: LucideIcon }> = [
  { id: "map", label: "2D map", icon: MapIcon },
  { id: "model", label: "3D model", icon: Box },
];

const FORMAT_OPTIONS: SegmentedOption<Map2DFormat>[] = [
  { value: "jpeg", label: "JPEG", hint: "Compact" },
  { value: "png", label: "PNG", hint: "Lossless" },
];

const RESOLUTION_OPTIONS: SegmentedOption<Map2DResolution>[] = [
  { value: 1024, label: "1K", hint: "1024 px" },
  { value: 2048, label: "2K", hint: "2048 px" },
  { value: 4096, label: "4K", hint: "4096 px" },
];

const MODEL_FORMAT_OPTIONS: SegmentedOption<ModelFormat>[] = [
  { value: "glb", label: "GLB", hint: "Binary glTF" },
  { value: "obj", label: "OBJ + ZIP", hint: "MTL + texture" },
];

const MODEL_FORMAT_DESCRIPTIONS: Record<ModelFormat, string> = {
  glb: "One binary glTF file with vertex colours and the water alpha texture embedded, ready for Godot, Unity, Unreal or Blender.",
  obj: "A ZIP archive holding the OBJ mesh, its MTL material library and a baked terrain colour texture for classic modeling tools.",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function getMapUnavailableMessage(
  enabled: boolean,
  status: TerrainStatus,
): string {
  if (!enabled) {
    return "The terrain layer is hidden. Switch it on in the Terrain tab to export a 2D map.";
  }
  if (status === "error") {
    return "Terrain generation failed, so there is no map to export yet. Retry it from the Terrain tab.";
  }
  return "The terrain is still generating. The preview appears as soon as the first heightfield is ready.";
}

/**
 * Export hub for finished maps and models. The 2D tab previews the terrain
 * raster with top-down object markers; the 3D tab packages the current scene
 * as GLB or an OBJ/MTL/texture ZIP. All heavy lifting lives in `canvas/map`
 * and `three/export` so this component only owns choices and feedback.
 */
export function ExportDialog({ onClose }: ExportDialogProps) {
  const { state, dispatch } = useBuilder();
  const { terrain, objects, layers, projectName } = state;

  const [tab, setTab] = useState<ExportTab>("map");
  const [mapFormat, setMapFormat] = useState<Map2DFormat>("jpeg");
  const [mapResolution, setMapResolution] = useState<Map2DResolution>(2048);
  const [includeObjects, setIncludeObjects] = useState(true);
  const [includeTerrain, setIncludeTerrain] = useState(true);
  const [modelFormat, setModelFormat] = useState<ModelFormat>("glb");
  const [busy, setBusy] = useState<BusyKind | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const previewRef = useRef<HTMLCanvasElement>(null);
  const tabRefs = useRef<Record<ExportTab, HTMLButtonElement | null>>({
    map: null,
    model: null,
  });
  const idPrefix = useId();

  // Terrain can be toggled off while its last heightfield is still cached;
  // treat that cached field as unavailable everywhere in this dialog.
  const terrainData = terrain.enabled ? terrain.data : null;
  const hasTerrain = terrainData !== null;
  const includeTerrainLayer = hasTerrain && includeTerrain;
  // Layer visibility and per-element visibility both hide an object from
  // exports; the export helpers only need the surviving list.
  const exportableObjects = useMemo(
    () => getVisibleObjects(objects, layers),
    [objects, layers],
  );
  const visibleObjects = exportableObjects.length;
  const hiddenObjects = objects.length - visibleObjects;

  const modelReady = includeTerrainLayer || visibleObjects > 0;
  const canExport =
    busy === null && (tab === "map" ? hasTerrain : modelReady);

  const slug = toFileSlug(projectName, "mapbuilder");
  const modelBaseName = `${slug}-model`;

  // Redraw the preview whenever the terrain, visible objects or overlay option
  // change. The dialog is modal, so these inputs are stable while it is open
  // and the synchronous 640 px render stays comfortably fast.
  useEffect(() => {
    if (tab !== "map" || !terrainData) return;
    const target = previewRef.current;
    if (!target) return;

    let rendered: HTMLCanvasElement;
    try {
      rendered = renderMap2D({
        terrain: terrainData,
        objects: exportableObjects,
        resolution: MAP_PREVIEW_SIZE,
        includeObjects,
      });
    } catch {
      return;
    }

    if (target.width !== rendered.width) target.width = rendered.width;
    if (target.height !== rendered.height) target.height = rendered.height;
    const ctx = target.getContext("2d");
    if (ctx) ctx.drawImage(rendered, 0, 0);
  }, [tab, terrainData, exportableObjects, includeObjects]);

  const changeTab = (next: ExportTab) => {
    if (busy !== null || next === tab) return;
    setTab(next);
    setFeedback(null);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (busy !== null) return;
    const { key } = event;
    if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End") {
      return;
    }
    event.preventDefault();
    const next: ExportTab =
      key === "Home"
        ? "map"
        : key === "End"
          ? "model"
          : tab === "map"
            ? "model"
            : "map";
    changeTab(next);
    tabRefs.current[next]?.focus();
  };

  // Exports also checkpoint the browser session, so the downloaded result and
  // the timeline that produced it never drift apart.
  const flushSession = () => {
    const savedAt = flushBuilderSession(state);
    dispatch({
      type: "mark-session-saved",
      savedAt,
      revision: state.history.revision,
    });
  };

  const handleMapExport = async () => {
    if (!terrainData || busy !== null) return;
    setFeedback(null);
    flushSession();
    setBusy("map");

    const format = MAP2D_FORMATS[mapFormat];
    const fileName = `${slug}-map-${mapResolution}.${format.extension}`;
    try {
      const blob = await exportMap2D({
        terrain: terrainData,
        objects: exportableObjects,
        resolution: mapResolution,
        includeObjects,
        format: mapFormat,
      });
      downloadBlob(blob, fileName);
      setFeedback({
        tone: "success",
        message: `Downloaded ${fileName} · ${formatBytes(blob.size)}`,
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        message: getErrorMessage(
          error,
          "The browser could not render the 2D map. Try a smaller resolution.",
        ),
      });
    } finally {
      setBusy(null);
    }
  };

  const handleModelExport = async () => {
    if (busy !== null) return;
    const useTerrain = terrainData !== null && includeTerrain;
    if (!useTerrain && visibleObjects === 0) return;

    setFeedback(null);
    flushSession();
    setBusy(modelFormat === "glb" ? "glb" : "obj");

    const exportScene = buildExportScene({
      objects: exportableObjects,
      terrain: terrainData,
      includeTerrain: useTerrain,
    });

    try {
      if (modelFormat === "glb") {
        const fileName = `${modelBaseName}.glb`;
        const blob = await exportGlb(exportScene.root);
        downloadBlob(blob, fileName);
        setFeedback({
          tone: "success",
          message: `Downloaded ${fileName} · ${formatBytes(blob.size)}`,
        });
      } else {
        const fileName = `${modelBaseName}-obj.zip`;
        const bytes = exportObjZip(exportScene.root, {
          baseName: modelBaseName,
          projectName,
          terrain: useTerrain ? terrainData : null,
        });
        const blob = bytesToBlob(bytes, "application/zip");
        downloadBlob(blob, fileName);
        setFeedback({
          tone: "success",
          message: `Downloaded ${fileName} · ${formatBytes(blob.size)}`,
        });
      }
    } catch (error) {
      setFeedback({
        tone: "error",
        message: getErrorMessage(
          error,
          "The 3D model could not be built. Try exporting with fewer objects.",
        ),
      });
    } finally {
      exportScene.dispose();
      setBusy(null);
    }
  };

  const busyMessage =
    busy === "map"
      ? `Rendering ${mapResolution} × ${mapResolution} px map…`
      : busy === "glb"
        ? "Packing GLB model…"
        : busy === "obj"
          ? "Packing OBJ archive…"
          : null;

  const primaryLabel =
    tab === "map"
      ? busy === "map"
        ? "Rendering…"
        : `Export ${MAP2D_FORMATS[mapFormat].label}`
      : busy !== null
        ? "Packing…"
        : modelFormat === "glb"
          ? "Export GLB"
          : "Export OBJ archive";

  return (
    <Dialog
      open
      onClose={onClose}
      title="Export"
      description="Save a top-down 2D map image or a 3D model for your game engine or art tool."
      icon={<Download size={17} />}
      size="lg"
      className="dialog--export"
      dismissible={busy === null}
      footer={
        <>
          <div
            className={`export-feedback${
              feedback ? ` export-feedback--${feedback.tone}` : ""
            }`}
            role={feedback?.tone === "error" && busy === null ? "alert" : "status"}
            aria-live={feedback?.tone === "error" ? "assertive" : "polite"}
          >
            {busyMessage ? (
              <>
                <LoaderCircle
                  size={14}
                  className="export-spin"
                  aria-hidden="true"
                />
                <span>{busyMessage}</span>
              </>
            ) : feedback ? (
              <>
                {feedback.tone === "success" ? (
                  <CircleCheck size={14} aria-hidden="true" />
                ) : (
                  <TriangleAlert size={14} aria-hidden="true" />
                )}
                <span>{feedback.message}</span>
              </>
            ) : null}
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== null}
            onClick={onClose}
          >
            Close
          </Button>
          <Button
            variant="primary"
            size="sm"
            iconLeft={
              busy !== null ? (
                <LoaderCircle size={15} className="export-spin" />
              ) : (
                <Download size={15} />
              )
            }
            disabled={!canExport}
            onClick={() => {
              if (tab === "map") void handleMapExport();
              else void handleModelExport();
            }}
          >
            {primaryLabel}
          </Button>
        </>
      }
    >
      <div
        className="export-tabs"
        role="tablist"
        aria-label="Export type"
        onKeyDown={handleTabKeyDown}
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = tab === id;
          return (
            <button
              key={id}
              ref={(node) => {
                tabRefs.current[id] = node;
              }}
              id={`${idPrefix}-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`${idPrefix}-panel`}
              tabIndex={isActive ? 0 : -1}
              className={`export-tab${isActive ? " is-active" : ""}`}
              disabled={busy !== null}
              onClick={() => changeTab(id)}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <div
        id={`${idPrefix}-panel`}
        className="export-panel"
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${tab}`}
      >
        {tab === "map" ? (
          <div className="export-layout">
            <div className="export-preview">
              <div className="export-preview__frame">
                {terrainData ? (
                  <canvas
                    ref={previewRef}
                    className="export-preview__canvas"
                    role="img"
                    aria-label={`Preview of the ${MAP2D_FORMATS[mapFormat].label} map with the current terrain and visible objects`}
                  />
                ) : (
                  <div className="export-preview__empty">
                    <Mountain size={22} aria-hidden="true" />
                    <span>No terrain to preview yet</span>
                  </div>
                )}
              </div>
              <div className="export-preview__meta">
                <span className="export-preview__spec">
                  {MAP2D_FORMATS[mapFormat].label} · {mapResolution} ×{" "}
                  {mapResolution} px
                </span>
                <span className="export-preview__desc">
                  {MAP2D_FORMATS[mapFormat].description}. Square top-down map
                  with shaded relief.
                </span>
              </div>
            </div>

            <div className="export-options">
              <section className="export-group">
                <h3 className="export-group__title">Image format</h3>
                <SegmentedControl
                  label="Image format"
                  options={FORMAT_OPTIONS}
                  value={mapFormat}
                  disabled={busy !== null}
                  onChange={(value) => {
                    setFeedback(null);
                    setMapFormat(value);
                  }}
                />
              </section>

              <section className="export-group">
                <h3 className="export-group__title">Resolution</h3>
                <SegmentedControl
                  label="Map resolution"
                  options={RESOLUTION_OPTIONS}
                  value={mapResolution}
                  disabled={busy !== null}
                  onChange={(value) => {
                    setFeedback(null);
                    setMapResolution(value);
                  }}
                />
              </section>

              <section className="export-group">
                <ToggleSwitch
                  label="Scene objects"
                  description="Overlay top-down footprints of visible objects"
                  checked={includeObjects}
                  disabled={busy !== null}
                  onChange={(value) => {
                    setFeedback(null);
                    setIncludeObjects(value);
                  }}
                />
              </section>

              {!hasTerrain ? (
                <p className="export-notice">
                  <Mountain size={15} aria-hidden="true" />
                  <span>
                    {getMapUnavailableMessage(terrain.enabled, terrain.status)}
                  </span>
                </p>
              ) : terrain.status === "generating" ? (
                <p className="export-note">
                  Terrain is still updating in the background. Exports use the
                  last finished heightfield.
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="export-stack">
            <section className="export-summary" aria-label="Model contents">
              <div className="export-summary__row">
                <span className="export-summary__icon" aria-hidden="true">
                  <Mountain size={16} />
                </span>
                <span className="export-summary__copy">
                  <span className="export-summary__label">Terrain & water</span>
                  <span className="export-summary__desc">
                    {terrainData === null
                      ? "No terrain heightfield is available"
                      : includeTerrainLayer
                        ? `${terrainData.gridSize} × ${terrainData.gridSize} heightfield, vertex-coloured, plus a translucent water sheet`
                        : "Left out of this export"}
                  </span>
                </span>
              </div>

              <div className="export-summary__row">
                <span
                  className="export-summary__icon export-summary__icon--amber"
                  aria-hidden="true"
                >
                  <Box size={16} />
                </span>
                <span className="export-summary__copy">
                  <span className="export-summary__label">Scene objects</span>
                  <span className="export-summary__desc">
                    {visibleObjects > 0
                      ? hiddenObjects > 0
                        ? `${visibleObjects} visible, ${hiddenObjects} hidden skipped`
                        : `${visibleObjects} visible ${
                            visibleObjects === 1 ? "object" : "objects"
                          }`
                      : hiddenObjects > 0
                        ? `All ${hiddenObjects} objects are hidden`
                        : "No objects in the scene yet"}
                  </span>
                </span>
              </div>
            </section>

            <section className="export-group">
              <h3 className="export-group__title">Model format</h3>
              <SegmentedControl
                label="Model format"
                options={MODEL_FORMAT_OPTIONS}
                value={modelFormat}
                disabled={busy !== null}
                onChange={(value) => {
                  setFeedback(null);
                  setModelFormat(value);
                }}
              />
              <p className="export-note">
                {MODEL_FORMAT_DESCRIPTIONS[modelFormat]}
              </p>
            </section>

            <section className="export-group">
              <ToggleSwitch
                label="Include terrain"
                description={
                  terrainData === null
                    ? terrain.enabled
                      ? "Available once the heightfield finishes generating"
                      : "Terrain layer is hidden"
                    : "Heightfield mesh and translucent water sheet"
                }
                checked={includeTerrainLayer}
                disabled={!hasTerrain || busy !== null}
                onChange={(value) => {
                  setFeedback(null);
                  setIncludeTerrain(value);
                }}
              />
            </section>

            {!modelReady ? (
              <p className="export-notice">
                <Box size={15} aria-hidden="true" />
                <span>
                  Nothing to export yet. Add a visible object or include the
                  terrain layer to enable the 3D export.
                </span>
              </p>
            ) : (
              <p className="export-note">
                Hidden objects are skipped automatically, and materials keep
                their scene colours.
              </p>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
