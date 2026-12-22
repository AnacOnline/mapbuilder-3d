import { ArrowLeft, PanelsTopLeft } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/Button";
import { Logo } from "../components/ui/Logo";

/**
 * Temporary builder route. It is replaced by the full editor workspace in the
 * next development iteration.
 */
export default function BuilderPage() {
  return (
    <div className="builder-gate">
      <header className="builder-gate__bar">
        <Logo />
        <ButtonLink
          to="/"
          variant="secondary"
          size="sm"
          iconLeft={<ArrowLeft size={15} />}
        >
          Back to overview
        </ButtonLink>
      </header>

      <main className="builder-gate__body">
        <Badge tone="teal" icon={<PanelsTopLeft size={13} />}>
          Workspace
        </Badge>
        <h1>The 3D builder shell lands here next.</h1>
        <p>
          Side panels, shape controls and the Three.js viewport are on the way.
          Head back to the overview while the studio is being assembled.
        </p>
      </main>
    </div>
  );
}
