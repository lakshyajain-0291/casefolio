import { dashRange } from '../../../shared/format';
import { PROFILE } from '../../../shared/content/curated/profile';
import { withoutInstitution } from '../../../shared/content/institution';
import type { ReactNode } from 'react';
import type { PortfolioContent } from '../../../shared/content';
import { formatCompact } from '../../../shared/github/githubDataset';
import type { Reference } from '../refs';
import { Cite, useHasRef } from '../refs';
import { LinkList } from './CaseStudy';

export function Section({ id, number, title, children }: { id: string; number?: string; title: string; children: ReactNode }) {
  return (
    <section className="p-section" id={id} aria-labelledby={`${id}-h`} data-section>
      <h2 className="p-h2" id={`${id}-h`}>
        {number && <span className="p-num">{number}</span>}
        <span>{title}</span>
      </h2>
      {children}
    </section>
  );
}

const period = (p: { start: string; end: string }) => (p.start ? `${p.start} – ${p.end}` : '');

export function Experience({ roles }: { roles: PortfolioContent['experience'] }) {
  const fromResume = useHasRef('resume');
  return (
    <>
      {fromResume && (
        <p className="p-note">
          Figures in this section are self-reported, computed and simulated on systems and taken from the one-page resume
          <Cite ids={['resume']} />; costs marked projected are estimates, not measured savings.
        </p>
      )}
      {roles.map((r) => (
        <div className="p-entry" key={`${r.org}-${r.title}`}>
          <div className="p-entry-head">
            <h3>{r.title}</h3>
            <span className="p-mono">{period(r.period)}</span>
          </div>
          <p className="p-org">
            {r.org}
            {r.location && `, ${r.location}`}
          </p>
          <ul className="p-list">
            {r.points.slice(0, 1).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          {r.points.length > 1 && (
            <details className="p-more">
              <summary>{r.points.length - 1} more</summary>
              <ul className="p-list">
                {r.points.slice(1).map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </details>
          )}
          <LinkList links={r.links} />
        </div>
      ))}
    </>
  );
}

const OTHER_SHOWN = 4;

function OtherRow({ p }: { p: PortfolioContent['otherProjects'][number] }) {
  const link = p.links.find((l) => l.kind === 'demo') ?? p.links[0];
  return (
    <li className="p-line">
      <strong className="p-line-title">
        {link ? (
          <a href={link.url} target="_blank" rel="noreferrer">
            {p.title}
          </a>
        ) : (
          p.title
        )}
      </strong>
      <span className="p-line-text">
        {p.summary}
        {p.status === 'offline' && <span className="p-offline"> No longer online.</span>}
      </span>
      <span className="p-tags">{p.stack.slice(0, 4).join(', ')}</span>
    </li>
  );
}

export function OtherProjects({ projects }: { projects: PortfolioContent['otherProjects'] }) {
  const rest = projects.slice(OTHER_SHOWN);
  const fromResume = useHasRef('resume');
  return (
    <>
      <ul className="p-lines">
        {projects.slice(0, OTHER_SHOWN).map((p) => (
          <OtherRow key={p.slug} p={p} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="p-more">
          <summary>{rest.length} more projects</summary>
          <ul className="p-lines">
            {rest.map((p) => (
              <OtherRow key={p.slug} p={p} />
            ))}
          </ul>
        </details>
      )}
      {fromResume && (
        <p className="p-note">
          Figures are self-reported, from the resume
          <Cite ids={['resume']} />.
        </p>
      )}
    </>
  );
}

const AWARDS_SHOWN = 3;

export function Recognition({ recognition }: { recognition: PortfolioContent['recognition'] }) {
  const { awards, leadership } = recognition;
  const leadItem = (l: (typeof leadership)[number]) => (
    <li key={`${l.org}-${l.role}`}>
      <strong style={{ fontWeight: 600 }}>{l.role}</strong>, {withoutInstitution(l.org)}{' '}
      <span className="p-mono p-note">{dashRange(l.period)}</span>
    </li>
  );
  const fromResume = useHasRef('resume');
  return (
    <>
      <ul className="p-list">
        {awards.slice(0, AWARDS_SHOWN).map((a) => (
          <li key={a}>{a}.</li>
        ))}
      </ul>
      {leadership.length > 0 && (
        <>
          <p className="p-runin" style={{ margin: '1rem 0 0.35rem' }}>
            Leadership at {PROFILE.institution}
          </p>
          <ul className="p-list">{leadership.slice(0, 3).map(leadItem)}</ul>
        </>
      )}
      {awards.length + leadership.length > AWARDS_SHOWN + 3 && (
        <details className="p-more">
          <summary>{Math.max(0, awards.length - AWARDS_SHOWN) + Math.max(0, leadership.length - 3)} more</summary>
          <ul className="p-list">
            {awards.slice(AWARDS_SHOWN).map((a) => (
              <li key={a}>{a}.</li>
            ))}
            {leadership.slice(3).map(leadItem)}
          </ul>
        </details>
      )}
      {fromResume && (
        <p className="p-note">
          As listed on the resume
          <Cite ids={['resume']} />.
        </p>
      )}
    </>
  );
}

export function CodeRecord({ code, figure, table }: { code: PortfolioContent['code']; figure: number; table: number }) {
  const { dataset, contributions } = code;
  const repos = dataset.repos.slice(0, 8);
  const max = Math.max(1, ...repos.map((r) => r.commits));
  return (
    <>
      <p>
        {dataset.totals.repos} public repositories with {dataset.totals.stars} stars and {dataset.totals.forks} forks.
        {contributions &&
          ` ${contributions.total.toLocaleString('en')} GitHub contributions since ${contributions.since}, ${contributions.commits.toLocaleString('en')} of them commits (as of ${contributions.asOf}).`}
      </p>
      <figure className="p-figure">
        <div className="p-figure-frame">
          <ul className="p-bars" aria-label="Commits per repository">
            {repos.map((r) => (
              <li key={r.name}>
                <a href={r.url} target="_blank" rel="noreferrer">
                  {r.name}
                </a>
                <span className="p-bar" style={{ width: `${(r.commits / max) * 100}%` }} aria-hidden="true" />
                <span className="p-num-cell">{formatCompact(r.commits)}</span>
              </li>
            ))}
          </ul>
        </div>
        <figcaption className="p-figcaption">
          <strong>Figure {figure}.</strong> Commits per repository for the featured repositories, all contributors included.
        </figcaption>
      </figure>
      <div className="p-table-wrap">
        <table className="p-table">
          <caption className="p-caption">
            <strong>Table {table}.</strong> Primary language of the featured repositories, by repository count.
          </caption>
          <thead>
            <tr>
              <th scope="col">Language</th>
              <th scope="col" className="p-num-cell">
                Repositories
              </th>
              <th scope="col" className="p-num-cell">
                Share
              </th>
            </tr>
          </thead>
          <tbody>
            {dataset.languages.map((l) => (
              <tr key={l.name}>
                <td>{l.name}</td>
                <td className="p-num-cell">{l.repoCount}</td>
                <td className="p-num-cell">{l.percent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dataset.profileUrl && (
        <p className="p-links">
          <a href={dataset.profileUrl} target="_blank" rel="noreferrer">
            GitHub profile
          </a>
        </p>
      )}
    </>
  );
}

const GRADE_ORDER = ['A*', 'A', 'A-', 'B', 'B-', 'C', 'C-', 'D'];

/** "1 A*, 9 A, 5 A-, 1 B in 16 courses", counted from the course list, highest grades first. */
function gradeLine(courses: PortfolioContent['education'][number]['courses']) {
  const counts = new Map<string, number>();
  courses.forEach((c) => c.grade && counts.set(c.grade, (counts.get(c.grade) ?? 0) + 1));
  const rank = (g: string) => (GRADE_ORDER.includes(g) ? GRADE_ORDER.indexOf(g) : GRADE_ORDER.length);
  const parts = [...counts].sort(([x], [y]) => rank(x) - rank(y)).map(([g, n]) => `${n} ${g}`);
  const semesters = new Set(courses.map((c) => c.semester).filter(Boolean)).size;
  return `${parts.join(', ')} in ${courses.length} courses${semesters ? ` across ${semesters} semesters` : ''}`;
}

export function Education({ education }: { education: PortfolioContent['education'] }) {
  const [degree, ...schools] = education;
  const bySemester = degree?.courses.some((c) => c.semester);
  return (
    <>
      {degree && (
        <div className="p-entry">
          <div className="p-entry-head">
            <h3>{degree.institution}</h3>
            <span className="p-mono">{dashRange(degree.period)}</span>
          </div>
          <p className="p-org">{degree.degree}</p>
          <dl className="p-stats">
            {degree.grade && (
              <div>
                <dt>CGPA</dt>
                <dd className="p-mono">{degree.grade}</dd>
              </div>
            )}
            {degree.rank && (
              <div>
                <dt>Department rank</dt>
                <dd className="p-mono">{degree.rank}</dd>
              </div>
            )}
          </dl>
          {degree.courses.length > 0 && (
            <details className="p-more">
              <summary>{gradeLine(degree.courses)}</summary>
              <div className="p-table-wrap">
                <table className="p-table">
                  <caption className="p-caption">{bySemester ? 'Courses by semester.' : 'Selected courses.'}</caption>
                  <thead>
                    <tr>
                      {bySemester && (
                        <th scope="col" className="p-num-cell">
                          Sem.
                        </th>
                      )}
                      <th scope="col">Course</th>
                      <th scope="col" className="p-num-cell">
                        Grade
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...degree.courses]
                      .sort((x, y) => (x.semester ?? 0) - (y.semester ?? 0))
                      .map((c) => (
                        <tr key={c.name}>
                          {bySemester && <td className="p-num-cell">{c.semester ?? ''}</td>}
                          <td>{c.name}</td>
                          <td className="p-num-cell">{c.grade ?? ''}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>
      )}
      {schools.map((s) => (
        <p key={s.institution} style={{ margin: '0 0 0.4rem' }}>
          {s.degree}, {s.institution}
          {s.grade && `, ${s.grade}`} <span className="p-mono">({dashRange(s.period)})</span>
        </p>
      ))}
    </>
  );
}

export function Skills({ skills }: { skills: PortfolioContent['skills'] }) {
  return (
    <dl style={{ margin: 0 }}>
      {skills.slice(0, 4).map((g) => (
        <div key={g.name} style={{ marginBottom: '0.75rem' }}>
          <dt className="p-runin">{g.name}</dt>
          <dd style={{ margin: 0 }}>{g.items.join(', ')}</dd>
        </div>
      ))}
    </dl>
  );
}

export function References({ refs }: { refs: Reference[] }) {
  return (
    <ol className="p-refs">
      {refs.map((r) => (
        <li key={r.source.id} id={`ref-${r.n}`}>
          <span className="p-num">[{r.n}]</span>
          <span>
            {r.source.label}.{' '}
            {r.source.url && (
              <a href={r.source.url} target={r.source.url.startsWith('/') ? undefined : '_blank'} rel="noreferrer">
                {r.source.url.replace(/^https?:\/\//, '')}
              </a>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
