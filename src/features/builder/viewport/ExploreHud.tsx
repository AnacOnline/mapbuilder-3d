import { Flag, LogOut, Repeat2, RotateCcw } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { useBuilder } from "../../../state/builder";
import {
  CHARACTER_STYLE_SHORT_LABELS,
  findCharacterById,
  getCharacterDisplayName,
} from "../../../world";

/**
 * Floating Explore-mode HUD shared by the 3D viewport and the 2D map.
 *
 * It shows who is being controlled, where they stand, how many steps they have
 * taken, whether the exit was reached, and the keyboard / button controls.
 * Renders nothing while editing so both stages can mount it unconditionally.
 */
export function ExploreHud() {
  const { state, dispatch } = useBuilder();
  const { explore, characters } = state.world;

  if (!explore) return null;
  const explorer = findCharacterById(characters, explore.characterId);
  if (!explorer) return null;

  const name = getCharacterDisplayName(explorer);
  const canSwitch = characters.length > 1;

  return (
    <div className="explore-hud" role="region" aria-label="Explore mode">
      <div className="explore-hud__card">
        {explore.reachedExit ? (
          <p className="explore-hud__banner" role="status">
            <Flag size={13} aria-hidden="true" />
            Exit reached in {explore.steps}{" "}
            {explore.steps === 1 ? "step" : "steps"}!
          </p>
        ) : null}

        <div className="explore-hud__status">
          <span
            className={`explore-hud__token color-dot--${explorer.color}`}
            aria-hidden="true"
          />
          <div className="explore-hud__who">
            <span className="explore-hud__name">
              {name}
              <span
                className={`explore-hud__badge explore-hud__badge--${explorer.style}`}
              >
                {CHARACTER_STYLE_SHORT_LABELS[explorer.style]}
              </span>
            </span>
            <span className="explore-hud__meta">
              Col {explore.col + 1} · Row {explore.row + 1} · {explore.steps}{" "}
              {explore.steps === 1 ? "step" : "steps"}
            </span>
          </div>
        </div>

        <div className="explore-hud__keys" aria-hidden="true">
          <span>
            <kbd className="kbd kbd--tiny">WASD</kbd>
            <kbd className="kbd kbd--tiny">Arrows</kbd> move
          </span>
          <span>
            <kbd className="kbd kbd--tiny">R</kbd> reset
          </span>
          {canSwitch ? (
            <span>
              <kbd className="kbd kbd--tiny">Tab</kbd> switch
            </span>
          ) : null}
          <span>
            <kbd className="kbd kbd--tiny">Esc</kbd> exit
          </span>
        </div>

        <div className="explore-hud__actions">
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<RotateCcw size={13} />}
            title="Back to the entry gate (R)"
            onClick={() => dispatch({ type: "explore-reset" })}
          >
            Reset
          </Button>
          {canSwitch ? (
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<Repeat2 size={13} />}
              title="Hand over to the next explorer (Tab)"
              onClick={() =>
                dispatch({ type: "explore-switch", direction: 1 })
              }
            >
              Switch
            </Button>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            iconLeft={<LogOut size={13} />}
            title="Stop exploring and return to editing (Esc)"
            onClick={() => dispatch({ type: "set-exploring", enabled: false })}
          >
            Exit
          </Button>
        </div>
      </div>
    </div>
  );
}
