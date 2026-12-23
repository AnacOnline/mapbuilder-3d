import { Footprints } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { useBuilder } from "../../../state/builder";
import {
  findCharacterById,
  getCharacterDisplayName,
} from "../../../world";

/**
 * "Explore" button floating in the bottom-right corner of both stages. It is
 * disabled until the map has at least one character and hides itself while an
 * Explore run is already in progress (the HUD takes over).
 */
export function ExploreLaunch() {
  const { state, dispatch } = useBuilder();
  const { world } = state;

  if (world.explore) return null;

  const active =
    findCharacterById(world.characters, world.activeCharacterId) ??
    world.characters[0] ??
    null;
  const hasCharacters = active !== null;
  const title = active
    ? `Explore the map as ${getCharacterDisplayName(active)}`
    : "Add a character in the Cast tab first";

  return (
    <div className="explore-launch">
      <Button
        variant="primary"
        size="sm"
        iconLeft={<Footprints size={14} />}
        disabled={!hasCharacters}
        title={title}
        onClick={() => dispatch({ type: "set-exploring", enabled: true })}
      >
        Explore
      </Button>
    </div>
  );
}
