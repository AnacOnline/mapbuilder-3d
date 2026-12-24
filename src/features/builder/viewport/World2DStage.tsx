import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { LayoutGrid, Map } from "lucide-react";
import {
  computeWorldMapLayout,
  drawWorldMap,
  worldMapPointToCell,
} from "../../../canvas/world";
import { useBuilder } from "../../../state/builder";
import {
  getExploreCharacters,
  getWorldBrushOption,
  getWorldCell,
  getWorldTileDefinition,
  isInsideWorld,
  type WorldBrush,
  type WorldCell,
} from "../../../world";
import { WorldBrushPalette } from "../world/WorldBrushPalette";
import { ExploreHud } from "./ExploreHud";
import { ExploreLaunch } from "./ExploreLaunch";
import { ViewModeSwitch } from "./ViewModeSwitch";

interface StageSize {
  width: number;
  height: number;
}

interface PaintStroke {
  pointerId: number;
  /** Shared by every cell painted during one press-drag-release stroke. */
  strokeId: string;
  /** Right-button strokes erase instead of using the active brush. */
  erase: boolean;
  last: WorldCell | null;
}

let paintStrokeSequence = 0;

function createPaintStrokeId(): string {
  paintStrokeSequence += 1;
  return `paint2d-${Date.now().toString(36)}-${paintStrokeSequence}`;
}

/**
 * Top-down Canvas 2D tile editor shown when the view mode is 2D.
 *
 * React state stays the source of truth: pointer gestures dispatch the same
 * `paint-world-cell` action the 3D Tiles tool uses, and a single effect redraws
 * the board with the pure renderer from `src/canvas/world`.
 */
