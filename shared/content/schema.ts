/**
 * Shape of content/portfolio.json, schema version 2. This file is the one
 * source of truth for everything the site says: every edition reads it, the
 * Paper and Atlas directly (through build.ts) and the older editions through
 * legacy.ts. Architecture diagrams live in content/diagrams/ and are
 * referenced here by id.
 *
 * The zod schema below is used by `pnpm validate` and exported as
 * schema/portfolio.schema.json for editor autocomplete; the TypeScript types
 * are inferred from it. The site imports only the types, so zod never reaches
 * the browser.
 *
 * Editing rules
 * - Every number in a metric names its kind and a source id from `sources`.
 * - Set `verified: false` on anything not yet checked: it shows in development
 *   and is hidden in production.
 */
import { z } from 'zod';
import type { LinkKind, MetricKind, SourceKind } from './types';

const text = (description: string) => z.string().describe(description);

export const metricKinds = ['measured', 'target', 'projected', 'self-reported', 'count'] as const;
export const linkKinds = ['repo', 'demo', 'website', 'store', 'report', 'resume', 'profile'] as const;
export const sourceKinds = ['resume', 'cv', 'readme', 'report', 'code', 'repo-doc', 'github-api', 'owner', 'paper'] as const;

const verified = z.boolean().optional().describe('false: shown in development, hidden in production until checked.');

export const linkSchema = z.object({
  label: z.string(),
  url: z.string(),
  kind: z.enum(linkKinds),
  status: z.enum(['live', 'offline', 'unchecked']).optional().describe('Last result of a link check.'),
  checkedAt: z.string().optional(),
});

export const metricSchema = z.object({
  id: text('Unique id, used to mark the metric unverified.'),
  value: text('As printed, e.g. "40" or "<5".'),
  unit: z.string().optional(),
  label: z.string(),
  kind: z.enum(metricKinds).describe('What sort of number this is; every edition prints it.'),
  method: text('How it was measured.').optional(),
  source: text('An id in `sources`.'),
  verified,
});

export const profileSchema = z.object({
  name: z.string(),
  role: z.string(),
  institution: z.string(),
  graduationYear: z.number().int(),
  location: z.string(),
  about: text('First-person introduction, shown near the top of every edition.'),
  summary: text('One-sentence third-person summary, used in metadata and short spots.'),
  availability: z.string(),
  email: z.string(),
  collegeEmail: z.string().optional(),
  phone: z.string().optional(),
  resume: text('Path or URL of the resume; empty for none.'),
  links: z.object({
    github: z.string().optional(),
    linkedin: z.string().optional(),
    website: z.string().optional(),
    codeforces: z.string().optional(),
  }),
  contactForm: z
    .object({ url: z.string(), nameField: z.string(), emailField: z.string(), messageField: z.string() })
    .optional()
    .describe('Optional Google Form behind the contact form; without it the form is hidden.'),
});

export const experienceSchema = z.object({
  org: z.string(),
  title: z.string(),
  start: text('e.g. "May 2026".'),
  end: text('e.g. "Jul 2026" or "Present".'),
  location: z.string().optional(),
  points: z.array(z.string()),
  links: z.array(linkSchema),
});

export const projectSchema = z.object({
  slug: z.string(),
  title: z.string(),
  tier: z
    .enum(['system', 'supporting', 'other'])
    .describe('system: case study with an architecture diagram; supporting: case study without one; other: listed under Other projects.'),
  summary: text('One line: what it is.'),
  description: text('A short paragraph for project lists in the older editions.'),
  role: z.string().optional(),
  context: z.string().optional(),
  period: z.string().optional(),
  stack: z.array(z.string()),
  repo: text('owner/repo on GitHub, used to attach live repository facts.').optional(),
  links: z.array(linkSchema),
  status: z.literal('offline').optional(),
  featured: z.boolean().optional().describe('Shown in lists when true.'),
  tagline: text("One line for the home-page index; falls back to the summary's first sentence.").optional(),
  problem: z.string().optional(),
  approach: z.array(z.string()).optional(),
  metrics: z.array(metricSchema).optional(),
  diagram: text('Id of a diagram spec in content/diagrams/.').optional(),
  sources: z.array(z.string()).optional(),
  verified,
});

