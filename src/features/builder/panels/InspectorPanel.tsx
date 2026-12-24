import {
  Box,
  ChevronRight,
  Keyboard,
  Layers,
  LayoutGrid,
  Mountain,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import { IconButton } from "../../../components/ui/IconButton";
import { useBuilder, type InspectorTab } from "../../../state/builder";
import { CastTab } from "./CastTab";
import { GuideTab } from "./GuideTab";
import { ObjectTab } from "./ObjectTab";
import { TerrainTab } from "./TerrainTab";
import { ToolOptions } from "./ToolOptions";
import { ViewSettingsTab } from "./ViewSettingsTab";
import { WorldTab } from "./WorldTab";

interface InspectorTabDefinition {
  id: InspectorTab;
  label: string;
  icon: LucideIcon;
}

const INSPECTOR_TABS: InspectorTabDefinition[] = [
  { id: "view", label: "View", icon: SlidersHorizontal },
  { id: "terrain", label: "Terrain", icon: Mountain },
  { id: "world", label: "World", icon: LayoutGrid },
  { id: "cast", label: "Cast", icon: Users },
  { id: "object", label: "Object", icon: Box },
  { id: "guide", label: "Guide", icon: Keyboard },
];

function ActiveTab({ tab }: { tab: InspectorTab }) {
  if (tab === "terrain") return <TerrainTab />;
  if (tab === "world") return <WorldTab />;
  if (tab === "cast") return <CastTab />;
  if (tab === "object") return <ObjectTab />;
  if (tab === "guide") return <GuideTab />;
  return <ViewSettingsTab />;
}

/** Right utility panel: contextual tool options + tabbed properties. */
export function InspectorPanel() {
  const { state, dispatch } = useBuilder();

  return (
    <aside className="side-panel inspector-panel" aria-label="Properties panel">
      <div className="panel-header">
        <span className="panel-header__title">Properties</span>
        <IconButton
          label="Hide properties panel"
          icon={<ChevronRight size={16} />}
          size="sm"
          onClick={() => dispatch({ type: "toggle-panel", panel: "right" })}
        />
      </div>

      <ToolOptions />

      <div className="panel-tabs" role="tablist" aria-label="Properties tabs">
        {INSPECTOR_TABS.map((tab) => {
          // The Object tab doubles as the Layer inspector while a layer is
          // selected as a group, so reflect that in its label and icon.
          const showsLayer = tab.id === "object" && state.selectedLayerId !== null;
          const label = showsLayer ? "Layer" : tab.label;
          const Icon = showsLayer ? Layers : tab.icon;
          const selected = state.inspectorTab === tab.id;

          return (
            <button
              key={tab.id}
              id={`inspector-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`inspector-panel-${tab.id}`}
              className={`panel-tab${selected ? " is-active" : ""}`}
              onClick={() =>
                dispatch({ type: "set-inspector-tab", tab: tab.id })
              }
            >
              <Icon size={14} strokeWidth={2.1} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <div
        id={`inspector-panel-${state.inspectorTab}`}
        className="panel-body"
        role="tabpanel"
        aria-labelledby={`inspector-tab-${state.inspectorTab}`}
      >
        <ActiveTab tab={state.inspectorTab} />
      </div>
    </aside>
  );
}
