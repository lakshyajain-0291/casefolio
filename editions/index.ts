import type { ComponentType } from 'react';

/**
 * Every edition of the site. `?template=<id or alias>` (or VITE_TEMPLATE_NUMBER)
 * picks one; the numeric aliases are the original template numbers, so old
 * links keep working.
 */
export interface Edition {
  id: string;
  /** Other values of ?template= that open this edition. */
  aliases: readonly string[];
  name: string;
  load: () => Promise<{ default: ComponentType }>;
  /** Fonts to preload while the edition's chunk downloads. */
  fonts: readonly string[];
  /** Uses WebGL on first paint. */
  heavy: boolean;
}

/** Public files resolve under the deploy's base path ("/" or "/<repo>/" on GitHub Pages). */
const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

const CITY_FONTS = [asset('fonts/t1/rajdhani-700-latin.woff2'), asset('fonts/t1/inter-latin-var.woff2')];

export const EDITIONS: readonly Edition[] = [
  { id: 'city-centred', aliases: ['0'], name: 'Repository City, centred', load: () => import('./city/App'), fonts: CITY_FONTS, heavy: true },
  { id: 'city', aliases: ['1'], name: 'Repository City', load: () => import('./city/App'), fonts: CITY_FONTS, heavy: true },
  { id: 'editorial', aliases: ['2'], name: 'Editorial', load: () => import('./editorial/App'), fonts: [], heavy: false },
  { id: 'terminal', aliases: ['3'], name: 'Terminal', load: () => import('./terminal/App'), fonts: [], heavy: false },
  {
    id: 'atlas',
    aliases: ['blueprint'],
    name: 'Blueprint',
    load: () => import('./atlas/App'),
    fonts: [asset('fonts/atlas/archivo-normal.woff2'), asset('fonts/atlas/martian-mono-normal.woff2')],
    heavy: false,
  },
  {
    id: 'paper',
    aliases: [],
    name: 'Systems Paper',
    load: () => import('./paper/App'),
    fonts: [asset('fonts/paper/source-serif-4-normal.woff2')],
    heavy: false,
  },
];

export const DEFAULT_EDITION_ID = 'paper';

/** The edition for an id or alias (case-insensitive), or undefined. */
export function findEdition(value: string | null | undefined): Edition | undefined {
  const v = value?.trim().toLowerCase();
  if (!v) return undefined;
  return EDITIONS.find((e) => e.id === v || e.aliases.includes(v));
}
