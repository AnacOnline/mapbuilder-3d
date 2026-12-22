import { Link } from "react-router-dom";

interface LogoProps {
  /** Hide the tagline for tighter spaces such as toolbars. */
  showTagline?: boolean;
  /** Render only the square mark. */
  markOnly?: boolean;
  /** Route opened when the logo is clicked. */
  to?: string;
  className?: string;
}

/**
 * Brand lockup built from the SVG mark in /public plus live HTML text.
 * `BASE_URL` keeps the asset path correct on GitHub Pages project sites.
 */
export function Logo({
  showTagline = true,
  markOnly = false,
  to = "/",
  className,
}: LogoProps) {
  const classes = ["logo", markOnly ? "logo--compact" : null, className]
    .filter(Boolean)
    .join(" ");

  return (
    <Link to={to} className={classes} aria-label="Map Builder 3D — home">
      <img
        className="logo__mark"
        src={`${import.meta.env.BASE_URL}logo.svg`}
        alt=""
        width="40"
        height="40"
      />
      {!markOnly ? (
        <span className="logo__text" aria-hidden="true">
          <span className="logo__name">
            Map Builder <span className="logo__accent">3D</span>
          </span>
          {showTagline ? (
            <span className="logo__tag">Procedural terrain studio</span>
          ) : null}
        </span>
      ) : null}
    </Link>
  );
}
