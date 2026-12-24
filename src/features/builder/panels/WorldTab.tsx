import { useState } from "react";
import {
  Grid3x3,
  Paintbrush,
  Trash2,
} from "lucide-react";
import {
  Button,
  ConfirmDialog,
  SegmentedControl,
} from "../../../components/ui";
import { useBuilder } from "../../../state/builder";
import {
  WORLD_GRID_SIZES,
  getWorldBrushOption,
  getWorldPrototype,
  summarizeWorld,
  type WorldBrush,
  type WorldGridSize,
  type WorldPrototypeId,
} from "../../../world";
import { WorldBrushPalette } from "../world/WorldBrushPalette";
import { WorldPrototypePicker } from "../world/WorldPrototypePicker";

const GRID_SIZE_OPTIONS = WORLD_GRID_SIZES.map((size) => ({
  value: size,
  label: `${size} × ${size}`,
}));

/**
 * World tab: starter layouts, the tile brush palette, grid size, tile counts
 * and the clear action. Every control only dispatches plain builder actions;
 * the 3D viewport (and later the 2D map) renders the same `world` slice.
 */
export function WorldTab() {
  const { state, dispatch } = useBuilder();
  const { world } = state;
  const summary = summarizeWorld(world.cells);
  const brush = getWorldBrushOption(world.brush);
  const painting = state.activeTool === "paint";
  const is2D = state.viewMode === "2d";
  const surfaceLabel = is2D ? "2D map" : "3D ground";
  const hasWorldContent =
    summary.tiles > 0 || world.characters.length > 0;

  const [pendingPrototype, setPendingPrototype] =
    useState<WorldPrototypeId | null>(null);
  const [clearOpen, setClearOpen] = useState(false);

  const selectBrush = (next: WorldBrush) => {
    dispatch({ type: "set-world-brush", brush: next });
  };

  const activatePainting = () => {
    dispatch({ type: "set-tool", tool: "paint" });
  };

  const requestPrototype = (id: WorldPrototypeId) => {
    if (hasWorldContent) {
      setPendingPrototype(id);
      return;
    }
    dispatch({ type: "apply-world-prototype", prototype: id });
  };

  const pendingLayout = pendingPrototype
    ? getWorldPrototype(pendingPrototype)
    : null;

  return (
    <div className="tab-pane">
      <section className="panel-section" aria-labelledby="world-layouts-heading">
        <div className="panel-section__header">
          <span id="world-layouts-heading">Starter layouts</span>
          <span className="panel-count">3 ready-made</span>
        </div>

        <WorldPrototypePicker onSelect={requestPrototype} />

        <p className="world-note">
          Layouts fill the tile grid at 24 × 24 and hide the terrain layer so
          you start on a flat canvas. Scene objects stay untouched; turn terrain
          back on any time in the Terrain tab.
        </p>
      </section>

      <section className="panel-section" aria-labelledby="world-brush-heading">
        <div className="panel-section__header">
          <span id="world-brush-heading">Tile brush</span>
          <span className="panel-count">{brush.label}</span>
        </div>

        <WorldBrushPalette brush={world.brush} onSelect={selectBrush} />

        <p className="world-brush-desc">
          <strong>{brush.label}</strong> — {brush.description}
        </p>

        {painting ? (
          <p className="world-active-note" role="status">
            <Paintbrush size={13} aria-hidden="true" />
            Tiles tool active — click or drag on the {surfaceLabel}.
          </p>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            className="world-activate"
            iconLeft={<Paintbrush size={14} />}
            onClick={activatePainting}
          >
            Paint on the {surfaceLabel}
          </Button>
        )}
      </section>

      <section className="panel-section" aria-labelledby="world-grid-heading">
        <div className="panel-section__header">
          <span id="world-grid-heading">Grid</span>
          <span className="panel-count">
            {world.gridSize} × {world.gridSize}
          </span>
        </div>

        <SegmentedControl<WorldGridSize>
          label="Tile grid size"
          options={GRID_SIZE_OPTIONS}
          value={world.gridSize}
          onChange={(gridSize) =>
            dispatch({ type: "set-world-grid-size", gridSize })
          }
        />

        <p className="world-note">
          Resizing keeps tiles anchored at the north-west corner and drops
          anything outside the new grid.
        </p>
      </section>

      <section className="panel-section" aria-labelledby="world-stats-heading">
        <div className="panel-section__header">
          <span id="world-stats-heading">Tile map</span>
        </div>

        <dl className="world-stats">
          <div className="world-stat">
            <dt>Tiles</dt>
            <dd>{summary.tiles}</dd>
          </div>
          <div className="world-stat">
            <dt>Walkable</dt>
            <dd>{summary.walkable}</dd>
          </div>
          <div className="world-stat">
            <dt>Walls</dt>
            <dd>{summary.walls}</dd>
          </div>
          <div className="world-stat">
            <dt>Houses</dt>
            <dd>{summary.houses}</dd>
          </div>
          <div className="world-stat">
            <dt>Entries</dt>
            <dd>{summary.entries}</dd>
          </div>
          <div className="world-stat">
            <dt>Exits</dt>
            <dd>{summary.exits}</dd>
          </div>
        </dl>

        {summary.tiles === 0 ? (
          <p className="world-note">
            Nothing painted yet. Pick a starter layout above, or choose a brush
            and start from an empty grid.
          </p>
        ) : null}

        <Button
          variant="danger"
          size="sm"
          className="world-clear"
          iconLeft={<Trash2 size={14} />}
          disabled={!hasWorldContent}
          onClick={() => setClearOpen(true)}
        >
          Clear tile map
        </Button>
      </section>

      <p className="panel-hint">
        Tiles are stored as a compact grid in the project file and rendered by
        both the 3D viewport and the 2D map. Use the 3D / 2D toggle at the top
        of the view to paint from above; grid sizes are{" "}
        {WORLD_GRID_SIZES.join(", ")} cells per side. Characters and Explore
        mode live in the Cast tab.
      </p>

      <ConfirmDialog
        open={pendingLayout !== null}
        title={
          pendingLayout
            ? `Use the ${pendingLayout.label} layout?`
            : "Use this layout?"
        }
        description={
          pendingLayout
            ? `This replaces the current tile map and characters with the ${pendingLayout.label} prototype (${pendingLayout.meta}). Scene objects stay untouched. You can undo this from the top bar.`
            : ""
        }
        confirmLabel="Use layout"
        cancelLabel="Keep tile map"
        tone="danger"
        icon={<Grid3x3 size={17} />}
        onConfirm={() => {
          if (pendingPrototype) {
            dispatch({
              type: "apply-world-prototype",
              prototype: pendingPrototype,
            });
          }
          setPendingPrototype(null);
        }}
        onClose={() => setPendingPrototype(null)}
      />

      <ConfirmDialog
        open={clearOpen}
        title="Clear the tile map?"
        description={`This removes ${summary.tiles} ${
          summary.tiles === 1 ? "tile" : "tiles"
        } and ${world.characters.length} ${
          world.characters.length === 1 ? "character" : "characters"
        } from the grid. Scene objects stay untouched. You can undo this from the top bar.`}
        confirmLabel="Clear tile map"
        cancelLabel="Keep tiles"
        tone="danger"
        icon={<Trash2 size={17} />}
        onConfirm={() => {
          dispatch({ type: "clear-world" });
          setClearOpen(false);
        }}
        onClose={() => setClearOpen(false)}
      />
    </div>
  );
}
