import { builderReducer } from "./builderReducer";
import {
  CLEARED_HISTORY_LABEL,
  NEW_PROJECT_HISTORY_LABEL,
  OPENED_PROJECT_HISTORY_LABEL,
  absorbHistoryDocument,
  applyHistoryDocument,
  createHistoryDocument,
  createHistoryFromLoadedSnapshot,
  createResetHistory,
  describeHistoryAction,
  getHistoryCoalesceKey,
  historyDocumentsEqual,
  isAbsorbedHistoryAction,
  recordHistoryStep,
} from "./history";
import type { BuilderAction, BuilderState } from "./types";

function clampCursor(index: number, timelineLength: number): number {
  if (timelineLength <= 0) return 0;
  return Math.min(Math.max(0, index), timelineLength - 1);
}

/** Move the cursor to `index`, applying that entry's document to live state. */
function moveHistoryCursor(state: BuilderState, index: number): BuilderState {
  const { history } = state;
  const cursor = clampCursor(index, history.timeline.length);
  if (cursor === history.cursor) return state;
  const entry = history.timeline[cursor];
  if (!entry) return state;

  const restored = applyHistoryDocument(state, entry.document);
  return {
    ...restored,
    history: {
      ...history,
      cursor,
      revision: history.revision + 1,
      // A fresh edit after stepping back must start a new step, never merge
      // into the entry the cursor landed on.
      coalesceKey: null,
      coalesceAt: 0,
      restoredFromSession: false,
    },
  };
}

/**
 * History-aware reducer. Undo, redo, jump and clear are handled here; every
 * other action runs through the pure `builderReducer` and is then compared
 * with the current timeline entry. If the persistent document changed, the
 * difference is recorded as one step (or coalesced into the previous step for
 * rapid typing / paint strokes). Runtime-only changes reuse the timeline.
 */
export function builderHistoryReducer(
  state: BuilderState,
  action: BuilderAction,
): BuilderState {
  switch (action.type) {
    case "undo":
      return moveHistoryCursor(state, state.history.cursor - 1);
    case "redo":
      return moveHistoryCursor(state, state.history.cursor + 1);
    case "jump-history":
      if (!Number.isFinite(action.index)) return state;
      return moveHistoryCursor(state, Math.trunc(action.index));
    case "clear-history": {
      const document = createHistoryDocument(state);
      return {
        ...state,
        history: createResetHistory(
          CLEARED_HISTORY_LABEL,
          document,
          state.history.revision + 1,
        ),
      };
    }
    case "mark-session-saved": {
      const { history } = state;
      if (
        history.savedAt === action.savedAt &&
        history.savedRevision === action.revision
      ) {
        return state;
      }
      return {
        ...state,
        history: {
          ...history,
          savedAt: action.savedAt,
          savedRevision: action.revision,
        },
      };
    }
    default:
      break;
  }

  const base = builderReducer(state, action);
  if (base === state) return state;

  // Replacing the whole draft restarts the timeline around the new document.
  if (action.type === "new-project") {
    return {
      ...base,
      history: createResetHistory(
        NEW_PROJECT_HISTORY_LABEL,
        createHistoryDocument(base),
        state.history.revision + 1,
      ),
    };
  }

  if (action.type === "load-project") {
    const document = createHistoryDocument(base);
    const revision = state.history.revision + 1;
    const history = action.history
      ? createHistoryFromLoadedSnapshot(action.history, document, revision)
      : createResetHistory(OPENED_PROJECT_HISTORY_LABEL, document, revision);
    return { ...base, history };
  }

  const { history } = state;
  const currentEntry = history.timeline[history.cursor];
  const nextDocument = createHistoryDocument(base);
  if (
    currentEntry &&
    historyDocumentsEqual(currentEntry.document, nextDocument)
  ) {
    // Selection, tool switches, Explore moves, terrain worker replies and
    // other runtime-only updates never create history steps.
    return base;
  }

  if (isAbsorbedHistoryAction(action)) {
    // Active-character changes stay in the current step instead of adding a
    // "Selected character" stop to the timeline.
    return { ...base, history: absorbHistoryDocument(history, nextDocument) };
  }

  return {
    ...base,
    history: recordHistoryStep(history, {
      label: describeHistoryAction(action, state, base),
      document: nextDocument,
      coalesceKey: getHistoryCoalesceKey(action),
      now: Date.now(),
    }),
  };
}
