import { Suspense, useEffect, useState } from 'react';
import { ArchitectureFigure as Figure, type DiagramSelection } from '@archwalk/react';
import type { ArchitectureSpec, FlowStep } from '../../../shared/content';
import { usePrefersReducedMotion } from '../../../shared/hooks/usePrefersReducedMotion';
import { SCENES, hasScene } from '../../../shared/three/sceneRegistry';
import { SceneErrorBoundary, sceneUnavailableReason } from '../../../shared/three/guards';
import type { SceneTheme } from '../../../shared/three/scenes/kit';

/** Each model is its own chunk with three.js, fetched only when a reader opens it. */

export const hasModel = (id: string) => hasScene(id);

export interface Lit {
  nodes: Set<string>;
  edges: Set<string>;
}

const NONE: Lit = { nodes: new Set(), edges: new Set() };
export const litFor = (step: FlowStep | null | undefined): Lit => (step ? { nodes: new Set(step.nodes), edges: new Set(step.edges) } : NONE);

/** The figure itself: archwalk's paper theme, drawn at true pixel width. */
export function DiagramSvg({
  spec,
  lit,
  onSelect,
  pulse = false,
  stepNumber,
  markers = true,
  preferWide = false,
}: {
  spec: ArchitectureSpec;
  lit: Lit;
  /** Numbered connection markers. Off for the plain drawing on the home page. */
  markers?: boolean;
  /** For a figure in a side column: keep tiers as columns and scale the drawing to fit. */
  preferWide?: boolean;
  onSelect?: (id: string) => void;
  /** Send a marker along the lit connections. */
  pulse?: boolean;
  /**
   * While a flow step plays, its connections carry the step's number and the
   * rest carry none, so the figure never shows a number the step counter doesn't.
   */
  stepNumber?: number;
}) {
  return (
    <Figure
      spec={spec}
      theme="paper"
      lit={lit}
      onSelect={onSelect}
      pulse={pulse}
      stepNumber={stepNumber}
      markers={markers}
      preferWide={preferWide}
      className="p-diagram"
      frameClassName="p-figure-frame"
      label={`${spec.title}. ${spec.nodes.length} components and ${spec.edges.length} connections, listed in the text.`}
    />
  );
}

/**
 * The plain drawing for the home page: every component and connection, no
 * flow, no numbers, nothing moving. The case study tells the story.
 */
export function ArchitectureFigure({ spec, figure }: { spec: ArchitectureSpec; figure?: number }) {
  return (
    <figure className="p-figure p-arch" aria-labelledby={`af-${spec.id}`}>
      <DiagramSvg spec={spec} lit={NONE} markers={false} preferWide />
      <figcaption className="p-figcaption" id={`af-${spec.id}`}>
        {figure !== undefined && <strong>Figure {figure}. </strong>}
        {spec.title}.
      </figcaption>
    </figure>
  );
}

function themeForScene(): SceneTheme {
  const root = document.documentElement;
  const forced = root.getAttribute('data-theme');
  if (forced === 'dark') return 'paper-dark';
  if (forced === 'light') return 'paper';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'paper-dark' : 'paper';
}

function Model({ spec, step }: { spec: ArchitectureSpec; step: { flowId: string; step: FlowStep } | null }) {
  const reduced = usePrefersReducedMotion();
  const [failed, setFailed] = useState(false);
  const [reason] = useState(sceneUnavailableReason);
  const [theme] = useState(themeForScene);
  const Scene = SCENES[spec.id];
  if (!Scene || reason || failed) {
    return (
      <p className="p-note p-model-note">
        {failed ? 'The 3D model stopped working in this browser.' : (reason ?? 'There is no 3D model for this system.')} The drawing shows the same
        system.
      </p>
    );
  }
  return (
    <div className="p-model">
      <SceneErrorBoundary onError={() => setFailed(true)}>
        <Suspense fallback={<p className="p-note p-model-note">Loading the 3D model.</p>}>
          <Scene
            theme={theme}
            litNodes={new Set(step?.step.nodes ?? [])}
            litEdges={new Set(step?.step.edges ?? [])}
            flowId={step?.flowId ?? null}
            stepId={step?.step.id ?? null}
            reducedMotion={reduced}
          />
        </Suspense>
      </SceneErrorBoundary>
      <span className="p-model-hint">Drag to turn the model.</span>
    </div>
  );
}

type Selection = DiagramSelection;

/**
 * The case-study figure and its flows, walked one step at a time by the reader.
 * The drawing starts as a plain overview; choosing a flow and a step lights
 * only the parts that step uses, and the step's text sits beside the figure,
 * not scattered below it. Nothing advances on its own.
 */
