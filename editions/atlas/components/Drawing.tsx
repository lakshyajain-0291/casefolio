import { useEffect, useRef, useState } from 'react';
import { ArchitectureFigure } from '@archwalk/react';
import type { DiagramLayout } from 'archwalk';
import type { ArchitectureSpec } from '../../../shared/content';
import { usePrefersReducedMotion } from '../../../shared/hooks/usePrefersReducedMotion';
import { Icon } from './Icon';

/** A number drawn on the sheet: a dimension line under a box, or a leader from a connection. */
export interface DrawnDimension {
  key: string;
  text: string;
  dashed: boolean;
  target: { node?: string; edge?: string };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** One placed dimension: the drafting line, the leader if any, and the label box. */
interface PlacedDimension {
  d: DrawnDimension;
  path: string;
  label: Rect;
  anchor: 'start' | 'end';
  /** Only the key fits clear of the drawing; the value is in the schedule. */
  keyOnly?: boolean;
}

const LABEL_H = 15;
const labelText = (d: DrawnDimension, keyOnly = false) => (keyOnly ? d.key : `${d.key}  ${d.text}`);
const labelWidth = (d: DrawnDimension, keyOnly = false) => labelText(d, keyOnly).length * 7.3 + 10;

/**
 * Places every dimension where its label covers the least: node boxes and group
 * labels are hard obstacles, connection lines and markers soft ones. A box
 * dimension runs along the box's bottom or top edge; a connection gets a leader
 * from its numbered marker in one of six directions.
 */
function placeDimensions(dims: DrawnDimension[], layout: DiagramLayout, height: number): PlacedDimension[] {
  const hard: Rect[] = [
    ...layout.nodes.map((n) => ({ x: n.x - 3, y: n.y - 9, w: n.w + 6, h: n.h + 12 })),
    ...layout.groups.map((g) => ({ x: g.x, y: g.y, w: Math.min(g.w, 24 + g.label.length * 7.6), h: 22 })),
  ];
  const soft: Rect[] = [
    ...layout.edges.map((e) => ({ x: e.marker.x - 12, y: e.marker.y - 12, w: 24, h: 24 })),
    ...layout.edges.flatMap((e) =>
      e.points.slice(1).map((b, i) => {
        const a = e.points[i];
        return { x: Math.min(a.x, b.x) - 2, y: Math.min(a.y, b.y) - 2, w: Math.abs(a.x - b.x) + 4, h: Math.abs(a.y - b.y) + 4 };
      }),
    ),
  ];
  const placed: PlacedDimension[] = [];
  const score = (r: Rect) => {
    if (r.x < 2 || r.y < 2 || r.x + r.w > layout.width - 2 || r.y + r.h > height - 2) return 1e9;
    return (
      hard.reduce((t, o) => t + overlap(r, o) * 50, 0) +
      placed.reduce((t, o) => t + overlap(r, o.label) * 50, 0) +
      soft.reduce((t, o) => t + overlap(r, o), 0)
    );
  };

  const optionsFor = (d: DrawnDimension, keyOnly: boolean): PlacedDimension[] => {
    const tw = labelWidth(d, keyOnly);
    const options: PlacedDimension[] = [];
    if (d.target.edge) {
      const e = layout.edges.find((x) => x.id === d.target.edge);
      if (!e) return [];
      const { x, y } = e.marker;
      for (const [sx, sy] of [[1, -1], [-1, -1], [1, 1], [-1, 1]] as const) {
        const ex = x + sx * 26;
        const ey = y + sy * 24;
        const shelf = ex + sx * tw;
        options.push({
          d,
          path: `M ${x + sx * 8} ${y + sy * 8} L ${ex} ${ey} H ${shelf}`,
          label: { x: Math.min(ex, shelf), y: ey - LABEL_H - 1, w: tw, h: LABEL_H },
          anchor: sx > 0 ? 'start' : 'end',
        });
      }
      for (const sx of [1, -1] as const) {
        const ex = x + sx * 16;
        options.push({
          d,
          path: `M ${x + sx * 11} ${y} H ${ex + sx * tw}`,
          label: { x: sx > 0 ? ex : ex - tw, y: y - LABEL_H - 2, w: tw, h: LABEL_H },
          anchor: sx > 0 ? 'start' : 'end',
        });
      }
    } else {
      const n = layout.nodes.find((x) => x.id === d.target.node);
      if (!n) return [];
      const w = n.w - (n.node.kind === 'cluster' ? 7 : 0);
      for (const ly of [n.y + n.h + 12, n.y - 14]) {
        for (const at of [0.04, 0.5, 0.96]) {
          const lx = Math.max(n.x, Math.min(n.x + w - tw, n.x + w * at - tw * at));
          options.push({
            d,
            path: `M ${n.x} ${ly} H ${n.x + w} M ${n.x} ${ly - 5} V ${ly + 5} M ${n.x + w} ${ly - 5} V ${ly + 5}`,
            label: { x: lx, y: ly - LABEL_H / 2, w: tw, h: LABEL_H },
            anchor: 'start',
          });
        }
      }
    }
    return options.map((o) => ({ ...o, keyOnly }));
  };

  dims.forEach((d) => {
    const pick = (opts: PlacedDimension[]) => opts.reduce((a, b) => (score(b.label) < score(a.label) ? b : a));
    const full = optionsFor(d, false);
    if (!full.length) return;
    let best = pick(full);
    // Covering a component or a label is worse than shortening the note to its key.
    if (score(best.label) >= 50) {
      const short = pick(optionsFor(d, true));
      if (score(short.label) < score(best.label)) best = short;
    }
    placed.push(best);
  });
  return placed;
}

function Dimension({ p }: { p: PlacedDimension }) {
  const { label } = p;
  return (
    <g className="d-dim" data-dashed={p.d.dashed}>
      <path className="d-line" d={p.path} />
      <rect className="d-bg" x={label.x} y={label.y} width={label.w} height={label.h} />
      <text className="d-text" x={p.anchor === 'start' ? label.x + 5 : label.x + label.w - 5} y={label.y + 11} textAnchor={p.anchor}>
        {labelText(p.d, p.keyOnly)}
      </text>
    </g>
  );
}

export interface Lit {
  nodes: Set<string>;
  edges: Set<string>;
}

/** True once the element has been on screen; the line draw runs then, once. */
function useSeenOnce<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -15% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return { ref, seen };
}

