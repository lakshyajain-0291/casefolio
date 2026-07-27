/**
 * The checks behind `pnpm validate` (scripts/validate-content.ts): portfolio.json
 * against the schema, github.json, metric and project sources, diagram ids, and
 * each diagram spec. Returns one readable line per problem.
 */
import type { ArchitectureSpec } from 'archwalk';
import { validateSpec } from 'archwalk';
import { githubSchema, portfolioFileSchema } from './schema';

type Issue = string;

const pathOf = (p: readonly PropertyKey[]) => p.map((k) => (typeof k === 'number' ? `[${k}]` : `.${String(k)}`)).join('').replace(/^\./, '') || '(root)';

export function validateContent(portfolioText: string, githubText: string | null, diagrams: ArchitectureSpec[]): Issue[] {
  const issues: Issue[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(portfolioText);
  } catch (e) {
    return [`portfolio.json: not valid JSON: ${(e as Error).message}`];
  }
  const parsed = portfolioFileSchema.safeParse(raw);
  if (!parsed.success) {
    for (const i of parsed.error.issues) issues.push(`portfolio.json ${pathOf(i.path)}: ${i.message}`);
    return issues;
  }
  const json = parsed.data;

  if (githubText !== null) {
    try {
      const g = githubSchema.safeParse(JSON.parse(githubText));
      if (!g.success) for (const i of g.error.issues) issues.push(`github.json ${pathOf(i.path)}: ${i.message}`);
    } catch (e) {
      issues.push(`github.json: not valid JSON: ${(e as Error).message}`);
    }
  } else if (!json.github) {
    issues.push('portfolio.json github: missing, and there is no github.json (run scripts/sync-github.mjs or add the block)');
  }

  const sources = new Set(Object.keys(json.sources));
  const diagramIds = new Set(diagrams.map((d) => d.id));
  const seen = { slug: new Set<string>(), metric: new Set<string>() };

  json.projects.forEach((p, i) => {
    const at = `portfolio.json projects[${i}] (${p.slug})`;
    if (seen.slug.has(p.slug)) issues.push(`${at}: slug "${p.slug}" is used twice`);
    seen.slug.add(p.slug);
    if (p.diagram && !diagramIds.has(p.diagram)) {
      issues.push(`${at}.diagram: no diagram "${p.diagram}" in diagrams/ (have: ${[...diagramIds].join(', ') || 'none'})`);
    }
    if (p.tier === 'system' && !p.diagram) issues.push(`${at}.tier: "system" projects need a diagram`);
    p.sources?.forEach((s, k) => sources.has(s) || issues.push(`${at}.sources[${k}]: unknown source "${s}"`));
    p.metrics?.forEach((m, k) => {
      if (seen.metric.has(m.id)) issues.push(`${at}.metrics[${k}]: metric id "${m.id}" is used twice`);
      seen.metric.add(m.id);
      if (!sources.has(m.source)) issues.push(`${at}.metrics[${k}].source: unknown source "${m.source}" (add it to sources)`);
    });
  });

  for (const d of diagrams) {
    for (const i of validateSpec(d).issues) issues.push(`diagrams/${d.id} ${i.path}: ${i.message}`);
    const cited = [d, ...d.nodes, ...d.edges].flatMap((x) => {
      const meta = (x.meta ?? {}) as { source?: unknown; sources?: unknown };
      return [meta.source, ...(Array.isArray(meta.sources) ? meta.sources : [])].filter((s): s is string => typeof s === 'string');
    });
    for (const s of new Set(cited)) if (!sources.has(s)) issues.push(`diagrams/${d.id}: cites unknown source "${s}"`);
  }
  return issues;
}

