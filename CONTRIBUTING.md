# Contributing to casefolio

Thanks for helping. Issues and pull requests are both welcome; for anything larger than a fix, open an issue
first. Questions about setting up your own copy are welcome as issues too.

## Setup

```bash
corepack enable && pnpm install
pnpm dev                              # http://localhost:8080 (?template=paper|atlas|city|editorial|terminal)
VITE_CONTENT=example pnpm dev         # always develop against the demo persona
pnpm validate && pnpm typecheck && pnpm lint && pnpm test
node scripts/qa/check-bundle.mjs      # after pnpm build
```

## Ground rules

- **No personal data in code.** Names, emails, handles and URLs belong in `content/`; defaults in code are empty
  or point to the demo persona in `content/example/`.
- Every edition reads the typed content from `ContentProvider` (`shared/content/`); none fetches anything else.
- three.js, GSAP and other heavy libraries load lazily: `scripts/qa/check-bundle.mjs` fails if they reach the
  Paper or Blueprint first load.
- A number on the page shows its kind and its source. Don't add a stat that can't.
- New fields go into the zod schema in `shared/content/schema.ts`; run `pnpm schema` to regenerate
  `schema/portfolio.schema.json`, and add a check to `shared/content/validateContent.ts` if the field refers to
  something else.
- Small, focused commits with [Conventional Commit](https://www.conventionalcommits.org/) messages please, and a
  line in `CHANGELOG.md` under Unreleased for anything a user would notice.

## Adding an edition

1. Create `editions/<id>/App.tsx` with a default-exported component. Read the content with `useContent()`; it
   arrives after the first paint, so render the `PROFILE` fields (`shared/content/curated/profile.ts`) until then
   and reserve space for the rest, or the page will shift.
2. Register it in `editions/index.ts`: `id`, a display `name`, the lazy `load`, the `fonts` to preload (through
   `asset()`, so they work under a base path) and whether it is `heavy`.
3. Keep fonts self-hosted in `public/fonts/<id>/` and reference them from CSS with root paths (`/fonts/...`);
   Vite rewrites those for the base path.
4. Add it to the smoke test in `tests/editions.test.tsx`, and check it with `scripts/qa/capture.mjs` at phone
   and desktop widths.

## Reporting a security problem

Please do not open an issue: see [SECURITY.md](SECURITY.md).

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
