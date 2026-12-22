import {
  Box,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";

interface Feature {
  icon: LucideIcon;
  title: string;
  text: string;
}

const FEATURES: Feature[] = [
  {
    icon: Layers,
    title: "One world, two views",
    text: "The same seeded terrain drives a crisp 2D map and an orbitable Three.js scene, so every export matches what you see.",
  },
  {
    icon: Box,
    title: "Game-ready exports",
    text: "Download 4K JPEG maps, self-contained GLB terrain or an OBJ package ready for Blender, Godot and Unity.",
  },
  {
    icon: SlidersHorizontal,
    title: "Studio-grade controls",
    text: "Blender-style side panels keep shapes, planes, transforms and terrain settings within easy reach.",
  },
  {
    icon: ShieldCheck,
    title: "Local-first by design",
    text: "No backend, no sign-up, no uploads. Generation and exports happen entirely in your browser.",
  },
];

export function FeatureSection() {
  return (
    <section id="features" className="features" aria-labelledby="features-title">
      <div className="container">
        <div className="features__header">
          <div>
            <p className="eyebrow">Why Map Builder 3D</p>
            <h2 id="features-title" className="section-title features__title">
              A complete map workflow, without leaving the browser.
            </h2>
          </div>
          <p className="section-lead features__lead">
            Start with a seed, shape the result with panels that feel familiar,
            and walk away with files your tools already understand.
          </p>
        </div>

        <div className="feature-grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="feature-card">
              <span className="feature-card__icon" aria-hidden="true">
                <Icon size={20} strokeWidth={2} />
              </span>
              <h3 className="feature-card__title">{title}</h3>
              <p className="feature-card__text">{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
