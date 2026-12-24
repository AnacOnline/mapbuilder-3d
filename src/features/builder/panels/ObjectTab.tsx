import { Box, Copy, Lock, Trash2 } from "lucide-react";
import { IconButton } from "../../../components/ui/IconButton";
import { NumberField } from "../../../components/ui/NumberField";
import { ToggleSwitch } from "../../../components/ui/ToggleSwitch";
import {
  createDuplicateObject,
  findLayer,
  getLayerDisplayName,
  isLayerLocked,
  useBuilder,
  type SceneObject,
  type SceneVector3,
} from "../../../state/builder";
import {
  OBJECT_COLORS,
  OBJECT_COLOR_LABELS,
} from "../../../utils/sceneCatalog";
import { OBJECT_KIND_ICONS } from "../objectCatalog";
import { LayerTab } from "./LayerTab";

type VectorField = "position" | "rotation" | "scale";
type Axis = keyof SceneVector3;
type SizeField = keyof SceneObject["size"];

const AXES: Axis[] = ["x", "y", "z"];

const VECTOR_CONFIG: Array<{
  field: VectorField;
  legend: string;
  step: number;
  min?: number;
}> = [
  { field: "position", legend: "Position", step: 0.1 },
  { field: "rotation", legend: "Rotation (°)", step: 5 },
  { field: "scale", legend: "Scale", step: 0.1, min: 0.1 },
];

const SIZE_CONFIG: Array<{ field: SizeField; label: string }> = [
  { field: "width", label: "Width" },
  { field: "height", label: "Height" },
  { field: "depth", label: "Depth" },
];

/**
 * Properties for the selected object: layer membership and lock, transform,
 * size and colour. When a layer (rather than an element) is selected, the
 * same tab hosts the layer inspector instead.
 */
