import { EyeOff, Layers, Lock, Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import { ToggleSwitch } from "../../../components/ui/ToggleSwitch";
import {
  MAX_LAYERS,
  MAX_LAYER_NAME_LENGTH,
  createLayer,
  getLayerDisplayName,
  getLayerMembers,
  getLayerTransformTargets,
  useBuilder,
  type Layer,
  type SceneVector3,
} from "../../../state/builder";

type Axis = keyof SceneVector3;

const AXES: Axis[] = ["x", "y", "z"];

function axisVector(axis: Axis, value: number): Partial<SceneVector3> {
  if (axis === "x") return { x: value };
  if (axis === "y") return { y: value };
  return { z: value };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

interface BulkRowProps {
  action: string;
  axis: Axis | "all";
  minusLabel: string;
  plusLabel: string;
  minusAria: string;
  plusAria: string;
  disabled: boolean;
  onStep: (amount: number) => void;
}

/** One label + two opposing quick-action buttons inside the layer inspector. */
function BulkRow({
  action,
  axis,
  minusLabel,
  plusLabel,
  minusAria,
  plusAria,
  disabled,
  onStep,
}: BulkRowProps) {
  return (
    <div
      className="layer-bulk__row"
      role="group"
      aria-label={action}
    >
      <span className="layer-bulk__axis" aria-hidden="true">
        {axis === "all" ? "All" : axis.toUpperCase()}
      </span>
      <Button
        variant="secondary"
        size="sm"
        aria-label={minusAria}
        disabled={disabled}
        onClick={() => onStep(-1)}
      >
        {minusLabel}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        aria-label={plusAria}
        disabled={disabled}
        onClick={() => onStep(1)}
      >
        {plusLabel}
      </Button>
    </div>
  );
}

/**
 * Properties shown when a layer is selected as one group: rename, visibility
 * and lock switches, delete, and quick bulk transforms around the shared
 * centroid. Every bulk button dispatches one `transform-layer` action.
 */
export function LayerTab({ layer }: { layer: Layer }) {
  const { state, dispatch } = useBuilder();
  const members = getLayerMembers(state.objects, layer.id);
  const targets = getLayerTransformTargets(state.objects, state.layers, layer.id);
  const canTransform = targets.length > 0;
  const skipped = members.length - targets.length;
  const displayName = getLayerDisplayName(layer);

  const move = (axis: Axis, amount: number) => {
    dispatch({
      type: "transform-layer",
      layerId: layer.id,
      translation: axisVector(axis, amount),
    });
  };
  const rotate = (axis: Axis, degrees: number) => {
    dispatch({
      type: "transform-layer",
      layerId: layer.id,
      rotation: axisVector(axis, degrees),
    });
  };
  const scaleAll = (factor: number) => {
    dispatch({
      type: "transform-layer",
      layerId: layer.id,
      scale: { x: factor, y: factor, z: factor },
    });
  };

  return (
    <div className="tab-pane">
      <div className="object-tab__header">
        <span className="object-tab__icon" aria-hidden="true">
          <Layers size={17} strokeWidth={2} />
        </span>
        <div className="object-tab__title">
          <p className="object-tab__name">{displayName}</p>
          <p className="object-tab__kind">
            Layer · {plural(members.length, "element")}
          </p>
        </div>
        <div className="object-tab__actions">
          <IconButton
            label="Add layer"
            title={
              state.layers.length >= MAX_LAYERS
                ? `Layer limit (${MAX_LAYERS}) reached`
                : "Add layer"
            }
            icon={<Plus size={15} />}
            size="sm"
            disabled={state.layers.length >= MAX_LAYERS}
            onClick={() =>
              dispatch({
                type: "add-layer",
                layer: createLayer(state.layers),
              })
            }
          />
          <IconButton
            label="Delete layer"
            title={
              layer.locked
                ? "Unlock the layer to delete it"
                : "Delete layer (elements stay as Ungrouped)"
            }
            icon={<Trash2 size={15} />}
            size="sm"
            className="icon-btn--danger"
            disabled={layer.locked}
            onClick={() => dispatch({ type: "remove-layer", id: layer.id })}
          />
        </div>
      </div>

      {layer.locked ? (
        <p className="inspector-notice" role="status">
          <Lock size={14} aria-hidden="true" />
          <span>
            This layer is locked. Unlock it to transform, exclude or delete its
            elements.
          </span>
        </p>
      ) : !layer.visible ? (
        <p className="inspector-notice inspector-notice--info" role="status">
          <EyeOff size={14} aria-hidden="true" />
          <span>
            This layer is hidden. Show it to pick elements in the viewport or
            transform them together.
          </span>
        </p>
      ) : null}

      <section className="panel-section" aria-labelledby="layer-name-heading">
        <div className="panel-section__header">
          <span id="layer-name-heading">Name</span>
        </div>
        <input
          className="text-field"
          type="text"
          aria-label="Layer name"
          placeholder="Layer name"
          maxLength={MAX_LAYER_NAME_LENGTH}
          value={layer.name}
          onChange={(event) =>
            dispatch({
              type: "rename-layer",
              id: layer.id,
              name: event.target.value,
            })
          }
        />
        <p className="layer-inspector__hint">
          Blank names display as “Untitled layer” in the scene list.
        </p>
      </section>

      <section className="panel-section" aria-labelledby="layer-state-heading">
        <div className="panel-section__header">
          <span id="layer-state-heading">Visibility &amp; lock</span>
        </div>
        <div className="toggle-list">
          <ToggleSwitch
            label="Show layer"
            description="Hide or reveal every element in this layer"
            checked={layer.visible}
            onChange={(visible) =>
              dispatch({ type: "set-layer-visibility", id: layer.id, visible })
            }
          />
          <ToggleSwitch
            label="Lock layer"
            description="Blocks edits, bulk transforms and membership changes"
            checked={layer.locked}
            onChange={(locked) =>
              dispatch({ type: "set-layer-locked", id: layer.id, locked })
            }
          />
        </div>
      </section>

      <section
        className="panel-section"
        aria-labelledby="layer-transform-heading"
      >
        <div className="panel-section__header">
          <span id="layer-transform-heading">Transform layer</span>
          <span className="panel-count">
            {targets.length}/{members.length}
          </span>
        </div>

        <div className="layer-bulk">
          <p className="layer-bulk__legend">Move (world units)</p>
          {AXES.map((axis) => (
            <BulkRow
              key={`move-${axis}`}
              action={`Move layer along ${axis.toUpperCase()}`}
              axis={axis}
              minusLabel="−1"
              plusLabel="+1"
              minusAria={`Move layer along ${axis.toUpperCase()} by -1 unit`}
              plusAria={`Move layer along ${axis.toUpperCase()} by +1 unit`}
              disabled={!canTransform}
              onStep={(sign) => move(axis, sign)}
            />
          ))}

          <p className="layer-bulk__legend">Rotate</p>
          {AXES.map((axis) => (
            <BulkRow
              key={`rotate-${axis}`}
              action={`Rotate layer around ${axis.toUpperCase()}`}
              axis={axis}
              minusLabel="−90°"
              plusLabel="+90°"
              minusAria={`Rotate layer around ${axis.toUpperCase()} by -90 degrees`}
              plusAria={`Rotate layer around ${axis.toUpperCase()} by +90 degrees`}
              disabled={!canTransform}
              onStep={(sign) => rotate(axis, sign * 90)}
            />
          ))}

          <p className="layer-bulk__legend">Scale (about the centre)</p>
          <BulkRow
            action="Scale layer uniformly"
            axis="all"
            minusLabel="×0.9"
            plusLabel="×1.1"
            minusAria="Scale layer by 0.9"
            plusAria="Scale layer by 1.1"
            disabled={!canTransform}
            onStep={(sign) => scaleAll(sign < 0 ? 0.9 : 1.1)}
          />
        </div>

        {layer.locked || !layer.visible ? null : members.length === 0 ? (
          <p className="layer-bulk__note">
            No elements yet. Place objects while this layer is active to add
            some.
          </p>
        ) : skipped > 0 ? (
          <p className="layer-bulk__note">
            {plural(skipped, "hidden or locked element")} stay put during bulk
            transforms.
          </p>
        ) : (
          <p className="layer-bulk__note">
            Bulk actions move, rotate or scale every element around the shared
            centre as one step.
          </p>
        )}
      </section>

      <p className="panel-hint">
        Select this layer and pick Move, Rotate or Scale to drag the whole group
        with the viewport gizmo. Hidden or locked elements stay untouched, and
        deleting the layer keeps its elements as Ungrouped.
      </p>
    </div>
  );
}
