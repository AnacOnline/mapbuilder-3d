import { Dices, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import { NumberField } from "../../../components/ui/NumberField";
import { ToggleSwitch } from "../../../components/ui/ToggleSwitch";
import { useBuilder } from "../../../state/builder";
import {
  getTerrainPreset,
  randomTerrainSeed,
  TERRAIN_HEIGHT_MAX,
  TERRAIN_HEIGHT_MIN,
  TERRAIN_PRESET_LIST,
  TERRAIN_SEED_MAX,
  TERRAIN_SEED_MIN,
  type TerrainSettings,
} from "../../../terrain";
import { TERRAIN_STATUS_LABELS } from "../terrainStatus";

/**
 * Terrain generator controls. Every edit only updates plain settings in
 * builder state; the worker hook regenerates the heightfield in the background
 * and the Three.js engine swaps the mesh in place.
 */
export function TerrainTab() {
  const { state, dispatch } = useBuilder();
  const { terrain } = state;
  const preset = getTerrainPreset(terrain.settings.preset);
  const { data } = terrain;
  const status = terrain.enabled ? terrain.status : "idle";

  const updateSettings = (changes: Partial<TerrainSettings>) => {
    dispatch({ type: "update-terrain-settings", changes });
  };

  return (
    <div className="tab-pane">
      <section className="panel-section" aria-label="Terrain layer">
        <ToggleSwitch
          label="Terrain layer"
          description="Procedural island under your scene"
          checked={terrain.enabled}
          onChange={(enabled) =>
            dispatch({ type: "set-terrain-enabled", enabled })
          }
        />
      </section>

      <section
        className="panel-section"
        aria-labelledby="terrain-preset-heading"
      >
        <div className="panel-section__header">
          <span id="terrain-preset-heading">Preset</span>
        </div>

        <div
          className="terrain-presets"
          role="group"
          aria-label="Terrain preset"
        >
          {TERRAIN_PRESET_LIST.map((option) => {
            const isActive = option.id === terrain.settings.preset;

            return (
              <button
                key={option.id}
                type="button"
                className={`terrain-preset terrain-preset--${option.id}${
                  isActive ? " is-active" : ""
                }`}
                aria-pressed={isActive}
                onClick={() => updateSettings({ preset: option.id })}
              >
                <span className="terrain-preset__thumb" aria-hidden="true" />
                <span className="terrain-preset__label">{option.label}</span>
              </button>
            );
          })}
        </div>

        <p className="terrain-preset__desc">{preset.description}</p>
      </section>

      <section
        className="panel-section"
        aria-labelledby="terrain-shape-heading"
      >
        <div className="panel-section__header">
          <span id="terrain-shape-heading">Landform</span>
        </div>

        <div className="terrain-fields">
          <div className="terrain-seed-row">
            <NumberField
              label="Seed"
              ariaLabel="Terrain seed"
              value={terrain.settings.seed}
              step={1}
              min={TERRAIN_SEED_MIN}
              max={TERRAIN_SEED_MAX}
              precision={0}
              onChange={(seed) => updateSettings({ seed })}
            />
            <IconButton
              label="Randomize seed"
              title="Randomize seed"
              icon={<Dices size={16} />}
              onClick={() => updateSettings({ seed: randomTerrainSeed() })}
            />
          </div>

          <NumberField
            label="Relief (units)"
            ariaLabel="Terrain relief in world units"
            value={terrain.settings.heightScale}
            step={0.2}
            min={TERRAIN_HEIGHT_MIN}
            max={TERRAIN_HEIGHT_MAX}
            precision={1}
            onChange={(heightScale) => updateSettings({ heightScale })}
          />
        </div>

        <p className="terrain-note">
          Same preset and seed always rebuild the same island.
        </p>
      </section>

      <section
        className="panel-section"
        aria-labelledby="terrain-stats-heading"
      >
        <div className="panel-section__header">
          <span id="terrain-stats-heading">Heightfield</span>
          <span className={`terrain-status terrain-status--${status}`}>
            <span className="terrain-status__dot" aria-hidden="true" />
            {TERRAIN_STATUS_LABELS[status]}
          </span>
        </div>

        {terrain.enabled && terrain.status === "error" && terrain.error ? (
          <div className="terrain-error" role="alert">
            <TriangleAlert size={15} aria-hidden="true" />
            <p className="terrain-error__text">{terrain.error}</p>
          </div>
        ) : null}

        {data ? (
          <dl className="terrain-stats">
            <div className="terrain-stats__cell">
              <dt>Land</dt>
              <dd>{Math.round(data.stats.landShare * 100)}%</dd>
            </div>
            <div className="terrain-stats__cell">
              <dt>Peak</dt>
              <dd>{(data.stats.peakHeight * data.heightScale).toFixed(1)} u</dd>
            </div>
            <div className="terrain-stats__cell">
              <dt>River cells</dt>
              <dd>{data.stats.riverCells}</dd>
            </div>
          </dl>
        ) : null}

        {terrain.enabled && !data && terrain.status !== "error" ? (
          <p className="terrain-note" role="status">
            Generating the first heightfield in the background…
          </p>
        ) : null}

        {terrain.enabled && data && terrain.status === "generating" ? (
          <p className="terrain-note terrain-note--working" role="status">
            Updating heights in the background…
          </p>
        ) : null}

        {!terrain.enabled ? (
          <p className="terrain-note">
            Terrain layer is hidden. Switch it on to show the island again.
          </p>
        ) : null}

        {terrain.enabled && terrain.status === "error" ? (
          <Button
            variant="secondary"
            size="sm"
            className="terrain-retry"
            iconLeft={<RefreshCw size={14} />}
            onClick={() => dispatch({ type: "terrain-retry" })}
          >
            Try again
          </Button>
        ) : null}
      </section>

      <p className="panel-hint">
        Heightfields are generated in a Web Worker, so orbiting and editing stay
        smooth while the island rebuilds.
      </p>
    </div>
  );
}
