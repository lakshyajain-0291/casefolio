import { Suspense, useEffect, useState } from 'react';
import type { ArchitectureSpec, ArchNodeKind, FlowStep } from '../../../shared/content';
import { useDiagramSelection, useElementWidth } from '../../../shared/content/diagram/hooks';
import { layoutDiagram, roundedPath, type LayoutEdge, type LayoutNode } from '../../../shared/content/diagram/layout';
import { usePrefersReducedMotion } from '../../../shared/hooks/usePrefersReducedMotion';
import { SCENES, hasScene } from '../../../shared/three/sceneRegistry';
import { SceneErrorBoundary, sceneUnavailableReason } from '../../../shared/three/guards';
import type { SceneTheme } from '../../../shared/three/scenes/kit';

/** Each model is its own chunk with three.js, fetched only when a reader opens it. */

export const hasModel = (id: string) => hasScene(id);

const KIND_LABEL: Record<ArchNodeKind, string> = {
  client: 'client',
  service: 'service',
  worker: 'worker',
  store: 'store',
  queue: 'queue',
  external: 'external service',
  cluster: 'node cluster',
};

export interface Lit {
  nodes: Set<string>;
  edges: Set<string>;
}

const NONE: Lit = { nodes: new Set(), edges: new Set() };
export const litFor = (step: FlowStep | null | undefined): Lit => (step ? { nodes: new Set(step.nodes), edges: new Set(step.edges) } : NONE);

const LABEL_CHAR_PX = 7.7;
/** Layout width for a scaled-down side-column figure: wide enough for tiers as columns. */
const WIDE_AT = 760;

/** Splits a label into at most two lines that fit the box. */
function wrapLabel(label: string, width: number): string[] {
  if (label.length * LABEL_CHAR_PX <= width) return [label];
  const words = label.split(' ');
  let best: [string, string] = [label, ''];
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) {
      best = [a, b];
      bestDiff = diff;
    }
  }
  return best[1] ? best : [label];
}

function NodeShape({ n }: { n: LayoutNode }) {
  const { x, y, w, h, node } = n;
  const common = { 'data-kind': node.kind, 'data-status': node.status } as const;
  if (node.kind === 'cluster') {
    return (
      <>
        <rect className="n-box" {...common} x={x + 6} y={y - 6} width={w - 6} height={h} />
        <rect className="n-box" {...common} x={x} y={y} width={w - 6} height={h} />
      </>
    );
  }
  if (node.kind === 'store' || node.kind === 'client') {
    // Stores carry a lid rule, clients a title-bar rule.
    const r = node.kind === 'store' ? 8 : 5;
    return (
      <>
        <rect className="n-box" {...common} x={x} y={y} width={w} height={h} />
        <path className="n-box" {...common} d={`M ${x} ${y + r} H ${x + w}`} style={{ fill: 'none' }} />
      </>
    );
  }
  return <rect className="n-box" {...common} x={x} y={y} width={w} height={h} />;
}

function Arrowhead({ e }: { e: LayoutEdge }) {
  const pts = e.points;
  if (pts.length < 2) return null;
  const tip = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  const size = 7;
  const p = (a: number) => `${tip.x - size * Math.cos(angle + a)},${tip.y - size * Math.sin(angle + a)}`;
  return <polygon className="e-head" points={`${tip.x},${tip.y} ${p(0.42)} ${p(-0.42)}`} />;
}

/** The figure itself: an SVG drawn at true pixel width from the shared layout. */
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
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const reduced = usePrefersReducedMotion();
  // In a side column, lay out at a roomy width and scale the drawing down to fit.
  const scaled = preferWide && width >= 420 && width < WIDE_AT;
  const layout = width >= 240 ? layoutDiagram(spec, scaled ? WIDE_AT : width) : null;
  const shownW = layout ? (scaled ? width : layout.width) : 0;
  const shownH = layout ? (scaled ? (layout.height * width) / layout.width : layout.height) : 0;
  const active = lit.nodes.size > 0 || lit.edges.size > 0;
  const summary = `${spec.title}. ${spec.nodes.length} components and ${spec.edges.length} connections, listed in the text.`;

  return (
    <div className="p-figure-frame" ref={ref}>
      {layout && (
        <svg className="p-diagram" width={shownW} height={shownH} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={summary}>
          {layout.groups.map((g) => (
            <g key={g.id}>
              <rect className="g-box" x={g.x} y={g.y} width={g.w} height={g.h} />
              <text className="g-label" x={g.x + 10} y={g.y + 16}>
                {g.label}
              </text>
            </g>
          ))}
          {layout.edges.map((e) => {
            const on = lit.edges.has(e.id);
            const d = roundedPath(e.points);
            return (
              <g key={e.id} data-lit={on} data-dim={active && !on}>
                <path className="e-line" data-async={e.edge.sync === false} d={d} />
                <Arrowhead e={e} />
                {on && pulse && !reduced && (
                  <circle className="e-pulse" r={3.5}>
                    <animateMotion dur="1.6s" repeatCount="indefinite" path={d} />
                  </circle>
                )}
              </g>
            );
          })}
          {layout.edges.map((e) => {
            const on = lit.edges.has(e.id);
            if (!markers || (stepNumber !== undefined && !on)) return null;
            return (
              <g key={`m-${e.id}`} data-lit={on} data-dim={active && !on}>
                <rect className="e-mark" x={e.marker.x - 10} y={e.marker.y - 10} width={20} height={20} />
                <text className="e-mark-n" x={e.marker.x} y={e.marker.y + 4.2} textAnchor="middle">
                  {stepNumber ?? e.index}
                </text>
              </g>
            );
          })}
          {layout.nodes.map((n) => {
            const lines = wrapLabel(n.node.label, n.w - 24);
            const kind = n.node.status === 'planned' ? 'planned' : KIND_LABEL[n.node.kind];
            return (
              <g key={n.id} data-lit={lit.nodes.has(n.id)} data-dim={active && !lit.nodes.has(n.id)}>
                <NodeShape n={n} />
                {lines.map((line, i) => (
                  <text key={line} className="n-label" x={n.x + 12} y={n.y + (lines.length > 1 ? 23 + i * 17 : 28)}>
                    {line}
                  </text>
                ))}
                {lines.length === 1 && (
                  <text className="n-kind" x={n.x + 12} y={n.y + 46}>
                    {kind}
                  </text>
                )}
                {onSelect && <rect className="n-hit" x={n.x} y={n.y} width={n.w} height={n.h} onClick={() => onSelect(n.id)} aria-hidden="true" />}
              </g>
            );
          })}
        </svg>
      )}
    </div>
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

type Selection = ReturnType<typeof useDiagramSelection>;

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
