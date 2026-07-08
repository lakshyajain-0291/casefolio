import type { ArchitectureSpec } from 'archwalk';

/** The demo persona's system: a cache-first URL shortener (fictional). */
export const URL_SHORTENER: ArchitectureSpec = {
  id: 'url-shortener',
  title: 'Shortly: a cache-first URL shortener',
  caption:
    'Redirects are answered from Redis when possible and fall back to Postgres. Clicks are counted asynchronously, so analytics never slow a redirect down.',
  groups: [{ id: 'data', label: 'Data' }],
  nodes: [
    { id: 'browser', label: 'Browser', kind: 'client', tier: 0, lane: 1, description: 'Follows a short link or creates one.', meta: { source: 'readme' } },
    { id: 'api', label: 'API (Go)', kind: 'service', tier: 1, lane: 1, description: 'Creates links and answers redirects.', meta: { source: 'readme' } },
    { id: 'redis', label: 'Redis', kind: 'store', tier: 2, lane: 0, group: 'data', description: 'Hot redirect cache: code to URL.', meta: { source: 'readme' } },
    { id: 'postgres', label: 'Postgres', kind: 'store', tier: 2, lane: 1, group: 'data', description: 'Every link and its click count.', meta: { source: 'readme' } },
    { id: 'queue', label: 'NATS', kind: 'queue', tier: 2, lane: 2, description: 'Click events, one per redirect.', meta: { source: 'readme' } },
    { id: 'worker', label: 'Click worker', kind: 'worker', tier: 3, lane: 2, description: 'Batches click counts into Postgres.', meta: { source: 'readme' } },
  ],
  edges: [
    { id: 'e-req', from: 'browser', to: 'api', label: 'GET /:code', protocol: 'HTTP', sync: true, meta: { source: 'readme' } },
    { id: 'e-cache', from: 'api', to: 'redis', label: 'lookup', sync: true, meta: { source: 'readme' } },
    { id: 'e-db', from: 'api', to: 'postgres', label: 'miss: read, then fill cache', sync: true, meta: { source: 'readme' } },
    { id: 'e-pub', from: 'api', to: 'queue', label: 'click event', sync: false, meta: { source: 'readme' } },
    { id: 'e-sub', from: 'queue', to: 'worker', label: 'consume', sync: false, meta: { source: 'readme' } },
    { id: 'e-count', from: 'worker', to: 'postgres', label: 'batch update counts', sync: false, meta: { source: 'readme' } },
  ],
  flows: [
    {
      id: 'redirect',
      title: 'Follow a short link',
      steps: [
        { id: 'r1', title: 'Request', text: 'The browser asks the API for /:code.', nodes: ['browser', 'api'], edges: ['e-req'] },
        { id: 'r2', title: 'Cache', text: 'The API looks the code up in Redis; most requests end here.', nodes: ['api', 'redis'], edges: ['e-cache'] },
        { id: 'r3', title: 'Fallback', text: 'On a miss it reads Postgres and fills the cache for next time.', nodes: ['api', 'postgres'], edges: ['e-db'] },
        { id: 'r4', title: 'Count', text: 'It publishes a click event and answers with a redirect at once.', nodes: ['api', 'queue'], edges: ['e-pub'] },
        { id: 'r5', title: 'Store', text: 'The worker batches clicks into Postgres in the background.', nodes: ['queue', 'worker', 'postgres'], edges: ['e-sub', 'e-count'] },
      ],
    },
  ],
  meta: { sources: ['readme'], confirmed: true },
};
