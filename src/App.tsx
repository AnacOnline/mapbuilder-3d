import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import LandingPage from "./pages/LandingPage";

// The builder bundles Three.js and the export pipeline, so it loads on demand
// and the landing page only ships the light marketing shell.
const BuilderPage = lazy(() => import("./pages/BuilderPage"));

function WorkspaceFallback() {
  return (
    <div className="route-loader" role="status" aria-live="polite">
      <span className="route-loader__spinner" aria-hidden="true" />
      <span>Opening the workspace…</span>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/builder"
        element={
          <Suspense fallback={<WorkspaceFallback />}>
            <BuilderPage />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