export function BlueprintDrawing({
  spec,
  lit,
  selected,
  onSelect,
  dims = [],
}: {
  spec: ArchitectureSpec;
  lit: Lit;
  selected: string | null;
  onSelect: (id: string) => void;
  dims?: DrawnDimension[];
}) {
  const seen = useSeenOnce<HTMLDivElement>();
  const reduced = usePrefersReducedMotion();
  return (
    <ArchitectureFigure
      spec={spec}
      theme="blueprint"
      lit={lit}
      selected={selected}
      onSelect={onSelect}
      drawLines
      className="a-diagram"
      frameRef={seen.ref}
      label={`${spec.title}. ${spec.nodes.length} components and ${spec.edges.length} connections, listed below the drawing.`}
      description=""
      svgProps={{ 'data-drawn': seen.seen || reduced }}
      // Room below the last row for dimension lines.
      extraHeight={dims.length ? 24 : 0}
      overlay={(layout, height) =>
        placeDimensions(dims, layout, height).map((p) => <Dimension key={p.d.key} p={p} />)
      }
    />
  );
}

export interface StepRef {
  flow: number;
  step: number;
}

/** Steps through a system's flows; the same step drives the drawing and the 3D model. */
export function FlowStepper({
  spec,
  at,
  onChange,
}: {
  spec: ArchitectureSpec;
  at: StepRef | null;
  onChange: (at: StepRef | null) => void;
}) {
  if (!spec.flows.length) return null;
  const flowIndex = at?.flow ?? 0;
  const flow = spec.flows[flowIndex];
  const step = at ? flow.steps[at.step] : null;
  const go = (i: number) => onChange({ flow: flowIndex, step: Math.max(0, Math.min(flow.steps.length - 1, i)) });

  return (
    <div className="a-flows" data-active={Boolean(step)}>
      <h3 className="a-block-h" id={`flows-${spec.id}`}>
        Flows
      </h3>
      <div className="a-flow-tabs" role="group" aria-labelledby={`flows-${spec.id}`}>
        {spec.flows.map((f, i) => (
          <button
            key={f.id}
            type="button"
            className="a-btn a-btn-small"
            aria-pressed={at?.flow === i}
            onClick={() => onChange(at?.flow === i ? null : { flow: i, step: 0 })}
          >
            {f.title}
          </button>
        ))}
      </div>
      <div className="a-step" aria-live="polite">
        {step ? (
          <>
            <span className="a-step-count a-mono">
              {String((at?.step ?? 0) + 1).padStart(2, '0')} / {String(flow.steps.length).padStart(2, '0')}
            </span>
            <p className="a-step-title">{step.title}</p>
            <p className="a-step-text">{step.text}</p>
          </>
        ) : (
          <p className="a-step-text" style={{ gridColumn: '1 / -1' }}>
            Pick a flow to walk through it one step at a time. Each step lights the parts of the drawing it uses.
          </p>
        )}
      </div>
      {at && (
        <div className="a-step-controls">
          <button type="button" className="a-btn a-btn-small" onClick={() => go(at.step - 1)} disabled={at.step === 0}>
            <Icon name="prev" />
            Previous
          </button>
          <button type="button" className="a-btn a-btn-small" onClick={() => go(at.step + 1)} disabled={at.step === flow.steps.length - 1}>
            Next
            <Icon name="next" />
          </button>
          <button type="button" className="a-btn a-btn-small" onClick={() => onChange(null)}>
            Clear
          </button>
          <span className="a-pips" aria-hidden="true">
            {flow.steps.map((s, i) => (
              <span key={s.id} data-on={i <= at.step} />
            ))}
          </span>
        </div>
      )}
    </div>
  );
}
