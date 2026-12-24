import { useEffect, useRef } from "react";
import { drawWorldPreview } from "../../../canvas/world/drawWorldPreview";
import type { WorldMapData } from "../../../world";

interface WorldCanvasPreviewProps {
  data: WorldMapData;
  className?: string;
}

/**
 * Stretches the one-pixel-per-cell preview to fill its CSS box. Used for
 * prototype cards, the scene-panel world card and later the 2D map.
 */
export function WorldCanvasPreview({
  data,
  className,
}: WorldCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      drawWorldPreview(canvasRef.current, data);
    }
  }, [data]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
