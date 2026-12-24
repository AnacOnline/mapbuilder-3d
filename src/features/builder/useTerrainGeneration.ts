import { useEffect, useRef } from "react";
import { useBuilder } from "../../state/builder";
import type {
  TerrainWorkerRequest,
  TerrainWorkerResponse,
} from "../../terrain";

/**
 * Owns the terrain Web Worker and posts one generation request whenever the
 * reducer bumps `terrain.requestId`. The worker only replies; the reducer
 * ignores any response whose id is no longer current, so rapid edits can never
 * paint an older heightfield over a newer one.
 */
export function useTerrainGeneration(): void {
  const { state, dispatch } = useBuilder();
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(state.terrain.requestId);

  const { enabled, status, requestId, settings } = state.terrain;

  useEffect(() => {
    requestIdRef.current = requestId;
  }, [requestId]);

  // One long-lived worker per builder session; StrictMode remounts recreate it.
  useEffect(() => {
    const worker = new Worker(
      new URL("../../workers/terrain.worker.ts", import.meta.url),
      { type: "module" },
    );
    workerRef.current = worker;

    const handleMessage = (event: MessageEvent<TerrainWorkerResponse>) => {
      const response = event.data;
      if (response.ok) {
        dispatch({
          type: "terrain-ready",
          requestId: response.requestId,
          data: response.data,
        });
      } else {
        dispatch({
          type: "terrain-error",
          requestId: response.requestId,
          message: response.message,
        });
      }
    };

    const handleError = (event: ErrorEvent) => {
      event.preventDefault();
      dispatch({
        type: "terrain-error",
        requestId: requestIdRef.current,
        message: "The terrain worker could not be started in this browser.",
      });
    };

    worker.addEventListener("message", handleMessage);
    worker.addEventListener("error", handleError);

    return () => {
      worker.removeEventListener("message", handleMessage);
      worker.removeEventListener("error", handleError);
      worker.terminate();
      workerRef.current = null;
    };
  }, [dispatch]);

  // Post when the reducer asks for a new field (mount, settings change, retry).
  useEffect(() => {
    if (!enabled || status !== "generating") return;
    const worker = workerRef.current;
    if (!worker) return;

    const request: TerrainWorkerRequest = { requestId, settings };
    worker.postMessage(request);
  }, [enabled, status, requestId, settings]);
}
