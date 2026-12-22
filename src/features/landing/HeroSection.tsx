import { ArrowDown, ArrowRight, Check } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button, ButtonLink } from "../../components/ui/Button";
import { TerrainArtwork } from "./TerrainArtwork";

const PROOF_POINTS = [
  "No account or install",
  "GLB · OBJ · 4K JPEG",
  "Open source on GitHub",
] as const;

function scrollToWorkflow() {
  document.getElementById("workflow")?.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

export function HeroSection() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero__inner">
        <div className="hero__copy">
          <Badge tone="teal">
            <span className="pulse-dot" aria-hidden="true" />
            Procedural terrain studio
          </Badge>

          <h1 id="hero-title" className="hero__title">
            Build a world.
            <span className="hero__title-accent">Shape it in 3D.</span>
          </h1>

          <p className="hero__lead">
            <strong>Map Builder 3D</strong> is a browser-based map studio for
            games and tabletop worlds. Generate seeded terrain, refine shapes
            and planes with Blender-style side panels, then export a crisp 2D
            map or a 3D mesh — no account, no server, no upload.
          </p>

          <div className="hero__actions">
            <ButtonLink
              to="/builder"
              size="lg"
              iconRight={<ArrowRight size={18} strokeWidth={2.4} />}
            >
              Open the builder
            </ButtonLink>
            <Button
              variant="secondary"
              size="lg"
              onClick={scrollToWorkflow}
              iconRight={<ArrowDown size={17} strokeWidth={2.2} />}
            >
              See how it works
            </Button>
          </div>

          <ul className="hero__proof" aria-label="Project highlights">
            {PROOF_POINTS.map((point) => (
              <li key={point}>
                <Check size={15} strokeWidth={2.6} aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="hero__art">
          <TerrainArtwork />
        </div>
      </div>
    </section>
  );
}