export function ObjectTab() {
  const { state, dispatch } = useBuilder();
  const selectedLayer =
    state.layers.find((layer) => layer.id === state.selectedLayerId) ?? null;

  if (selectedLayer) return <LayerTab layer={selectedLayer} />;

  const selected =
    state.objects.find((object) => object.id === state.selectedId) ?? null;

  if (!selected) {
    return (
      <div className="tab-pane">
        <div className="inspector-empty">
          <span className="inspector-empty__icon" aria-hidden="true">
            <Box size={20} />
          </span>
          <p className="inspector-empty__title">No object selected</p>
          <p className="inspector-empty__text">
            Select an object in the viewport or the scene list to edit its
            transform, size and colour here. Select a layer to move, rotate or
            scale its elements together.
          </p>
        </div>
      </div>
    );
  }

  const KindIcon = OBJECT_KIND_ICONS[selected.kind];
  const objectLayer = findLayer(state.layers, selected.layerId);
  const layerLocked = isLayerLocked(state.layers, selected.layerId);
  const locked = selected.locked || layerLocked;
  const layerName = objectLayer
    ? getLayerDisplayName(objectLayer)
    : "Ungrouped";
  const layerValue = objectLayer?.id ?? "";

  const lockNotice =
    selected.locked && layerLocked
      ? "This element and its layer are locked. Unlock both to edit the transform, size, colour or layer."
      : layerLocked
        ? `Layer “${layerName}” is locked. Unlock it to edit this element's transform, size, colour or layer.`
        : "This element is locked. Unlock it to edit its transform, size, colour or layer.";

  const updateVector = (
    field: VectorField,
    axis: Axis,
    value: number,
  ) => {
    const nextVector: SceneVector3 = { ...selected[field], [axis]: value };
    const changes =
      field === "position"
        ? { position: nextVector }
        : field === "rotation"
          ? { rotation: nextVector }
          : { scale: nextVector };

    dispatch({ type: "update-object", id: selected.id, changes });
  };

  const updateSize = (field: SizeField, value: number) => {
    dispatch({
      type: "update-object",
      id: selected.id,
      changes: { size: { ...selected.size, [field]: value } },
    });
  };

  const sizeFields =
    selected.kind === "plane"
      ? SIZE_CONFIG.filter((entry) => entry.field !== "height")
      : SIZE_CONFIG;

  return (
    <div className="tab-pane">
      <div className="object-tab__header">
        <span className="object-tab__icon" aria-hidden="true">
          <KindIcon size={17} strokeWidth={2} />
        </span>
        <div className="object-tab__title">
          <p className="object-tab__name">{selected.name}</p>
          <p className="object-tab__kind">
            {selected.kind} · {layerName}
          </p>
        </div>
        <div className="object-tab__actions">
          <IconButton
            label="Duplicate object"
            title={
              locked ? "Unlock to duplicate" : "Duplicate (Ctrl+D) in the same layer"
            }
            icon={<Copy size={15} />}
            size="sm"
            disabled={locked}
            onClick={() =>
              dispatch({
                type: "add-object",
                object: createDuplicateObject(selected, state.objects),
              })
            }
          />
          <IconButton
            label="Delete object"
            title={locked ? "Unlock to delete" : "Delete (Del)"}
            icon={<Trash2 size={15} />}
            size="sm"
            className="icon-btn--danger"
            disabled={locked}
            onClick={() =>
              dispatch({ type: "remove-object", id: selected.id })
            }
          />
        </div>
      </div>

      {locked ? (
        <p className="inspector-notice" role="status">
          <Lock size={14} aria-hidden="true" />
          <span>{lockNotice}</span>
        </p>
      ) : null}

      <section className="panel-section" aria-labelledby="transform-heading">
        <div className="panel-section__header">
          <span id="transform-heading">Transform</span>
          {locked ? (
            <span className="panel-section__flag">
              <Lock size={11} aria-hidden="true" /> Locked
            </span>
          ) : null}
        </div>

        {VECTOR_CONFIG.map((config) => (
          <div
            key={config.field}
            className="vector-field"
            role="group"
            aria-label={config.legend}
          >
            <p className="vector-field__legend">{config.legend}</p>
            <div className="field-grid">
              {AXES.map((axis) => (
                <NumberField
                  key={axis}
                  label={axis.toUpperCase()}
                  ariaLabel={`${config.legend} ${axis.toUpperCase()}`}
                  value={selected[config.field][axis]}
                  step={config.step}
                  min={config.min}
                  precision={config.field === "rotation" ? 1 : 2}
                  disabled={locked}
                  onChange={(value) => updateVector(config.field, axis, value)}
                />
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="panel-section" aria-labelledby="size-heading">
        <div className="panel-section__header">
          <span id="size-heading">Size</span>
        </div>
        <div
          className={`field-grid${sizeFields.length === 2 ? " field-grid--two" : ""}`}
          role="group"
          aria-label="Object dimensions"
        >
          {sizeFields.map((entry) => (
            <NumberField
              key={entry.field}
              label={entry.label}
              ariaLabel={`${entry.label} in world units`}
              value={selected.size[entry.field]}
              step={0.1}
              min={0.1}
              max={60}
              precision={2}
              disabled={locked}
              onChange={(value) => updateSize(entry.field, value)}
            />
          ))}
        </div>
      </section>

      <section className="panel-section" aria-labelledby="appearance-heading">
        <div className="panel-section__header">
          <span id="appearance-heading">Appearance</span>
        </div>
        <div
          className="swatch-row"
          role="group"
          aria-label="Object colour"
          aria-disabled={locked}
        >
          {OBJECT_COLORS.map((color) => {
            const isActive = selected.color === color;
            const label = OBJECT_COLOR_LABELS[color];

            return (
              <button
                key={color}
                type="button"
                className={`swatch swatch--${color}${isActive ? " is-active" : ""}`}
                aria-label={label}
                aria-pressed={isActive}
                title={label}
                disabled={locked}
                onClick={() =>
                  dispatch({
                    type: "update-object",
                    id: selected.id,
                    changes: { color },
                  })
                }
              />
            );
          })}
        </div>
      </section>

      <section className="panel-section" aria-labelledby="layer-lock-heading">
        <div className="panel-section__header">
          <span id="layer-lock-heading">Layer &amp; lock</span>
        </div>
        <div className="toggle-list">
          <label className="object-layer-field">
            <span className="object-layer-field__label">Layer</span>
            <select
              className="text-field object-layer-field__select"
              aria-label="Object layer"
              value={layerValue}
              disabled={locked}
              onChange={(event) =>
                dispatch({
                  type: "move-object-to-layer",
                  id: selected.id,
                  layerId:
                    event.target.value === "" ? null : event.target.value,
                })
              }
            >
              <option value="">Ungrouped</option>
              {state.layers.map((layer) => (
                <option
                  key={layer.id}
                  value={layer.id}
                  disabled={layer.locked && layer.id !== selected.layerId}
                >
                  {getLayerDisplayName(layer)}
                  {layer.locked ? " (locked)" : ""}
                </option>
              ))}
            </select>
          </label>
          <ToggleSwitch
            label="Visible"
            description="Hidden elements stay in the layer and are skipped on export"
            checked={selected.visible}
            onChange={() =>
              dispatch({ type: "toggle-object-visibility", id: selected.id })
            }
          />
          <ToggleSwitch
            label="Lock element"
            description="Blocks transform, duplicate, delete and excluding from the layer"
            checked={selected.locked}
            onChange={(next) =>
              dispatch({
                type: "set-object-locked",
                id: selected.id,
                locked: next,
              })
            }
          />
        </div>
      </section>

      <p className="panel-hint">
        Use the Move, Rotate or Scale tool to drag the gizmo in the viewport.
        Lock an element or its layer to protect it from edits; visibility and
        locks can always be toggled here.
      </p>
    </div>
  );
}
