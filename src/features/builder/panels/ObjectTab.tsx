import { Box, Copy, Trash2 } from "lucide-react";
import { IconButton } from "../../../components/ui/IconButton";
import { NumberField } from "../../../components/ui/NumberField";
import {
  createDuplicateObject,
  useBuilder,
  type SceneObject,
  type SceneVector3,
} from "../../../state/builder";
import {
  OBJECT_COLORS,
  OBJECT_COLOR_LABELS,
} from "../../../utils/sceneCatalog";
import { OBJECT_KIND_ICONS } from "../objectCatalog";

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

/** Properties for the selected scene object: transform, size and colour. */
export function ObjectTab() {
  const { state, dispatch } = useBuilder();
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
            transform, size and colour here.
          </p>
        </div>
      </div>
    );
  }

  const KindIcon = OBJECT_KIND_ICONS[selected.kind];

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
          <p className="object-tab__kind">{selected.kind}</p>
        </div>
        <div className="object-tab__actions">
          <IconButton
            label="Duplicate object"
            title="Duplicate (Ctrl+D)"
            icon={<Copy size={15} />}
            size="sm"
            onClick={() =>
              dispatch({
                type: "add-object",
                object: createDuplicateObject(selected, state.objects),
              })
            }
          />
          <IconButton
            label="Delete object"
            title="Delete (Del)"
            icon={<Trash2 size={15} />}
            size="sm"
            className="icon-btn--danger"
            onClick={() =>
              dispatch({ type: "remove-object", id: selected.id })
            }
          />
        </div>
      </div>

      <section className="panel-section" aria-labelledby="transform-heading">
        <div className="panel-section__header">
          <span id="transform-heading">Transform</span>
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
              onChange={(value) => updateSize(entry.field, value)}
            />
          ))}
        </div>
      </section>

      <section className="panel-section" aria-labelledby="appearance-heading">
        <div className="panel-section__header">
          <span id="appearance-heading">Appearance</span>
        </div>
        <div className="swatch-row" role="group" aria-label="Object colour">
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

      <p className="panel-hint">
        Use the Move, Rotate or Scale tool to drag the gizmo in the viewport.
        Values here update live as you edit.
      </p>
    </div>
  );
}
