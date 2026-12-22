import { BUILDER_TOOLS } from "../tools";

const NAVIGATION_HINTS = [
  { action: "Orbit", input: "Left-drag" },
  { action: "Pan", input: "Right-drag" },
  { action: "Zoom", input: "Scroll wheel" },
] as const;

/** Built-in quick reference so the workspace explains itself. */
export function GuideTab() {
  return (
    <div className="tab-pane">
      <section className="panel-section" aria-labelledby="navigation-heading">
        <div className="panel-section__header">
          <span id="navigation-heading">Viewport navigation</span>
        </div>
        <dl className="guide-rows">
          {NAVIGATION_HINTS.map((hint) => (
            <div key={hint.action} className="guide-rows__row">
              <dt>{hint.action}</dt>
              <dd>
                <kbd className="kbd">{hint.input}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel-section" aria-labelledby="tools-heading">
        <div className="panel-section__header">
          <span id="tools-heading">Tools</span>
        </div>
        <ul className="guide-tools">
          {BUILDER_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <li key={tool.id} className="guide-tools__item">
                <span className="guide-tools__icon" aria-hidden="true">
                  <Icon size={15} strokeWidth={2} />
                </span>
                <div>
                  <p className="guide-tools__name">{tool.label}</p>
                  <p className="guide-tools__text">{tool.description}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="panel-hint">
        The panels behave like a light 3D suite: pick a tool on the left, tweak
        the selection here, and keep the viewport in the middle.
      </p>
    </div>
  );
}