export function World2DStage() {
  const { state, dispatch } = useBuilder();
  const { world } = state;

  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokeRef = useRef<PaintStroke | null>(null);

  const [size, setSize] = useState<StageSize>({ width: 0, height: 0 });
  const [hover, setHover] = useState<WorldCell | null>(null);
  const [hoverErasing, setHoverErasing] = useState(false);

  const layout = useMemo(
    () => computeWorldMapLayout(size.width, size.height, world.gridSize),
    [size.width, size.height, world.gridSize],
  );
  const isExploring = world.explore !== null;
  // While exploring, the active explorer is drawn at the live Explore cell.
  const displayCharacters = useMemo(
    () => getExploreCharacters(world.characters, world.explore),
    [world.characters, world.explore],
  );

  // Track the stage box; ResizeObserver reacts to panels, window and zoom.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const measure = () => {
      const rect = host.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      setSize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  // Redraw the board whenever tiles, characters, cursor or size change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.width <= 0 || size.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(size.width * dpr));
    const pixelHeight = Math.max(1, Math.round(size.height * dpr));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    const context = canvas.getContext("2d");
    if (!context) return;

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWorldMap(
      context,
      layout,
      {
        gridSize: world.gridSize,
        cells: world.cells,
        characters: displayCharacters,
        activeCharacterId: world.activeCharacterId,
      },
      {
        hover: isExploring ? null : hover,
        brush: world.brush,
        erasing: isExploring ? false : hoverErasing,
      },
    );
  }, [
    size,
    layout,
    world.gridSize,
    world.cells,
    displayCharacters,
    world.activeCharacterId,
    world.brush,
    isExploring,
    hover,
    hoverErasing,
  ]);

  const hoverCell =
    !isExploring && hover && isInsideWorld(world.gridSize, hover.col, hover.row)
      ? hover
      : null;
  const hoverKind = hoverCell
    ? getWorldCell(world.cells, world.gridSize, hoverCell.col, hoverCell.row)
    : null;
  const brush = getWorldBrushOption(world.brush);

  const cellAt = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): WorldCell | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return worldMapPointToCell(
      layout,
      event.clientX - rect.left,
      event.clientY - rect.top,
    );
  };

  const updateHover = (cell: WorldCell | null, erasing: boolean) => {
    setHover((previous) =>
      previous?.col === cell?.col && previous?.row === cell?.row
        ? previous
        : cell,
    );
    setHoverErasing(erasing);
  };

  const paintCell = (cell: WorldCell, erase: boolean, strokeId: string) => {
    dispatch({
      type: "paint-world-cell",
      col: cell.col,
      row: cell.row,
      kind: erase ? "void" : undefined,
      strokeId,
    });
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    // Explore mode makes the map read-only: tiles cannot change underfoot.
    if (isExploring) return;
    const erase = event.button === 2;
    if (event.button !== 0 && !erase) return;

    const cell = cellAt(event);
    if (!cell) return;

    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is an optimisation; painting still works without it.
    }

    const stroke: PaintStroke = {
      pointerId: event.pointerId,
      strokeId: createPaintStrokeId(),
      erase,
      last: cell,
    };
    strokeRef.current = stroke;
    updateHover(cell, erase);
    paintCell(cell, erase, stroke.strokeId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (isExploring) return;
    const cell = cellAt(event);
    const stroke = strokeRef.current;
    const erasing = stroke ? stroke.erase : (event.buttons & 2) === 2;
    updateHover(cell, erasing);

    if (!stroke || stroke.pointerId !== event.pointerId || !cell) return;
    if (
      stroke.last &&
      stroke.last.col === cell.col &&
      stroke.last.row === cell.row
    ) {
      return;
    }

    stroke.last = cell;
    paintCell(cell, stroke.erase, stroke.strokeId);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const stroke = strokeRef.current;
    if (!stroke || stroke.pointerId !== event.pointerId) return;

    strokeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setHoverErasing(false);
    // Captured drags can end off-grid; refresh the hover from the release point.
    updateHover(cellAt(event), false);
  };

  const handlePointerLeave = () => {
    if (strokeRef.current) return;
    updateHover(null, false);
  };

  const handleContextMenu = (event: ReactMouseEvent<HTMLCanvasElement>) => {
    // Right-drag is the quick erase gesture, so keep the browser menu away.
    event.preventDefault();
  };

  const hoverText = isExploring
    ? `Exploring · ${world.gridSize} × ${world.gridSize}`
    : hoverCell && hoverKind
      ? `Col ${hoverCell.col + 1} · Row ${hoverCell.row + 1} · ${
          hoverKind === "void"
            ? "Empty"
            : getWorldTileDefinition(hoverKind).label
        }`
      : `${world.gridSize} × ${world.gridSize} cells`;

  return (
    <section
      className={`viewport-stage world2d-stage${
        isExploring ? " viewport-stage--exploring" : ""
      }`}
      aria-label="2D tile map editor"
    >
      <div ref={hostRef} className="world2d-host">
        <canvas
          ref={canvasRef}
          className={`world2d-canvas${hoverCell ? " is-over" : ""}${
            isExploring ? " is-exploring" : ""
          }`}
          role="img"
          aria-label={
            isExploring
              ? `Top-down tile map, ${world.gridSize} by ${world.gridSize} cells. Exploring: move the active explorer with WASD or the arrow keys.`
              : `Top-down tile map, ${world.gridSize} by ${world.gridSize} cells. Drag to paint, right-drag to erase.`
          }
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onContextMenu={handleContextMenu}
        />
      </div>

      <div className="viewport-stage__overlay viewport-stage__overlay--tl">
        <Map size={12} aria-hidden="true" />
        Top-down map
      </div>
      <div className="viewport-stage__overlay viewport-stage__overlay--tr">
        <LayoutGrid size={12} aria-hidden="true" />
        {hoverText}
      </div>

      <ViewModeSwitch />

      {isExploring ? null : (
        <div className="world2d-palette">
          <div className="world2d-palette__head">
            <span className="world2d-palette__title">
              Brush · <strong>{brush.label}</strong>
            </span>
            <span className="world2d-palette__hint">
              Drag: paint · Right-drag: erase
            </span>
          </div>
          <WorldBrushPalette
            brush={world.brush}
            onSelect={(next: WorldBrush) =>
              dispatch({ type: "set-world-brush", brush: next })
            }
            compact
          />
        </div>
      )}

      <ExploreHud />
      <ExploreLaunch />
    </section>
  );
}
