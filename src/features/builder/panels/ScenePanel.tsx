import { useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FolderOpen,
  Layers,
  LayoutGrid,
  Lock,
  LockOpen,
  Mountain,
  Plus,
  Unlink,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import {
  MAX_LAYERS,
  createLayer,
  findLayer,
  getLayerDisplayName,
  getLayerMembers,
  getUngroupedObjects,
  useBuilder,
  type Layer,
  type SceneObject,
} from "../../../state/builder";
import { getTerrainPreset } from "../../../terrain";
import { summarizeWorld } from "../../../world";
import { OBJECT_KIND_ICONS } from "../objectCatalog";
import { TERRAIN_STATUS_LABELS } from "../terrainStatus";
import { WorldCanvasPreview } from "../world/WorldCanvasPreview";

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

const UNGROUPED_KEY = "ungrouped";

interface LayerObjectRowProps {
  object: SceneObject;
  /** Owning layer, or null for ungrouped elements (no exclude action). */
  layer: Layer | null;
  selected: boolean;
}

/** One scene element nested under a layer (or Ungrouped) in the tree. */
function LayerObjectRow({ object, layer, selected }: LayerObjectRowProps) {
  const { dispatch } = useBuilder();
  const KindIcon = OBJECT_KIND_ICONS[object.kind];
  const layerVisible = layer ? layer.visible : true;
  const layerLocked = layer ? layer.locked : false;
  const effectivelyVisible = object.visible && layerVisible;
  const hiddenByLayer = layerVisible ? false : object.visible;
  const excludeDisabled = layerLocked || object.locked;

  const hiddenHint = hiddenByLayer
    ? " · hidden by layer"
    : object.visible
      ? ""
      : " · hidden";

  return (
    <li
      className={[
        "outliner-row",
        "outliner-row--member",
        selected ? "is-selected" : null,
        effectivelyVisible ? null : "is-hidden",
        layerLocked || object.locked ? "is-locked" : null,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        className="outliner-row__main"
        aria-pressed={selected}
        title={`${object.name}${hiddenHint}${
          layerLocked
            ? " · layer locked"
            : object.locked
              ? " · element locked"
              : ""
        }`}
        onClick={() => dispatch({ type: "select-object", id: object.id })}
      >
        <span className="outliner-row__icon" aria-hidden="true">
          <KindIcon size={13} strokeWidth={2} />
        </span>
        <span className="outliner-row__name">{object.name}</span>
        {object.locked ? (
          <Lock
            size={11}
            className="outliner-row__flag"
            aria-label="Element locked"
          />
        ) : null}
        <span
          className={`color-dot color-dot--${object.color}`}
          aria-hidden="true"
        />
      </button>

      <IconButton
        label={
          object.visible ? `Hide ${object.name}` : `Show ${object.name}`
        }
        title={
          hiddenByLayer && object.visible
            ? "Visible on the element, hidden by its layer"
            : object.visible
              ? "Hide element"
              : "Show element"
        }
        icon={
          object.visible ? <Eye size={13} /> : <EyeOff size={13} />
        }
        size="sm"
        className={`outliner-row__eye${object.visible ? "" : " is-muted"}`}
        onClick={() =>
          dispatch({ type: "toggle-object-visibility", id: object.id })
        }
      />

      <IconButton
        label={
          object.locked ? `Unlock ${object.name}` : `Lock ${object.name}`
        }
        title={
          layerLocked
            ? "Layer lock already protects this element"
            : object.locked
              ? "Unlock element"
              : "Lock element"
        }
        icon={
          object.locked ? <Lock size={13} /> : <LockOpen size={13} />
        }
        size="sm"
        className={`outliner-row__eye${object.locked ? " is-warn" : ""}`}
        onClick={() =>
          dispatch({
            type: "set-object-locked",
            id: object.id,
            locked: !object.locked,
          })
        }
      />

      {layer ? (
        <IconButton
          label={`Exclude ${object.name} from ${getLayerDisplayName(layer)}`}
          title={
            excludeDisabled
              ? "Unlock the element and layer to exclude it"
              : "Exclude from layer (moves to Ungrouped)"
          }
          icon={<Unlink size={13} />}
          size="sm"
          className="outliner-row__eye"
          disabled={excludeDisabled}
          onClick={() =>
            dispatch({
              type: "move-object-to-layer",
              id: object.id,
              layerId: null,
            })
          }
        />
      ) : null}
    </li>
  );
}

/**
 * Left utility panel: layers / scene tree, terrain summary, tile world and
 * project facts. Layers group scene objects (elements); selecting a layer
 * targets all of its eligible elements together, while each row exposes
 * show/hide, lock and exclude controls.
 */
export function ScenePanel() {
  const { state, dispatch } = useBuilder();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const { terrain } = state;
  const terrainPreset = getTerrainPreset(terrain.settings.preset);
  const terrainStatus = terrain.enabled ? terrain.status : "idle";
  const terrainStats = terrain.data?.stats ?? null;
  const worldSummary = summarizeWorld(state.world.cells);
  const hasWorldTiles = worldSummary.tiles > 0;

  const ungrouped = getUngroupedObjects(state.objects);
  const activeLayer = findLayer(state.layers, state.activeLayerId);
  const activeLocked = activeLayer?.locked === true;
  const activeHidden = activeLayer ? !activeLayer.visible : false;
  const atLayerLimit = state.layers.length >= MAX_LAYERS;
  const hasSceneContent =
    state.layers.length > 0 || state.objects.length > 0;

  const toggleGroup = (key: string) => {
    setCollapsed((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const addLayer = () => {
    dispatch({ type: "add-layer", layer: createLayer(state.layers) });
  };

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
            <span id="outliner-heading">Layers</span>
            <div className="layer-section__actions">
              <span className="panel-count">
                {state.layers.length}/{MAX_LAYERS}
              </span>
              <IconButton
                label="Add layer"
                title={
                  atLayerLimit
                    ? `Layer limit (${MAX_LAYERS}) reached`
                    : "Add layer"
                }
                icon={<Plus size={14} />}
                size="sm"
                disabled={atLayerLimit}
                onClick={addLayer}
              />
            </div>
          </div>

          {activeLayer && activeLocked ? (
            <p className="layer-notice" role="status">
              <Lock size={13} aria-hidden="true" />
              <span>
                “{getLayerDisplayName(activeLayer)}” is locked. Unlock it to add
                or edit elements.
              </span>
            </p>
          ) : activeLayer && activeHidden ? (
            <p className="layer-notice layer-notice--info" role="status">
              <EyeOff size={13} aria-hidden="true" />
              <span>
                “{getLayerDisplayName(activeLayer)}” is hidden. New placements
                reveal it.
              </span>
            </p>
          ) : null}

          {!hasSceneContent ? (
            <div className="outliner-empty">
              <span className="outliner-empty__icon" aria-hidden="true">
                <Layers size={18} />
              </span>
              <p className="outliner-empty__title">No objects yet</p>
              <p className="outliner-empty__text">
                Add a layer to group objects, or pick the plane or shape tool
                and click the ground to place your first piece.
              </p>
            </div>
          ) : (
            <ul className="layer-tree" aria-label="Scene layers">
              {state.layers.map((layer) => {
                const members = getLayerMembers(state.objects, layer.id);
                const displayName = getLayerDisplayName(layer);
                const isSelected = state.selectedLayerId === layer.id;
                const isActive = state.activeLayerId === layer.id;
                const isCollapsed = collapsed[layer.id] === true;
                const childrenId = `layer-children-${layer.id}`;
                const rowClass = [
                  "layer-row",
                  isSelected ? "is-selected" : null,
                  isActive ? "is-active" : null,
                  layer.visible ? null : "is-hidden",
                  layer.locked ? "is-locked" : null,
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <li key={layer.id} className="layer-group">
                    <div className={rowClass}>
                      <button
                        type="button"
                        className="layer-row__chevron"
                        aria-label={
                          isCollapsed
                            ? `Expand ${displayName}`
                            : `Collapse ${displayName}`
                        }
                        aria-expanded={!isCollapsed}
                        aria-controls={childrenId}
                        onClick={() => toggleGroup(layer.id)}
                      >
                        {isCollapsed ? (
                          <ChevronRight size={13} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={13} aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        className="layer-row__main"
                        aria-pressed={isSelected}
                        title={`${
                          isActive ? "Active layer · new objects land here" : displayName
                        }${layer.locked ? " · locked" : ""}${
                          layer.visible ? "" : " · hidden"
                        }`}
                        onClick={() =>
                          dispatch({ type: "select-layer", id: layer.id })
                        }
                      >
                        <span className="layer-row__icon" aria-hidden="true">
                          <Layers size={14} strokeWidth={2} />
                        </span>
                        <span className="layer-row__title">{displayName}</span>
                        {isActive ? (
                          <span
                            className="layer-row__active"
                            title="Active layer"
                            aria-label="Active layer"
                            role="img"
                          />
                        ) : null}
                        <span className="layer-row__count">
                          {members.length}
                        </span>
                      </button>

                      <IconButton
                        label={
                          layer.visible
                            ? `Hide layer ${displayName}`
                            : `Show layer ${displayName}`
                        }
                        title={
                          layer.visible
                            ? "Hide whole layer"
                            : "Show whole layer"
                        }
                        icon={
                          layer.visible ? (
                            <Eye size={14} />
                          ) : (
                            <EyeOff size={14} />
                          )
                        }
                        size="sm"
                        className={`layer-row__action${
                          layer.visible ? "" : " is-muted"
                        }`}
                        onClick={() =>
                          dispatch({
                            type: "set-layer-visibility",
                            id: layer.id,
                            visible: !layer.visible,
                          })
                        }
                      />

                      <IconButton
                        label={
                          layer.locked
                            ? `Unlock layer ${displayName}`
                            : `Lock layer ${displayName}`
                        }
                        title={
                          layer.locked
                            ? "Unlock layer"
                            : "Lock layer (blocks edits on every element)"
                        }
                        icon={
                          layer.locked ? (
                            <Lock size={14} />
                          ) : (
                            <LockOpen size={14} />
                          )
                        }
                        size="sm"
                        className={`layer-row__action${
                          layer.locked ? " is-warn" : ""
                        }`}
                        onClick={() =>
                          dispatch({
                            type: "set-layer-locked",
                            id: layer.id,
                            locked: !layer.locked,
                          })
                        }
                      />
                    </div>

                    {isCollapsed ? null : (
                      <ul
                        id={childrenId}
                        className="layer-children"
                        aria-label={`Elements in ${displayName}`}
                      >
                        {members.length === 0 ? (
                          <li className="layer-empty">
                            {isActive
                              ? "Empty layer · new objects land here"
                              : "Empty layer"}
                          </li>
                        ) : (
                          members.map((object) => (
                            <LayerObjectRow
                              key={object.id}
                              object={object}
                              layer={layer}
                              selected={state.selectedId === object.id}
                            />
                          ))
                        )}
                      </ul>
                    )}
                  </li>
                );
              })}

              {ungrouped.length > 0 ? (
                <li className="layer-group layer-group--ungrouped">
                  {(() => {
                    const ungroupedCollapsed =
                      collapsed[UNGROUPED_KEY] === true;
                    return (
                      <>
                        <div className="layer-row layer-row--ungrouped">
                          <button
                            type="button"
                            className="layer-row__chevron"
                            aria-label={
                              ungroupedCollapsed
                                ? "Expand Ungrouped"
                                : "Collapse Ungrouped"
                            }
                            aria-expanded={!ungroupedCollapsed}
                            aria-controls="layer-children-ungrouped"
                            onClick={() => toggleGroup(UNGROUPED_KEY)}
                          >
                            {ungroupedCollapsed ? (
                              <ChevronRight size={13} aria-hidden="true" />
                            ) : (
                              <ChevronDown size={13} aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            className="layer-row__main"
                            title="Elements not assigned to a layer"
                            onClick={() => toggleGroup(UNGROUPED_KEY)}
                          >
                            <span
                              className="layer-row__icon"
                              aria-hidden="true"
                            >
                              <FolderOpen size={14} strokeWidth={2} />
                            </span>
                            <span className="layer-row__title">Ungrouped</span>
                            <span className="layer-row__count">
                              {ungrouped.length}
                            </span>
                          </button>
                        </div>

                        {ungroupedCollapsed ? null : (
                          <ul
                            id="layer-children-ungrouped"
                            className="layer-children"
                            aria-label="Ungrouped elements"
                          >
                            {ungrouped.map((object) => (
                              <LayerObjectRow
                                key={object.id}
                                object={object}
                                layer={null}
                                selected={state.selectedId === object.id}
                              />
                            ))}
                          </ul>
                        )}
                      </>
                    );
                  })()}
                </li>
              ) : null}
            </ul>
          )}

          {state.layers.length > 0 ? (
            <p className="layer-tree__hint">
              Click a layer to select and activate it. New objects join the
              active layer; exclude an element to move it to Ungrouped.
            </p>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              className="layer-tree__add"
              iconLeft={<Plus size={14} />}
              disabled={atLayerLimit}
              onClick={addLayer}
            >
              Add layer
            </Button>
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
              <dt>Layers</dt>
              <dd>{state.layers.length}</dd>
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
