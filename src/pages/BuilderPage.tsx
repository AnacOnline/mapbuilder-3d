import { BuilderWorkspace } from "../features/builder/BuilderWorkspace";
import { BuilderProvider } from "../state/builder";

export default function BuilderPage() {
  return (
    <BuilderProvider>
      <BuilderWorkspace />
    </BuilderProvider>
  );
}
