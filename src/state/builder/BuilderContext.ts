import { createContext, type Dispatch } from "react";
import type { BuilderAction, BuilderState } from "./types";

export interface BuilderContextValue {
  state: BuilderState;
  dispatch: Dispatch<BuilderAction>;
}

/**
 * Kept in its own module so React Fast Refresh only sees components in
 * BuilderProvider.tsx. Use the useBuilder() hook in feature components.
 */
export const BuilderContext = createContext<BuilderContextValue | null>(null);
