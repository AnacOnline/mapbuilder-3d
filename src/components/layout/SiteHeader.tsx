import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Compass,
  Layers,
  Menu,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { ButtonLink } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { GitHubIcon } from "../ui/GitHubIcon";
import { IconButton } from "../ui/IconButton";
import { Logo } from "../ui/Logo";
import { scrollToSection } from "../../utils/scrollToSection";

const REPOSITORY_URL = "https://github.com/AnacOnline/mapbuilder-3d";

interface NavItem {
  label: string;
  targetId: string;
  description: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Features",
    targetId: "features",
    description: "Terrain, shapes, planes and lighting",
    icon: Layers,
  },
  {
    label: "Workflow",
    targetId: "workflow",
    description: "From quick blockout to game-ready files",
    icon: Workflow,
  },
];

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  // Chosen section is scrolled to once the drawer has closed and released
  // the page scroll lock.
  const [pendingSection, setPendingSection] = useState<string | null>(null);

  useEffect(() => {
    if (menuOpen || !pendingSection) return;
    scrollToSection(pendingSection);
  }, [menuOpen, pendingSection]);

  const openMenu = () => {
    setPendingSection(null);
    setMenuOpen(true);
  };

  const closeMenu = () => setMenuOpen(false);

  const goToSection = (sectionId: string) => {
    setPendingSection(sectionId);
    setMenuOpen(false);
  };

  return (
    <>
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
            <IconButton
              className="site-header__menu"
              label="Open navigation menu"
              icon={<Menu size={18} />}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              onClick={openMenu}
            />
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

      <Dialog
        open={menuOpen}
        onClose={closeMenu}
        variant="drawer-right"
        size="sm"
        title="Explore"
        description="Map Builder 3D"
        icon={<Compass size={17} />}
        footer={
          <ButtonLink
            to="/builder"
            size="sm"
            className="drawer-cta"
            iconRight={<ArrowRight size={15} strokeWidth={2.4} />}
            onClick={closeMenu}
          >
            Open builder
          </ButtonLink>
        }
      >
        <nav className="drawer-nav" aria-label="Site sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.targetId}
                type="button"
                className="drawer-nav__item"
                onClick={() => goToSection(item.targetId)}
              >
                <span className="drawer-nav__icon" aria-hidden="true">
                  <Icon size={16} strokeWidth={2} />
                </span>
                <span className="drawer-nav__copy">
                  <span className="drawer-nav__title">{item.label}</span>
                  <span className="drawer-nav__desc">{item.description}</span>
                </span>
                <ChevronRight
                  size={15}
                  className="drawer-nav__chevron"
                  aria-hidden="true"
                />
              </button>
            );
          })}

          <span className="drawer-nav__divider" aria-hidden="true" />

          <a
            className="drawer-nav__item"
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
          >
            <span className="drawer-nav__icon" aria-hidden="true">
              <GitHubIcon size={16} />
            </span>
            <span className="drawer-nav__copy">
              <span className="drawer-nav__title">Source code</span>
              <span className="drawer-nav__desc">Follow the build on GitHub</span>
            </span>
            <ArrowUpRight
              size={15}
              className="drawer-nav__chevron"
              aria-hidden="true"
            />
          </a>
        </nav>
      </Dialog>
    </>
  );
}