export function FlowWalkthrough({ spec, figure, selection }: { spec: ArchitectureSpec; figure: number; selection: Selection }) {
  const [flowIndex, setFlowIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState<number | null>(null);
  const [view, setView] = useState<'drawing' | 'model'>('drawing');
  const flow = spec.flows[flowIndex];
  const step = flow && stepIndex !== null ? flow.steps[stepIndex] : undefined;
  const count = flow?.steps.length ?? 0;
  const select = selection.select;

  // Picking a component in the drawing shows its connections instead of the step.
  useEffect(() => {
    if (selection.selected) setStepIndex(null);
  }, [selection.selected]);

  const goTo = (i: number | null) => {
    select(null);
    setStepIndex(i === null ? null : Math.max(0, Math.min(count - 1, i)));
  };
  const lit = step ? litFor(step) : selection.lit;

  return (
    <div className="p-walk p-wide">
      <div className="p-walk-figure">
        <figure className="p-figure" aria-labelledby={`wf-${spec.id}`}>
          {hasModel(spec.id) && (
            <div className="p-view-row">
              <span className="p-view" role="group" aria-label="Figure view">
                <button type="button" aria-pressed={view === 'drawing'} onClick={() => setView('drawing')}>
                  Drawing
                </button>
                <button type="button" aria-pressed={view === 'model'} onClick={() => setView('model')}>
                  3D model
                </button>
              </span>
            </div>
          )}
          {view === 'model' ? (
            <Model spec={spec} step={step && flow ? { flowId: flow.id, step } : null} />
          ) : (
            <DiagramSvg
              spec={spec}
              lit={lit}
              onSelect={select}
              pulse={Boolean(step)}
              stepNumber={step ? (stepIndex ?? 0) + 1 : undefined}
              markers={Boolean(step)}
              preferWide
            />
          )}
          <figcaption className="p-figcaption" id={`wf-${spec.id}`}>
            <strong>Figure {figure}.</strong> {spec.caption}
          </figcaption>
        </figure>
      </div>

      {flow && (
        <div
          className="p-walk-panel"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
              e.preventDefault();
              goTo(stepIndex === null ? 0 : stepIndex + 1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
              e.preventDefault();
              goTo(stepIndex === null || stepIndex === 0 ? null : stepIndex - 1);
            }
          }}
        >
          {spec.flows.length > 1 && (
            <div className="p-walk-flows" role="group" aria-label="Flows">
              {spec.flows.map((f, i) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={i === flowIndex}
                  onClick={() => {
                    setFlowIndex(i);
                    goTo(0);
                  }}
                >
                  {f.title}
                </button>
              ))}
            </div>
          )}
          <ol className="p-walk-steps" aria-label={`${flow.title}, steps`}>
            {flow.steps.map((s, i) => (
              <li key={s.id} data-active={i === stepIndex}>
                <button type="button" aria-current={i === stepIndex ? 'step' : undefined} aria-expanded={i === stepIndex} onClick={() => goTo(i === stepIndex ? null : i)}>
                  <span className="p-walk-n">{i + 1}</span>
                  <span className="p-walk-title">{s.title}</span>
                </button>
                {i === stepIndex && <p className="p-walk-text">{s.text}</p>}
              </li>
            ))}
          </ol>
          {stepIndex === null && (
            <p className="p-note p-walk-hint">
              {count} steps. Press Start or pick one; the arrow keys move between them.
            </p>
          )}
          <div className="p-walk-nav">
            <button type="button" onClick={() => goTo(stepIndex === null || stepIndex === 0 ? null : stepIndex - 1)} disabled={stepIndex === null}>
              <span aria-hidden="true">← </span>Back
            </button>
            <span className="p-mono p-walk-count" aria-live="polite">
              {stepIndex === null ? 'Overview' : `${stepIndex + 1} / ${count}`}
            </span>
            <button type="button" onClick={() => goTo(stepIndex === null ? 0 : stepIndex + 1)} disabled={stepIndex === count - 1}>
              {stepIndex === null ? 'Start' : 'Next'}
              <span aria-hidden="true"> →</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Components and connections as text: the figure's accessible equivalent. */
export function Parts({ spec, selection }: { spec: ArchitectureSpec; selection: Selection }) {
  const nodeById = new Map(spec.nodes.map((n) => [n.id, n]));
  return (
    <div className="p-parts p-parts-grid p-wide">
      <div>
        <h4 id={`parts-${spec.id}`}>Components</h4>
        <ul aria-labelledby={`parts-${spec.id}`} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {[...spec.nodes]
            .sort((a, b) => a.tier - b.tier || a.lane - b.lane)
            .map((node) => (
              <li key={node.id}>
                <button type="button" className="p-part" {...selection.itemProps(node.id)}>
                  <strong>{node.label}</strong>
                  {node.status === 'planned' && <em> (planned)</em>}
                  <span className="p-detail">{node.description}</span>
                </button>
              </li>
            ))}
        </ul>
      </div>
      <div>
        <h4 id={`conn-${spec.id}`}>Connections</h4>
        <ol className="p-conn" aria-labelledby={`conn-${spec.id}`}>
          {spec.edges.map((e, i) => (
            <li key={e.id} data-lit={selection.lit.edges.has(e.id)}>
              <span className="p-conn-n">{i + 1}</span>
              {nodeById.get(e.from)?.label} to {nodeById.get(e.to)?.label}
              {e.label && `: ${e.label}`}
              {e.protocol && ` (${e.protocol})`}
              {e.sync === false && ', asynchronous'}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
