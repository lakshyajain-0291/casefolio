import type { ArchitectureSpec } from 'archwalk';

/**
 * The portfolio keeps two fields in a spec's free-form `meta`: `sources`
 * (ids into portfolio.json's sources, listed as references) and `confirmed`
 * (the owner reviewed the drawing; unconfirmed specs show only in dev).
 */
export const diagramSources = (d: ArchitectureSpec): string[] =>
  Array.isArray(d.meta?.sources) ? (d.meta.sources as unknown[]).filter((s): s is string => typeof s === 'string') : [];

export const diagramConfirmed = (d: ArchitectureSpec): boolean => d.meta?.confirmed === true;
