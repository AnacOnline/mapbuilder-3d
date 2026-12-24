import { useState } from "react";
import { Footprints, Plus, Square, Trash2, Users } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  IconButton,
  NumberField,
  SegmentedControl,
  type SegmentedOption,
} from "../../../components/ui";
import {
  useBuilder,
  type CharacterPatch,
  type CharacterStyle,
  type WorldFacing,
} from "../../../state/builder";
import {
  OBJECT_COLORS,
  OBJECT_COLOR_LABELS,
} from "../../../utils/sceneCatalog";
import {
  CHARACTER_STYLE_LABELS,
  CHARACTER_STYLE_SHORT_LABELS,
  MAX_CHARACTER_NAME_LENGTH,
  describeCharacter,
  findCharacterById,
  getCharacterDisplayName,
} from "../../../world";

const STYLE_OPTIONS: readonly SegmentedOption<CharacterStyle>[] = [
  { value: "3d", label: CHARACTER_STYLE_LABELS["3d"] },
  { value: "2d", label: CHARACTER_STYLE_LABELS["2d"] },
];

const FACING_OPTIONS: readonly SegmentedOption<WorldFacing>[] = [
  { value: "n", label: "N" },
  { value: "e", label: "E" },
  { value: "s", label: "S" },
  { value: "w", label: "W" },
];

/**
 * Cast tab: the list of explorers on the map plus the editor for the selected
 * one (name, 3D figurine or 2D token look, colour, facing, start cell) and the
 * button that starts Explore mode. Every control dispatches plain builder
 * actions, so the 3D viewport and the 2D map update from the same state.
 */
