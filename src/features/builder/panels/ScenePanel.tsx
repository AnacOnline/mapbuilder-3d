import {
  ChevronLeft,
  Eye,
  EyeOff,
  Layers,
  LayoutGrid,
  Mountain,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import { useBuilder } from "../../../state/builder";
import { getTerrainPreset } from "../../../terrain";
import { summarizeWorld } from "../../../world";
import { OBJECT_KIND_ICONS } from "../objectCatalog";
import { TERRAIN_STATUS_LABELS } from "../terrainStatus";
import { WorldCanvasPreview } from "../world/WorldCanvasPreview";

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** Left utility panel: scene outliner, terrain summary and project facts. */
export function ScenePanel() {
  const { state, dispatch } = useBuilder();
  const { terrain } = state;
  const terrainPreset = getTerrainPreset(terrain.settings.preset);
  const terrainStatus = terrain.enabled ? terrain.status : "idle";
  const terrainStats = terrain.data?.stats ?? null;
  const worldSummary = summarizeWorld(state.world.cells);
  const hasWorldTiles = worldSummary.tiles > 0;

  const editTerrain = () => {
    dispatch({ type: "set-inspector-tab", tab: "terrain" });
    if (!state.panels.right) {
      dispatch({ type: "set-panel", panel: "right", open: true });
    }
  };

  const editWorld = () => {
    dispatch({ type: "set-inspector-tab", tab: "world" });
    if (!state.panels.right) {
      dispatch({ type: "set-panel", panel: "right", open: true });
    }
  };

  return (
    <aside className="side-panel scene-panel" aria-label="Scene panel">
      <div className="panel-header">
        <span className="panel-header__title">
          <Layers size={15} aria-hidden="true" />
          Scene
        </span>
        <IconButton
          label="Hide scene panel"
          icon={<ChevronLeft size={16} />}
          size="sm"
          onClick={() => dispatch({ type: "toggle-panel", panel: "left" })}
        />
      </div>

      <div className="panel-body">
        <section className="panel-section" aria-labelledby="outliner-heading">
          <div className="panel-section__header">
            <span id="outliner-heading">Outliner</span>
            <span className="panel-count">{state.objects.length}</span>
          </div>

          {state.objects.length === 0 ? (
            <div className="outliner-empty">
              <span className="outliner-empty__icon" aria-hidden="true">
                <Layers size={18} />
              </span>
              <p className="outliner-empty__title">No objects yet</p>
              <p className="outliner-empty__text">
                Pick the plane or shape tool, then click the ground to place
                your first piece.
              </p>
            </div>
          ) : (
            <ul className="outliner" aria-label="Scene objects">
              {state.objects.map((object) => {
                const isSelected = state.selectedId === object.id;
                const KindIcon = OBJECT_KIND_ICONS[object.kind];
                const rowClass = [
                  "outliner-row",
                  isSelected ? "is-selected" : null,
                  object.visible ? null : "is-hidden",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <li key={object.id} className={rowClass}>
                    <button
                      type="button"
                      className="outliner-row__main"
                      aria-pressed={isSelected}
                      title={object.name}
                      onClick={() =>
                        dispatch({ type: "select-object", id: object.id })
                      }
                    >
                      <span className="outliner-row__icon" aria-hidden="true">
                        <KindIcon size={14} strokeWidth={2} />
                      </span>
                      <span className="outliner-row__name">{object.name}</span>
                      <span
                        className={`color-dot color-dot--${object.color}`}
                        aria-hidden="true"
                      />
                    </button>
                    <IconButton
                      label={
                        object.visible
                          ? `Hide ${object.name}`
                          : `Show ${object.name}`
                      }
                      icon={
                        object.visible ? (
                          <Eye size={14} />
                        ) : (
                          <EyeOff size={14} />
                        )
                      }
                      size="sm"
                      className="outliner-row__eye"
                      onClick={() =>
                        dispatch({
                          type: "toggle-object-visibility",
                          id: object.id,
                        })
                      }
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          className="panel-section"
          aria-labelledby="terrain-summary-heading"
        >
          <div className="panel-section__header">
            <span id="terrain-summary-heading">Terrain</span>
            <span className={`terrain-status terrain-status--${terrainStatus}`}>
              <span className="terrain-status__dot" aria-hidden="true" />
              {TERRAIN_STATUS_LABELS[terrainStatus]}
            </span>
          </div>

          <div className="terrain-card">
            <span
              className={`terrain-card__thumb terrain-preset--${terrainPreset.id}`}
              aria-hidden="true"
            />
            <div className="terrain-card__copy">
              <p className="terrain-card__title">{terrainPreset.label}</p>
              <p className="terrain-card__meta">
                Seed {terrain.settings.seed} · relief{" "}
                {terrain.settings.heightScale.toFixed(1)} u
              </p>
              {terrainStats ? (
                <p className="terrain-card__meta">
                  {Math.round(terrainStats.landShare * 100)}% land ·{" "}
                  {terrainStats.riverCells} river cells
                </p>
              ) : (
                <p className="terrain-card__meta">
                  {terrain.enabled
                    ? "Generating heightfield…"
                    : "Terrain layer hidden"}
                </p>
              )}
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="terrain-card__action"
            iconLeft={<Mountain size={14} />}
            onClick={editTerrain}
          >
            Edit terrain
          </Button>
        </section>

        <section className="panel-section" aria-labelledby="world-summary-heading">
          <div className="panel-section__header">
            <span id="world-summary-heading">Tile world</span>
            <span className="panel-count">
              {state.world.gridSize} × {state.world.gridSize}
            </span>
          </div>

          <div className="world-card">
            <WorldCanvasPreview
              data={state.world}
              className="world-card__thumb"
            />
            <div className="world-card__copy">
              <p className="world-card__title">
                {hasWorldTiles
                  ? `${worldSummary.tiles} ${
                      worldSummary.tiles === 1 ? "tile" : "tiles"
                    } placed`
                  : "Empty tile grid"}
              </p>
              {hasWorldTiles ? (
                <>
                  <p className="world-card__meta">
                    {worldSummary.walkable} walkable ·{" "}
                    {plural(worldSummary.walls, "wall")} ·{" "}
                    {plural(worldSummary.houses, "house")}
                  </p>
                  <p className="world-card__meta">
                    {plural(worldSummary.entries, "entry")} ·{" "}
                    {plural(worldSummary.exits, "exit")} ·{" "}
                    {plural(state.world.characters.length, "character")}
                  </p>
                </>
              ) : (
                <p className="world-card__meta">
                  Start blank with any brush, or apply a ready-made layout.
                </p>
              )}
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="world-card__action"
            iconLeft={<LayoutGrid size={14} />}
            onClick={editWorld}
          >
            Open World tab
          </Button>
        </section>

        <section className="panel-section" aria-labelledby="project-heading">
          <div className="panel-section__header">
            <span id="project-heading">Project</span>
          </div>
          <dl className="panel-facts">
            <div className="panel-facts__row">
              <dt>Name</dt>
              <dd>{state.projectName}</dd>
            </div>
            <div className="panel-facts__row">
              <dt>Objects</dt>
              <dd>{state.objects.length}</dd>
            </div>
            <div className="panel-facts__row">
              <dt>Renderer</dt>
              <dd>Three.js</dd>
            </div>
            <div className="panel-facts__row">
              <dt>Storage</dt>
              <dd>This browser</dd>
            </div>
          </dl>
        </section>

        <p className="panel-hint">
          Everything is generated locally. Nothing leaves this device unless
          you export it.
        </p>
      </div>

      <div className="panel-footer">
        <span className="panel-footer__dot" aria-hidden="true" />
        Local draft · not shared
      </div>
    </aside>
  );
}
