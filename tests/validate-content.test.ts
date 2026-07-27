import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { URL_SHORTENER } from '../content/example/diagrams/url-shortener';
import { validateContent } from '../shared/content/validateContent';

const demoText = readFileSync(resolve(__dirname, '../content/example/portfolio.json'), 'utf8');
const demo = () => JSON.parse(demoText);
const check = (json: unknown, github: string | null = null, diagrams = [URL_SHORTENER]) => validateContent(JSON.stringify(json), github, diagrams);

describe('validateContent', () => {
  it('passes the demo persona', () => expect(check(demo())).toEqual([]));

  it('names a missing metric source in one line', () => {
    const d = demo();
    d.projects[0].metrics[0].source = 'nowhere';
    expect(check(d)).toEqual([`portfolio.json projects[0] (${d.projects[0].slug}).metrics[0].source: unknown source "nowhere" (add it to sources)`]);
  });

  it('reports schema errors with their JSON path', () => {
    const d = demo();
    d.profile.graduationYear = 'soon';
    delete d.skills;
    const issues = check(d);
    expect(issues).toContain('portfolio.json profile.graduationYear: Invalid input: expected number, received string');
    expect(issues.some((i) => i.startsWith('portfolio.json skills:'))).toBe(true);
  });

  it('finds unknown diagrams, invalid specs and uncited sources', () => {
    const d = demo();
    const sys = d.projects.findIndex((p: { diagram?: string }) => p.diagram);
    d.projects[sys].diagram = 'missing';
    const broken = { ...URL_SHORTENER, edges: [...URL_SHORTENER.edges, { id: 'x', from: 'api', to: 'ghost', meta: { source: 'invented' } }] };
    const issues = check(d, null, [broken]);
    expect(issues.some((i) => i.includes('.diagram: no diagram "missing"'))).toBe(true);
    expect(issues.some((i) => i.startsWith('diagrams/url-shortener edges[6].to:'))).toBe(true);
    expect(issues).toContain('diagrams/url-shortener: cites unknown source "invented"');
  });

  it('accepts github.json in place of the github block, and checks it', () => {
    const { github, ...rest } = demo();
    expect(check(rest, JSON.stringify(github))).toEqual([]);
    expect(check(rest)).toEqual([expect.stringContaining('github: missing')]);
    expect(check(rest, '{"stats": 1, "repositories": []}')).toEqual([expect.stringMatching(/^github\.json stats:/)]);
    expect(check(rest, '{')).toEqual([expect.stringMatching(/^github\.json: not valid JSON/)]);
  });

  it('rejects invalid JSON without throwing', () => expect(validateContent('{', null, [])).toEqual([expect.stringMatching(/^portfolio\.json: not valid JSON/)]));
});
