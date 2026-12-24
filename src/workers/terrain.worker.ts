import { generateTerrain } from "../terrain/generateTerrain";
import type {
  TerrainWorkerRequest,
  TerrainWorkerResponse,
} from "../terrain/types";

/**
 * Terrain worker: keeps the noise, basin filling and colouring off the main
 * thread so dragging a seed or relief control never stutters the viewport.
 * Results are transferred as typed-array buffers (zero-copy).
 *
 * Vite bundles this file separately via `new Worker(new URL(...))` in
 * useTerrainGeneration, so `simplex-noise` only ships in the worker chunk.
 */

// The DOM lib types `Worker` as the handle, but its onmessage/postMessage
// surface is exactly what the worker global scope exposes.
const workerScope = self as unknown as Worker;

let pending: TerrainWorkerRequest | null = null;
let flushScheduled = false;

function reply(response: TerrainWorkerResponse, transfer: Transferable[] = []) {
  workerScope.postMessage(response, transfer);
}

/**
 * Generate the latest queued request. Bursts of slider or input changes all
 * arrive before this runs, so intermediate settings are skipped and the worker
 * only spends time on the value the user actually stopped at.
 */
function flushPending(): void {
  flushScheduled = false;
  const request = pending;
  pending = null;
  if (!request) return;

  const { requestId, settings } = request;

  try {
    const data = generateTerrain(settings);
    reply(
      { requestId, ok: true, data },
      [data.heights.buffer, data.colors.buffer, data.flow.buffer],
    );
  } catch (error) {
    reply({
      requestId,
      ok: false,
      message:
        error instanceof Error ? error.message : "Terrain generation failed.",
    });
  }
}

workerScope.onmessage = (event: MessageEvent<TerrainWorkerRequest>) => {
  pending = event.data;
  if (flushScheduled) return;
  flushScheduled = true;
  setTimeout(flushPending, 0);
};
