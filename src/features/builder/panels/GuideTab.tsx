import { BUILDER_TOOLS } from "../tools";
import { EXTRA_KEYBOARD_SHORTCUTS } from "../shortcuts";

const NAVIGATION_HINTS = [
  { action: "Orbit", input: "Left-drag" },
  { action: "Pan", input: "Right-drag" },
  { action: "Zoom", input: "Scroll wheel" },
] as const;

const GIZMO_HINTS = [
  { action: "Move snap", input: "0.5 u" },
  { action: "Rotate snap", input: "15°" },
  { action: "Scale snap", input: "0.1" },
] as const;

const EXPLORE_HINTS = [
  { action: "Move explorer", input: "WASD / Arrows" },
  { action: "Reset to entry", input: "R" },
  { action: "Switch explorer", input: "Tab" },
  { action: "Stop exploring", input: "Esc" },
] as const;

/** Built-in quick reference so the workspace explains itself. */
export function GuideTab() {
  return (
    <div className="tab-pane">
      <section className="panel-section" aria-labelledby="shortcuts-heading">
        <div className="panel-section__header">
          <span id="shortcuts-heading">Keyboard shortcuts</span>
        </div>
        <dl className="guide-rows">
          {BUILDER_TOOLS.map((tool) => (
            <div key={tool.id} className="guide-rows__row">
              <dt>{tool.label}</dt>
              <dd>
                <kbd className="kbd">{tool.shortcut}</kbd>
              </dd>
            </div>
          ))}
          {EXTRA_KEYBOARD_SHORTCUTS.map((shortcut) => (
            <div key={shortcut.keys} className="guide-rows__row">
              <dt>{shortcut.label}</dt>
              <dd>
                <kbd className="kbd">{shortcut.keys}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>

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

      <section className="panel-section" aria-labelledby="explore-heading">
        <div className="panel-section__header">
          <span id="explore-heading">Explore mode</span>
        </div>
        <dl className="guide-rows">
          {EXPLORE_HINTS.map((hint) => (
            <div key={hint.action} className="guide-rows__row">
              <dt>{hint.action}</dt>
              <dd>
                <kbd className="kbd">{hint.input}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel-section" aria-labelledby="gizmo-heading">
        <div className="panel-section__header">
          <span id="gizmo-heading">Gizmo snapping</span>
        </div>
        <dl className="guide-rows">
          {GIZMO_HINTS.map((hint) => (
            <div key={hint.action} className="guide-rows__row">
              <dt>{hint.action}</dt>
              <dd>
                <kbd className="kbd">{hint.input}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel-section" aria-labelledby="history-guide-heading">
        <div className="panel-section__header">
          <span id="history-guide-heading">History &amp; autosave</span>
        </div>
        <p className="panel-hint panel-hint--flush">
          Every edit joins the undo timeline. The draft, recent steps and
          workspace layout are autosaved in this browser; exported project
          files embed the latest steps so reopening them keeps undo history too.
        </p>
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
        Pick a tool on the left, tweak the selection here, and keep the viewport
        in the middle. Your draft and recent steps are autosaved in this
        browser so a reload picks up where you left off.
      </p>
    </div>
  );
}
