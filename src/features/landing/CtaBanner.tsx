import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../components/ui/Button";
import { GitHubIcon } from "../../components/ui/GitHubIcon";

const REPOSITORY_URL = "https://github.com/AnacOnline/mapbuilder-3d";

export function CtaBanner() {
  return (
    <section className="cta" aria-labelledby="cta-title">
      <div className="container">
        <div className="cta__panel">
          <div className="cta__copy">
            <p className="eyebrow eyebrow--amber">Open the studio</p>
            <h2 id="cta-title" className="cta__title">
              Your next map is one click away.
            </h2>
            <p className="cta__text">
              Jump straight into the builder and explore the workspace. It runs
              entirely in your browser — no setup, no account.
            </p>
          </div>

          <div className="cta__actions">
            <ButtonLink
              to="/builder"
              size="lg"
              iconRight={<ArrowRight size={18} strokeWidth={2.4} />}
            >
              Open the builder
            </ButtonLink>
            <a
              className="btn btn--secondary btn--lg"
              href={REPOSITORY_URL}
              target="_blank"
              rel="noreferrer"
            >
              <span className="btn__icon" aria-hidden="true">
                <GitHubIcon size={18} />
              </span>
              View source
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
