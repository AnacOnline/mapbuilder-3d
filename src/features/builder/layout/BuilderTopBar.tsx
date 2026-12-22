import { ArrowLeft, PanelLeft, PanelRight } from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { ButtonLink } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import { Logo } from "../../../components/ui/Logo";
import { useBuilder } from "../../../state/builder";

/** Top bar of the editor: identity, project name and panel toggles. */
export function BuilderTopBar() {
  const { state, dispatch } = useBuilder();

  return (
    <header className="builder-topbar">
      <div className="builder-topbar__group">
        <Logo markOnly to="/" className="builder-topbar__logo" />
        <span className="builder-topbar__divider" aria-hidden="true" />
        <div className="builder-topbar__project">
          <span className="builder-topbar__name">{state.projectName}</span>
          <Badge className="builder-topbar__badge">Local draft</Badge>
        </div>
      </div>

      <div className="builder-topbar__group">
        <IconButton
          label={state.panels.left ? "Hide scene panel" : "Show scene panel"}
          icon={<PanelLeft size={17} />}
          pressed={state.panels.left}
          active={state.panels.left}
          size="sm"
          onClick={() => dispatch({ type: "toggle-panel", panel: "left" })}
        />
        <IconButton
          label={
            state.panels.right
              ? "Hide properties panel"
              : "Show properties panel"
          }
          icon={<PanelRight size={17} />}
          pressed={state.panels.right}
          active={state.panels.right}
          size="sm"
          onClick={() => dispatch({ type: "toggle-panel", panel: "right" })}
        />
        <span className="builder-topbar__divider" aria-hidden="true" />
        <ButtonLink
          to="/"
          variant="ghost"
          size="sm"
          iconLeft={<ArrowLeft size={15} />}
        >
          Overview
        </ButtonLink>
      </div>
    </header>
  );
}
