/**
 * Checks the content directory before a build: portfolio.json against the schema,
 * every metric's source, every diagram id, and each diagram spec. One line per
 * problem, exit code 1 if there are any. Runs as the site's prebuild step and in CI.
 *
 *   pnpm validate                         # content/
 *   VITE_CONTENT=example pnpm validate    # content/example/
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DIAGRAMS } from '../shared/content/architecture';
import { validateContent } from '../shared/content/validateContent';

const which = process.env.VITE_CONTENT && process.env.VITE_CONTENT !== 'default' ? process.env.VITE_CONTENT : '.';
const dir = path.resolve(__dirname, '../content', which);
const file = path.join(dir, 'portfolio.json');
const githubFile = path.join(dir, 'github.json');
if (!existsSync(file)) {
  console.error(`validate: ${path.relative(process.cwd(), file)} not found`);
  process.exit(1);
}
const issues = validateContent(readFileSync(file, 'utf8'), existsSync(githubFile) ? readFileSync(githubFile, 'utf8') : null, DIAGRAMS);
const label = path.relative(path.resolve(__dirname, '..'), dir) || 'content';
if (issues.length) {
  console.error(issues.map((i) => `validate: ${label}/${i}`).join('\n'));
  console.error(`${issues.length} problem${issues.length === 1 ? '' : 's'} in ${label}/`);
  process.exit(1);
}
console.log(`${label}/: valid (${DIAGRAMS.length} diagram${DIAGRAMS.length === 1 ? '' : 's'})`);
