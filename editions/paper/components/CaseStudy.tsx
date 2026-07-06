import { useState } from 'react';
import { PROFILE, type ArchitectureSpec, type CaseStudy as Study, type Link, type Metric, type MetricKind } from '../../../shared/content';
import { useDiagramSelection } from '../../../shared/content/diagram/hooks';
import { Cite } from '../refs';
import { ArchitectureFigure, FlowWalkthrough, Parts } from './Diagram';
import { projectHref, type Navigate } from '../route';

const KIND_TEXT: Record<MetricKind, string> = {
  measured: 'measured',
  target: 'target',
  projected: 'projected',
  'self-reported': 'self-reported',
  count: 'count',
};

export function LinkList({ links }: { links: Link[] }) {
  if (!links.length) return null;
  return (
    <ul className="p-links">
      {links.map((l) => (
        <li key={l.url}>
          <a href={l.url} target={l.url.startsWith('/') ? undefined : '_blank'} rel="noreferrer">
            {l.kind === 'repo' ? 'Repository' : l.kind === 'demo' ? 'Demo' : l.kind === 'store' ? 'Play Store' : l.label}
          </a>
          {l.status === 'unchecked' && <span className="p-note"> (not verified)</span>}
        </li>
      ))}
    </ul>
  );
}

function EvidenceTable({ study, table }: { study: Study; table: number }) {
  if (!study.outcomes.length) return null;
  return (
    <div className="p-table-wrap p-wide">
      <table className="p-table p-stack">
        <caption className="p-caption">
          <strong>Table {table}.</strong> Evidence for {study.title}.
        </caption>
        <thead>
          <tr>
            <th scope="col" className="p-num-cell">Value</th>
            <th scope="col">Measure</th>
            <th scope="col">Kind</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {study.outcomes.map((m) => (
            <tr key={m.id}>
              <td className="p-num-cell">
                {m.value}
                {m.unit && ` ${m.unit}`}
              </td>
              <td>
                {m.label}
                {m.method && <div className="p-note">{m.method}</div>}
              </td>
              <td data-label="Kind">
                <span className="p-kind" data-kind={m.kind}>
                  {KIND_TEXT[m.kind]}
                </span>
              </td>
              <td data-label="Source">
                <Cite ids={[m.source]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Two numbers to carry on the home page: the first measured or counted ones. */
function headline(study: Study): Metric[] {
  const rank = (m: Metric) => (m.kind === 'measured' || m.kind === 'count' ? 0 : m.kind === 'self-reported' ? 1 : 2);
  return [...study.outcomes].sort((a, b) => rank(a) - rank(b)).slice(0, 2);
}

/**
 * Selected work on the home page: one line per project. Each project's
 * architecture is drawn plainly, with no flow and no motion: beside the list on
 * wide screens (it follows the row the reader hovers or focuses), and behind a
 * "Show architecture" toggle in the row on narrow ones. The full story lives on
 * the case-study page.
 */
export function WorkIndex({
  studies,
  diagrams,
  navigate,
}: {
  studies: Study[];
  diagrams: Record<string, ArchitectureSpec>;
  navigate: Navigate;
}) {
  const specOf = (s: Study) => (s.diagramId ? diagrams[s.diagramId] : undefined);
  const [active, setActive] = useState(studies.find(specOf)?.slug ?? null);
  const shown = studies.find((s) => s.slug === active && specOf(s));
  const spec = shown && specOf(shown);

  return (
    <div className="p-index p-wide">
      <ol className="p-index-list">
        {studies.map((s) => {
          const fact = headline(s)[0];
          const href = projectHref(s.slug);
          const own = specOf(s);
          return (
            <li
              key={s.slug}
              id={`w-${s.slug}`}
              className="p-row"
              data-active={shown?.slug === s.slug}
              onPointerEnter={() => own && setActive(s.slug)}
              onFocus={() => own && setActive(s.slug)}
            >
              <a className="p-row-link" href={href} onClick={(e) => navigate(e, s.slug)} aria-describedby={`w-${s.slug}-d`}>
                <span className="p-row-title" style={{ viewTransitionName: `case-${s.slug}` }}>
                  {s.title}
                </span>
                <span className="p-row-meta">{[s.role, s.period].filter(Boolean).join(' · ')}</span>
              </a>
              <p className="p-row-line" id={`w-${s.slug}-d`}>
                {s.tagline}
                {fact && (
                  <span className="p-row-fact">
                    {' '}
                    <span className="p-fact-v">
                      {fact.value}
                      {fact.unit && ` ${fact.unit}`}
                    </span>{' '}
                    {fact.label} <span className="p-kind-inline">({KIND_TEXT[fact.kind]})</span>
                  </span>
                )}
              </p>
              <span className="p-row-go" aria-hidden="true">
                Case study →
              </span>
              {own && <RowArchitecture spec={own} />}
            </li>
          );
        })}
      </ol>
      <div className="p-index-figure" aria-live="off">
        {spec && (
          <div key={spec.id} className="p-fade">
            <ArchitectureFigure spec={spec} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Narrow screens have no hover: the drawing opens inside the row, on request. */
function RowArchitecture({ spec }: { spec: ArchitectureSpec }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="p-row-arch" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{open ? 'Hide' : 'Show'} architecture</summary>
      {open && <ArchitectureFigure spec={spec} />}
    </details>
  );
}

/** The next case study, so a reader can keep going without returning home. */
export function NextProject({ next, navigate }: { next?: Study; navigate: Navigate }) {
  if (!next) return null;
  return (
    <p className="p-next">
      <span className="p-note">Next case study</span>
      <a href={projectHref(next.slug)} onClick={(e) => navigate(e, next.slug)}>
        {next.title}
        <span aria-hidden="true"> →</span>
      </a>
    </p>
  );
}

/** The full case study, on its own page. */
export function ProjectPage({
  study,
  diagram,
  goHome,
}: {
  study: Study;
  diagram?: ArchitectureSpec;
  goHome: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const repo = study.repoFacts;
  return (
    <article className="p-case-page" aria-labelledby="case-title">
      <p className="p-back">
        <a href="./" onClick={goHome}>
          <span aria-hidden="true">← </span>{PROFILE.name}, portfolio
        </a>
      </p>
      <header className="p-case-head">
        <h1 className="p-title p-case-title" id="case-title" style={{ viewTransitionName: `case-${study.slug}` }}>
          {study.title}
        </h1>
        <p className="p-lede">{study.summary}</p>
        <dl className="p-case-meta">
          <div>
            <dt>Role</dt>
            <dd>{study.role}</dd>
          </div>
          {study.context && (
            <div>
              <dt>Context</dt>
              <dd>{study.context}</dd>
            </div>
          )}
          {study.period && (
            <div>
              <dt>Period</dt>
              <dd>{study.period}</dd>
            </div>
          )}
          <div>
            <dt>Stack</dt>
            <dd>{study.stack.join(', ')}</dd>
          </div>
          {repo && repo.stars + repo.forks > 0 && (
            <div>
              <dt>Repository</dt>
              <dd>
                {repo.stars} stars, {repo.forks} forks
              </dd>
            </div>
          )}
          <div>
            <dt>Sources</dt>
            <dd>
              <Cite ids={study.sources} />
            </dd>
          </div>
        </dl>
        <LinkList links={study.links} />
      </header>

      <section className="p-section" aria-labelledby="problem-h">
        <h2 className="p-h2" id="problem-h">
          <span className="p-num">1</span>
          <span>Problem</span>
        </h2>
        <p className="p-measure">{study.problem}</p>
      </section>

      <section className="p-section" aria-labelledby="approach-h">
        <h2 className="p-h2" id="approach-h">
          <span className="p-num">2</span>
          <span>How it works</span>
        </h2>
        <ul className="p-list p-measure">
          {study.approach.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </section>

      {diagram && <SystemSection spec={diagram} />}

      {study.outcomes.length > 0 && (
        <section className="p-section" aria-labelledby="evidence-h">
          <h2 className="p-h2" id="evidence-h">
            <span className="p-num">{diagram ? 4 : 3}</span>
            <span>Evidence</span>
          </h2>
          <EvidenceTable study={study} table={1} />
        </section>
      )}
    </article>
  );
}

function SystemSection({ spec }: { spec: ArchitectureSpec }) {
  const selection = useDiagramSelection(spec);
  return (
    <section className="p-section" aria-labelledby="system-h">
      <h2 className="p-h2" id="system-h">
        <span className="p-num">3</span>
        <span>The system</span>
      </h2>
      <p className="p-measure p-note-lead">
        Pick a flow and step through it: each step lights only the parts it uses. Select a component in the drawing to trace its connections.
      </p>
      <FlowWalkthrough spec={spec} figure={1} selection={selection} />
      <details className="p-more p-wide">
        <summary>
          All {spec.nodes.length} components and {spec.edges.length} connections
        </summary>
        <Parts spec={spec} selection={selection} />
      </details>
    </section>
  );
}
