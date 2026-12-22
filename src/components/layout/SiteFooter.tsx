import { Logo } from "../ui/Logo";
import { GitHubIcon } from "../ui/GitHubIcon";

const REPOSITORY_URL = "https://github.com/AnacOnline/mapbuilder-3d";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Logo markOnly />
          <span>© {year} Map Builder 3D. Runs entirely in your browser.</span>
        </div>

        <div className="site-footer__links">
          <span>React · Three.js · TypeScript</span>
          <a
            className="site-footer__link"
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
          >
            <GitHubIcon size={14} className="site-footer__icon" />
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