export function CastTab() {
  const { state, dispatch } = useBuilder();
  const { world } = state;
  const active =
    findCharacterById(world.characters, world.activeCharacterId) ??
    world.characters[0] ??
    null;
  const exploring = world.explore !== null;
  const exploringId = world.explore?.characterId ?? null;

  const [removeId, setRemoveId] = useState<string | null>(null);
  const pendingRemove = findCharacterById(world.characters, removeId);

  const update = (id: string, changes: CharacterPatch) => {
    dispatch({ type: "update-character", id, changes });
  };

  const startExploring = (id: string) => {
    dispatch({ type: "select-character", id });
    dispatch({ type: "set-exploring", enabled: true });
  };

  return (
    <div className="tab-pane">
      <section className="panel-section" aria-labelledby="cast-list-heading">
        <div className="panel-section__header">
          <span id="cast-list-heading">Explorers</span>
          <span className="panel-count">{world.characters.length}</span>
        </div>

        {world.characters.length === 0 ? (
          <div className="inspector-empty">
            <span className="inspector-empty__icon" aria-hidden="true">
              <Users size={20} />
            </span>
            <p className="inspector-empty__title">No characters yet</p>
            <p className="inspector-empty__text">
              Add an explorer to walk the map in Explore mode. Starter layouts
              bring their own cast.
            </p>
          </div>
        ) : (
          <ul className="cast-list" aria-label="Characters">
            {world.characters.map((character) => {
              const isActive = character.id === active?.id;
              const isExploringThis = character.id === exploringId;
              const name = getCharacterDisplayName(character);

              return (
                <li
                  key={character.id}
                  className={`cast-row${isActive ? " is-active" : ""}`}
                >
                  <button
                    type="button"
                    className="cast-row__main"
                    aria-pressed={isActive}
                    title={name}
                    onClick={() =>
                      dispatch({ type: "select-character", id: character.id })
                    }
                  >
                    <span
                      className={`cast-row__dot color-dot--${character.color}`}
                      aria-hidden="true"
                    />
                    <span className="cast-row__copy">
                      <span className="cast-row__name">{name}</span>
                      <span className="cast-row__meta">
                        {describeCharacter(character)}
                      </span>
                    </span>
                    {isExploringThis ? (
                      <span className="cast-row__live">Live</span>
                    ) : (
                      <span
                        className={`cast-row__style cast-row__style--${character.style}`}
                      >
                        {CHARACTER_STYLE_SHORT_LABELS[character.style]}
                      </span>
                    )}
                  </button>
                  <IconButton
                    label={`Remove ${name}`}
                    title="Remove character"
                    icon={<Trash2 size={14} />}
                    size="sm"
                    className="icon-btn--danger"
                    onClick={() => setRemoveId(character.id)}
                  />
                </li>
              );
            })}
          </ul>
        )}

        <Button
          variant="secondary"
          size="sm"
          className="cast-add"
          iconLeft={<Plus size={14} />}
          onClick={() => dispatch({ type: "add-character" })}
        >
          Add character
        </Button>
      </section>

      {active ? (
        <>
          <section className="panel-section" aria-labelledby="cast-edit-heading">
            <div className="panel-section__header">
              <span id="cast-edit-heading">Selected explorer</span>
              <span className="panel-count">
                {CHARACTER_STYLE_SHORT_LABELS[active.style]}
              </span>
            </div>

            <label className="cast-field">
              <span className="cast-field__label">Name</span>
              <input
                className="text-field"
                type="text"
                value={active.name}
                maxLength={MAX_CHARACTER_NAME_LENGTH}
                placeholder="Explorer name"
                onChange={(event) =>
                  update(active.id, { name: event.target.value })
                }
              />
            </label>

            <div className="cast-field">
              <span className="cast-field__label">Look</span>
              <SegmentedControl<CharacterStyle>
                label="Character style"
                options={STYLE_OPTIONS}
                value={active.style}
                onChange={(style) => update(active.id, { style })}
              />
            </div>

            <div className="cast-field">
              <span className="cast-field__label">Colour</span>
              <div
                className="swatch-row"
                role="group"
                aria-label="Character colour"
              >
                {OBJECT_COLORS.map((color) => {
                  const isActive = active.color === color;
                  const label = OBJECT_COLOR_LABELS[color];

                  return (
                    <button
                      key={color}
                      type="button"
                      className={`swatch swatch--${color}${
                        isActive ? " is-active" : ""
                      }`}
                      aria-label={label}
                      aria-pressed={isActive}
                      title={label}
                      onClick={() => update(active.id, { color })}
                    />
                  );
                })}
              </div>
            </div>

            <div className="cast-field">
              <span className="cast-field__label">Facing</span>
              <SegmentedControl<WorldFacing>
                label="Facing direction (N north, E east, S south, W west)"
                options={FACING_OPTIONS}
                value={active.facing}
                className="cast-facing"
                onChange={(facing) => update(active.id, { facing })}
              />
            </div>

            <div className="cast-field">
              <span className="cast-field__label">Start cell</span>
              <div
                className="field-grid field-grid--two"
                role="group"
                aria-label="Start cell, counted from the north-west corner"
              >
                <NumberField
                  label="Col"
                  ariaLabel="Start column"
                  value={active.col + 1}
                  step={1}
                  min={1}
                  max={world.gridSize}
                  precision={0}
                  onChange={(value) =>
                    update(active.id, { col: Math.round(value) - 1 })
                  }
                />
                <NumberField
                  label="Row"
                  ariaLabel="Start row"
                  value={active.row + 1}
                  step={1}
                  min={1}
                  max={world.gridSize}
                  precision={0}
                  onChange={(value) =>
                    update(active.id, { row: Math.round(value) - 1 })
                  }
                />
              </div>
            </div>
          </section>

          <section className="panel-section" aria-labelledby="cast-play-heading">
            <div className="panel-section__header">
              <span id="cast-play-heading">Explore mode</span>
            </div>

            {exploring && active.id === exploringId ? (
              <>
                <p className="world-active-note" role="status">
                  <Footprints size={13} aria-hidden="true" />
                  {getCharacterDisplayName(active)} is exploring — move with
                  WASD or the arrow keys.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="cast-explore"
                  iconLeft={<Square size={13} />}
                  onClick={() =>
                    dispatch({ type: "set-exploring", enabled: false })
                  }
                >
                  Stop exploring
                </Button>
              </>
            ) : exploring ? (
              <Button
                variant="primary"
                size="sm"
                className="cast-explore"
                iconLeft={<Footprints size={14} />}
                onClick={() => dispatch({ type: "select-character", id: active.id })}
              >
                Take over as {getCharacterDisplayName(active)}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                className="cast-explore"
                iconLeft={<Footprints size={14} />}
                onClick={() => startExploring(active.id)}
              >
                Explore the map
              </Button>
            )}

            <p className="world-note">
              Explore starts at the first entry gate, or at the start cell when
              the map has none. Walls, houses and empty cells block movement;
              reaching an exit tile finishes the run. 3D characters appear as
              figurines, 2D characters as camera-facing tokens.
            </p>
          </section>
        </>
      ) : (
        <p className="panel-hint">
          Pick a starter layout in the World tab or add a character above, then
          press Explore to walk the tile map in 3D or 2D.
        </p>
      )}

      <ConfirmDialog
        open={pendingRemove !== null}
        title={
          pendingRemove
            ? `Remove ${getCharacterDisplayName(pendingRemove)}?`
            : "Remove character?"
        }
        description={
          pendingRemove
            ? `${getCharacterDisplayName(pendingRemove)} will be removed from the map and the project file. Other tiles and scene objects stay untouched. You can undo this from the top bar.`
            : ""
        }
        confirmLabel="Remove character"
        cancelLabel="Keep character"
        tone="danger"
        icon={<Trash2 size={17} />}
        onConfirm={() => {
          if (removeId) {
            dispatch({ type: "remove-character", id: removeId });
          }
          setRemoveId(null);
        }}
        onClose={() => setRemoveId(null)}
      />
    </div>
  );
}
