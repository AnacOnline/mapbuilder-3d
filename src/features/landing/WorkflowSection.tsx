interface WorkflowStep {
  index: string;
  title: string;
  text: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    index: "01",
    title: "Start from a seed",
    text: "Pick a preset or randomize a seed. Elevation, climate, rivers and biomes are generated deterministically — the same inputs always rebuild the same world.",
  },
  {
    index: "02",
    title: "Shape the landscape",
    text: "Use the side panels and tool rail to add shapes and planes, adjust transforms and extend terrain with controls that feel at home in a 3D suite.",
  },
  {
    index: "03",
    title: "Export and keep building",
    text: "Send a 2D map or a 3D terrain straight to your files. Everything is built on your machine, so iterating stays fast and private.",
  },
];

export function WorkflowSection() {
  return (
    <section id="workflow" className="workflow" aria-labelledby="workflow-title">
      <div className="container">
        <div className="workflow__panel">
          <div className="workflow__intro">
            <p className="eyebrow eyebrow--amber">How it works</p>
            <h2 id="workflow-title" className="section-title">
              From seed to scene in three moves.
            </h2>
            <p className="section-lead">
              The workflow stays close to the 3D tools you already know —
              without the setup overhead.
            </p>
          </div>

          <ol className="workflow__steps">
            {WORKFLOW_STEPS.map((step) => (
              <li key={step.index} className="workflow-step">
                <span className="workflow-step__index" aria-hidden="true">
                  {step.index}
                </span>
                <div>
                  <h3 className="workflow-step__title">{step.title}</h3>
                  <p className="workflow-step__text">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
