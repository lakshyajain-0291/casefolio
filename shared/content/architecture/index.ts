import type { ArchitectureSpec } from 'archwalk';

/**
 * Diagram specs come from the content directory (content/diagrams/*.ts, or
 * the one VITE_CONTENT selects): every exported ArchitectureSpec is picked up,
 * so editions never list system ids themselves. Each spec renders in
 * production only once it is `confirmed`.
 */
const modules = import.meta.glob<Record<string, unknown>>('@content/diagrams/*.ts', { eager: true });

const isSpec = (v: unknown): v is ArchitectureSpec =>
  Boolean(v && typeof v === 'object' && 'id' in v && 'nodes' in v && 'flows' in v);

export const DIAGRAMS: ArchitectureSpec[] = Object.values(modules).flatMap((m) => Object.values(m).filter(isSpec));
