import { Box } from "lucide-react";

/** Properties for the selected scene object (activated once shapes exist). */
export function ObjectTab() {
  return (
    <div className="tab-pane">
      <div className="inspector-empty">
        <span className="inspector-empty__icon" aria-hidden="true">
          <Box size={20} />
        </span>
        <p className="inspector-empty__title">No object selected</p>
        <p className="inspector-empty__text">
          Select an object in the viewport or the scene list to edit its
          transform, colour and geometry here.
        </p>
      </div>
    </div>
  );
}
