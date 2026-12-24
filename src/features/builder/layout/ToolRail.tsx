import { Keyboard } from "lucide-react";
import { useBuilder } from "../../../state/builder";
import {
  BUILDER_TOOLS,
  type BuilderToolDefinition,
} from "../tools";

interface ToolButtonProps {
  tool: BuilderToolDefinition;
  active: boolean;
  onSelect: () => void;
}

function ToolButton({ tool, active, onSelect }: ToolButtonProps) {
  const Icon = tool.icon;

  return (
    <button
      type="button"
      className={`tool-button${active ? " is-active" : ""}`}
      aria-label={`${tool.label} — ${tool.description}`}
      aria-pressed={active}
      data-tooltip={`${tool.label} · ${tool.shortcut}`}
      onClick={onSelect}
    >
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

/** Compact vertical tool strip on the far left, inspired by 3D suites. */
export function ToolRail() {
  const { state, dispatch } = useBuilder();

  const transformTools = BUILDER_TOOLS.filter(
    (tool) => tool.group === "transform",
  );
  const createTools = BUILDER_TOOLS.filter((tool) => tool.group === "create");
  const guideOpen = state.panels.right && state.inspectorTab === "guide";

  const openGuide = () => {
    dispatch({ type: "set-inspector-tab", tab: "guide" });
    dispatch({ type: "set-panel", panel: "right", open: true });
  };

  return (
    <nav className="tool-rail" aria-label="Builder tools">
      <div className="tool-rail__group">
        {transformTools.map((tool) => (
          <ToolButton
            key={tool.id}
            tool={tool}
            active={state.activeTool === tool.id}
            onSelect={() => dispatch({ type: "set-tool", tool: tool.id })}
          />
        ))}
      </div>

      <span className="tool-rail__divider" aria-hidden="true" />

      <div className="tool-rail__group">
        {createTools.map((tool) => (
          <ToolButton
            key={tool.id}
            tool={tool}
            active={state.activeTool === tool.id}
            onSelect={() => dispatch({ type: "set-tool", tool: tool.id })}
          />
        ))}
      </div>

      <div className="tool-rail__spacer" />

      <button
        type="button"
        className={`tool-button${guideOpen ? " is-active" : ""}`}
        aria-label="Open guide and shortcuts"
        aria-pressed={guideOpen}
        data-tooltip="Guide & shortcuts"
        onClick={openGuide}
      >
        <Keyboard size={18} strokeWidth={2} aria-hidden="true" />
      </button>
    </nav>
  );
}
