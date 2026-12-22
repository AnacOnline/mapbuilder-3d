import { useContext } from "react";
import { BuilderContext, type BuilderContextValue } from "./BuilderContext";

/** Read builder state and dispatch actions from any editor component. */
export function useBuilder(): BuilderContextValue {
  const context = useContext(BuilderContext);

  if (!context) {
    throw new Error("useBuilder must be used inside <BuilderProvider>.");
  }

  return context;
}
