/**
 * Writes schema/portfolio.schema.json from the zod schema in shared/content/schema.ts,
 * for editor autocomplete ("$schema" in portfolio.json). `--check` fails when it is stale.
 *
 *   pnpm schema           # write
 *   pnpm schema --check   # CI
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { portfolioFileSchema } from '../shared/content/schema';

const target = path.resolve(__dirname, '../schema/portfolio.schema.json');
const schema = z.toJSONSchema(portfolioFileSchema, { target: 'draft-7', io: 'input' });
const json = `${JSON.stringify({ ...schema, title: 'casefolio portfolio.json (schema version 2)' }, null, 2)}\n`;

if (process.argv.includes('--check')) {
  if (!existsSync(target) || readFileSync(target, 'utf8') !== json) {
    console.error('schema/portfolio.schema.json is out of date: run pnpm schema');
    process.exit(1);
  }
  console.log('schema/portfolio.schema.json is up to date');
} else {
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, json);
  console.log('wrote schema/portfolio.schema.json');
}