export const educationSchema = z.object({
  institution: z.string(),
  degree: z.string(),
  period: z.string(),
  grade: z.string().optional(),
  rank: text('Rank within the department, as the owner reports it.').optional(),
  courses: z.array(z.object({ name: z.string(), grade: z.string().optional(), semester: z.number().optional() })),
});

export const leadershipSchema = z.object({ role: z.string(), org: z.string(), period: z.string(), description: z.string().optional() });

export const skillsSchema = z.object({
  groups: z.array(z.object({ name: z.string(), items: z.array(z.string()) })),
  highlights: z.array(z.object({ name: z.string(), area: z.string(), evidence: z.string() })).describe('Skills with the work they were used in.'),
  tools: z.array(z.object({ name: z.string(), icon: z.string().optional() })).describe('Flat tool list with optional icon URLs (older editions).'),
});

export const sourceSchema = z.object({ label: z.string(), kind: z.enum(sourceKinds), url: z.string().optional() });

export const githubSchema = z
  .object({
    stats: z.object({
      totalPublicRepos: z.number().optional(),
      totalStars: z.number().optional(),
      totalForks: z.number().optional(),
      totalCommits: z.union([z.number(), z.string()]).optional(),
      totalContributions: z.number().optional(),
      contributionsAsOf: z.string().optional(),
      contributionsSince: z.number().optional(),
      featuredRepos: z.number().optional(),
    }),
    user: z.record(z.string(), z.unknown()).optional(),
    repositories: z.array(z.record(z.string(), z.unknown())),
    languageStats: z.unknown().optional(),
    contributions: z.array(z.unknown()).optional(),
    recentActivity: z.array(z.unknown()).optional(),
  })
  .describe('GitHub numbers. Usually generated into content/github.json by scripts/sync-github.mjs; anything written here wins.');

export const metaSchema = z
  .object({
    title: text('Page title (default: "<name>: <role>").').optional(),
    description: text('Search description (default: profile.summary).').optional(),
    socialDescription: text('Description for link previews (default: description).').optional(),
    url: text('Canonical site URL; also og:url.').optional(),
    image: text('Absolute URL of the 1200x630 link-preview image.').optional(),
    imageAlt: z.string().optional(),
  })
  .describe('Optional page metadata for the HTML <head>; every field has a fallback.');

/** portfolio.json as written: `github` may be left out when content/github.json exists. */
export const portfolioFileSchema = z.object({
  $schema: z.string().optional(),
  schemaVersion: z.literal(2),
  updated: text('Date of the last content review, YYYY-MM-DD.').regex(/^\d{4}-\d{2}-\d{2}$/),
  profile: profileSchema,
  experience: z.array(experienceSchema),
  projects: z.array(projectSchema),
  education: z.array(educationSchema),
  recognition: z.array(z.string()),
  leadership: z.array(leadershipSchema),
  skills: skillsSchema,
  sources: z.record(z.string(), sourceSchema).describe('Everything a metric can cite, by id.'),
  github: githubSchema.optional(),
  meta: metaSchema.optional(),
});

export type JsonLink = z.infer<typeof linkSchema>;
export type JsonMetric = z.infer<typeof metricSchema>;
export type JsonProfile = z.infer<typeof profileSchema>;
export type JsonExperience = z.infer<typeof experienceSchema>;
export type ProjectTier = JsonProject['tier'];
export type JsonProject = z.infer<typeof projectSchema>;
export type JsonEducation = z.infer<typeof educationSchema>;
export type JsonLeadership = z.infer<typeof leadershipSchema>;
export type JsonSkills = z.infer<typeof skillsSchema>;
export type JsonSource = z.infer<typeof sourceSchema>;
export type JsonGitHub = z.infer<typeof githubSchema>;
export type JsonMeta = z.infer<typeof metaSchema>;
/** portfolio.json once loaded: the build always fills in `github`. */
export type PortfolioJson = Omit<z.infer<typeof portfolioFileSchema>, 'github'> & { github: JsonGitHub };

// The enums above must match the kinds the editions render.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
export const kindsMatch: [Same<(typeof metricKinds)[number], MetricKind>, Same<(typeof linkKinds)[number], LinkKind>, Same<(typeof sourceKinds)[number], SourceKind>] = [
  true,
  true,
  true,
];
