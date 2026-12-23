import { WORLD_PROTOTYPES, type WorldPrototypeId } from "../../../world";
import { WorldCanvasPreview } from "./WorldCanvasPreview";

interface WorldPrototypePickerProps {
  onSelect: (id: WorldPrototypeId) => void;
}

/** Ready-made starter layouts for the tile grid, from blank to a neighborhood. */
export function WorldPrototypePicker({
  onSelect,
}: WorldPrototypePickerProps) {
  return (
    <div className="world-prototypes" role="group" aria-label="Starter layouts">
      {WORLD_PROTOTYPES.map((prototype) => (
        <button
          key={prototype.id}
          type="button"
          className="world-prototype"
          onClick={() => onSelect(prototype.id)}
        >
          <span className="world-prototype__frame" aria-hidden="true">
            <WorldCanvasPreview
              data={prototype}
              className="world-prototype__thumb"
            />
          </span>
          <span className="world-prototype__copy">
            <span className="world-prototype__title">{prototype.label}</span>
            <span className="world-prototype__meta">{prototype.meta}</span>
            <span className="world-prototype__desc">
              {prototype.description}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
