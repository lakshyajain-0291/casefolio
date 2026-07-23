// Types for tests that import the sync script.
export class SyncError extends Error {}
export interface SiteGithubConfig { username?: string; exclude?: string[]; pinned?: string[]; topic?: string }
export function readSiteConfig(contentDir: string): SiteGithubConfig;
export function resolveUsername(input: { arg?: string; env: Record<string, string | undefined>; config: SiteGithubConfig }): string;
export function fetchGitHub(input: { login: string; token: string; fetchImpl?: typeof fetch; now?: Date }): Promise<unknown>;
export function buildGithubJson(fetched: unknown, config?: SiteGithubConfig, now?: Date): Record<string, any>;
export function stableStringify(value: unknown): string;
export function main(argv?: string[], env?: Record<string, string | undefined>, fetchImpl?: typeof fetch): Promise<void>;
