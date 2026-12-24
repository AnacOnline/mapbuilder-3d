import {
  ArrowUpFromLine,
  LayoutGrid,
  Plus,
  SquareDashed,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { NumberField } from "../../../components/ui/NumberField";
import {
  createExtrusionObject,
  createPlacementObject,
  findLayer,
  getLayerDisplayName,
  isObjectLocked,
  useBuilder,
} from "../../../state/builder";
import { sampleTerrainSupportY } from "../../../terrain";
import { getWorldBrushOption } from "../../../world";
import { SHAPE_OPTIONS } from "../objectCatalog";
import { getToolById } from "../tools";

/**
 * Contextual options shown above the Properties tabs whenever a creation
 * tool is active: shape picker, plane placement and extrusion controls.
 */
export function ToolOptions() {
  const { state, dispatch } = useBuilder();
  const tool = getToolById(state.activeTool);

  if (
    state.activeTool !== "shape" &&
    state.activeTool !== "plane" &&
    state.activeTool !== "extrude" &&
    state.activeTool !== "paint"
  ) {
    return null;
  }

  const ToolIcon = tool.icon;
  const activeBrush = getWorldBrushOption(state.world.brush);
  const activeShape =
    SHAPE_OPTIONS.find((option) => option.id === state.activeShape) ??
    SHAPE_OPTIONS[0];
  const selected =
    state.objects.find((object) => object.id === state.selectedId) ?? null;
  const activeLayer = findLayer(state.layers, state.activeLayerId);
  const placementBlocked = activeLayer?.locked === true;
  const selectedLocked = selected ? isObjectLocked(selected, state.layers) : false;
  const placementNotice = placementBlocked
    ? `“${getLayerDisplayName(activeLayer)}” is locked. Unlock it or pick another layer to place objects.`
    : activeLayer === undefined
      ? "No layer is active; new objects land in Ungrouped."
      : null;

  const placeAtCenter = () => {
    if (placementBlocked) return;
    const kind = state.activeTool === "plane" ? "plane" : activeShape.id;
    const terrain = state.terrain;
    const baseY =
      terrain.enabled && terrain.data
        ? Math.round(sampleTerrainSupportY(terrain.data, 0, 0) * 100) / 100
        : 0;
    dispatch({
      type: "add-object",
      object: createPlacementObject(
        kind,
        state.objects,
        { x: 0, z: 0 },
        baseY,
        state.activeLayerId,
      ),
    });
  };

  const extrudeSelection = () => {
    if (!selected || selectedLocked) return;
    dispatch({
      type: "add-object",
      object: createExtrusionObject(
        selected,
        state.objects,
        state.extrudeHeight,
      ),
    });
  };

  return (
    <section className="tool-options" aria-label={`${tool.label} options`}>
      <div className="tool-options__header">
        <span className="tool-options__title">
          <ToolIcon size={13} strokeWidth={2.2} aria-hidden="true" />
          {tool.label}
        </span>
        <kbd className="kbd kbd--tiny" title={`Shortcut: ${tool.shortcut}`}>
          {tool.shortcut}
        </kbd>
      </div>

      {state.activeTool === "shape" ? (
        <>
          <div
            className="shape-picker"
            role="group"
            aria-label="Primitive shape"
          >
            {SHAPE_OPTIONS.map((option) => {
              const OptionIcon = option.icon;
              const isActive = option.id === state.activeShape;

              return (
                <button
                  key={option.id}
                  type="button"
                  className={`shape-pick${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  onClick={() =>
                    dispatch({ type: "set-active-shape", shape: option.id })
                  }
                >
                  <OptionIcon size={17} strokeWidth={2} aria-hidden="true" />
                  {option.label}
                </button>
              );
            })}
          </div>

          <p className="tool-options__text">
            Click the ground to place a{" "}
            <strong>{activeShape.label.toLowerCase()}</strong>
            {placementBlocked ? "." : ", or add one at the center."}
          </p>
          {placementNotice ? (
            <p className="tool-options__status" role="status">
              {placementNotice}
            </p>
          ) : null}

          <Button
            variant="primary"
            size="sm"
            className="tool-options__action"
            iconLeft={<Plus size={15} strokeWidth={2.4} />}
            disabled={placementBlocked}
            onClick={placeAtCenter}
          >
            Add at center
          </Button>
        </>
      ) : null}

      {state.activeTool === "plane" ? (
        <>
          <p className="tool-options__text">
            Click the ground to place a flat <strong>4 × 4 plane</strong>
            {placementBlocked ? "." : ", or add one at the center."} Great as a
            footprint for extrusion.
          </p>
          {placementNotice ? (
            <p className="tool-options__status" role="status">
              {placementNotice}
            </p>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            className="tool-options__action"
            iconLeft={<SquareDashed size={15} strokeWidth={2.2} />}
            disabled={placementBlocked}
            onClick={placeAtCenter}
          >
            Add plane at center
          </Button>
        </>
      ) : null}

      {state.activeTool === "extrude" ? (
        <>
          <p className="tool-options__text">
            Stack a new segment on the selected object&apos;s top face. Repeat
            to keep building upward.
          </p>

          <div className="tool-options__row">
            <NumberField
              label="Height"
              ariaLabel="Extrusion height"
              value={state.extrudeHeight}
              step={0.1}
              min={0.1}
              max={12}
              precision={2}
              onChange={(height) =>
                dispatch({ type: "set-extrude-height", height })
              }
            />
            <Button
              variant="primary"
              size="sm"
              className="tool-options__action"
              iconLeft={<ArrowUpFromLine size={15} strokeWidth={2.2} />}
              disabled={!selected || selectedLocked}
              onClick={extrudeSelection}
            >
              Extrude
            </Button>
          </div>

          <p className="tool-options__status">
            {!selected ? (
              "Select an object in the scene first."
            ) : selectedLocked ? (
              <>
                <strong>{selected.name}</strong> is locked; unlock it to extrude.
              </>
            ) : (
              <>
                Target: <strong>{selected.name}</strong>
              </>
            )}
          </p>
        </>
      ) : null}

      {state.activeTool === "paint" ? (
        <>
          {state.viewMode === "2d" ? (
            <p className="tool-options__text">
              Painting with <strong>{activeBrush.label.toLowerCase()}</strong>.
              Click or drag on the 2D map to paint tiles; right-drag erases.
              Pick another brush from the palette on the map or in the World
              tab.
            </p>
          ) : (
            <p className="tool-options__text">
              Painting with <strong>{activeBrush.label.toLowerCase()}</strong>.
              Click or drag on the ground to paint tiles; right-drag still pans
              the camera, scroll zooms.
            </p>
          )}
          <Button
            variant="secondary"
            size="sm"
            className="tool-options__action"
            iconLeft={<LayoutGrid size={14} />}
            onClick={() =>
              dispatch({ type: "set-inspector-tab", tab: "world" })
            }
          >
            Change brush in World tab
          </Button>
        </>
      ) : null}
    </section>
  );
}
