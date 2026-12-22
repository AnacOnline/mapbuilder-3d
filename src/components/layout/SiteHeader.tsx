import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../ui/Button";
import { Logo } from "../ui/Logo";

const NAV_ITEMS = [
  { label: "Features", targetId: "features" },
  { label: "Workflow", targetId: "workflow" },
] as const;

function scrollToSection(sectionId: string) {
  document.getElementById(sectionId)?.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Logo />

        <nav className="site-header__nav" aria-label="Landing sections">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.targetId}
              type="button"
              className="site-header__link"
              onClick={() => scrollToSection(item.targetId)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="site-header__actions">
          <ButtonLink
            to="/builder"
            size="sm"
            iconRight={<ArrowRight size={15} strokeWidth={2.4} />}
          >
            Open builder
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
