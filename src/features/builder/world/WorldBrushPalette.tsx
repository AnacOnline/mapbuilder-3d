import type { CSSProperties } from "react";
import { Eraser } from "lucide-react";
import { WORLD_BRUSH_OPTIONS, type WorldBrush } from "../../../world";

interface WorldBrushPaletteProps {
  brush: WorldBrush;
  onSelect: (brush: WorldBrush) => void;
  /** Swatch-only strip for tight overlays such as the 2D map view. */
  compact?: boolean;
}

type SwatchStyle = CSSProperties & {
  "--brush-color": string;
  "--brush-edge": string;
  "--brush-accent": string;
};

/**
 * Shared brush picker used by the World tab and the 2D map overlay. One source
 * of truth for how tile brushes look and which one is active.
 */
export function WorldBrushPalette({
  brush,
  onSelect,
  compact = false,
}: WorldBrushPaletteProps) {
  return (
    <div
      className={`world-brushes${compact ? " world-brushes--compact" : ""}`}
      role="group"
      aria-label="Tile brush"
    >
      {WORLD_BRUSH_OPTIONS.map((option) => {
        const isActive = option.id === brush;
        const style: SwatchStyle = {
          "--brush-color": option.color,
          "--brush-edge": option.edgeColor,
          "--brush-accent": option.accentColor,
        };

        return (
          <button
            key={option.id}
            type="button"
            className={`world-brush world-brush--${option.id}${
              isActive ? " is-active" : ""
            }`}
            aria-pressed={isActive}
            aria-label={
              compact
                ? `${option.label} brush — ${option.description}`
                : undefined
            }
            title={
              compact
                ? `${option.label} — ${option.description}`
                : option.description
            }
            onClick={() => onSelect(option.id)}
          >
            <span
              className="world-brush__swatch"
              style={style}
              aria-hidden="true"
            >
              {option.id === "erase" ? <Eraser size={12} /> : null}
            </span>
            {compact ? null : (
              <span className="world-brush__label">{option.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
