<a id="top"></a>

# casefolio

A portfolio that reads like an engineering paper and refreshes its GitHub numbers on its own.

One validated `content/portfolio.json` is rendered as five editions. Projects become case studies with
architecture diagrams a reader can step through, and every number on the page names its kind (measured,
target, projected, self-reported, count) and its source. A weekly GitHub Action keeps the repository and
contribution numbers current. The site is static: no backend, no database.

<p align="center">
  <img src="docs/media/editions.png" alt="The five editions showing the same fictional engineer: Systems Paper, Blueprint, Editorial, Terminal and Repository City" width="100%">
</p>

## Use this template

1. Click **Use this template** on GitHub and create your repository.
2. Edit `content/portfolio.json` (your editor autocompletes it from the schema) and, if you like, the diagrams in
   `content/diagrams/`. `pnpm dev` shows the result, `pnpm validate` checks it.
3. Deploy: [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/lakshyajain-0291/casefolio)
   [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/lakshyajain-0291/casefolio),
   or GitHub Pages: Settings → Pages → Source: **GitHub Actions** (the `pages` workflow sets the base path from the
   repository name).

The GitHub numbers need no setup: the `sync-github` workflow reads the repository owner's public data every
Monday and commits `content/github.json`. Run it once by hand from the Actions tab to fill them in straight away.
[docs/CUSTOMIZE.md](docs/CUSTOMIZE.md) covers everything else: editions, diagrams, 3D models, the contact
form, the resume and a custom domain.

```bash
corepack enable      # once: provides pnpm
pnpm install
pnpm dev             # http://localhost:8080, with a banner while the content is still the example
pnpm validate        # schema, sources, diagram ids and specs; also runs before every build
pnpm build           # static site in dist/
```

## Editions

| URL | Edition | What it is |
| --- | --- | --- |
| `/` or `?template=paper` | **Systems Paper** | The default. A portfolio first, with a case study page for each project |
| `?template=atlas` | **Blueprint** | The same systems drawn as engineering sheets |
| `?template=city` (or `0` / `1`) | **Repository City** | Dark, with a WebGL field of repositories behind the hero. `0` centres every section |
| `?template=editorial` (or `2`) | **Editorial** | A warm magazine layout, light and dark |
| `?template=terminal` (or `3`) | **Terminal** | A command line: `whoami`, `projects`, `resume`, `github` |

`VITE_TEMPLATE_NUMBER` picks the default. Visitors can switch editions from the Paper's colophon.

## Case studies

Each case study (`tier` `system` or `supporting`) opens at `?project=<slug>` with four sections: the problem,
how it works, the system and the evidence. A `system` project also has a diagram: an
[archwalk](https://github.com/lakshyajain-0291/archwalk) spec in `content/diagrams/`.

- On the home page each diagram plays its main flow on a loop; it holds while hovered or focused, pauses off
  screen and never autoplays when reduced motion is requested.
- On the case study page the figure stays pinned while the reader scrolls through the flows.
- Every figure can switch to a 3D model, built from the spec or hand-made in `content/scenes/`. three.js loads
  only when a model is opened.

## How it compares

| | casefolio | [gitprofile](https://github.com/arifszn/gitprofile) | [devportfolio](https://github.com/RyanFitzgerald/devportfolio) | [magic-portfolio](https://github.com/once-ui-system/magic-portfolio) |
| --- | --- | --- | --- | --- |
| Stack | Vite, React | Vite, React | Astro, Tailwind | Next.js, Once UI |
| Content | one JSON file with a schema | one config file | one config file | MDX files |
| Project case studies with system diagrams | yes | no | no | write them in MDX |
| GitHub data | committed weekly by an Action | from the GitHub API | no | no |
| Several designs from one content file | 5 editions | 36 colour themes | one | one |
| Blog | no | posts from Medium or dev.to | no | yes |
| License | MIT | MIT | MIT | CC BY-NC 4.0 |

If you want a blog or many colour themes, the others are the better fit. casefolio is for engineers whose best
argument is how their systems work.

## Quality checks

```bash
pnpm typecheck && pnpm lint && pnpm test
node scripts/qa/check-bundle.mjs       # three.js and other heavy code stay out of the Paper and Atlas initial bundles
node scripts/qa/capture.mjs --base http://localhost:8080   # screenshots, overflow, headings, targets, LCP/CLS, console errors
```

CI runs these and a Lighthouse budget on the Paper edition (LCP under 2.0 s, CLS under 0.05 and under 150 kB
of JavaScript, desktop preset; `lighthouserc.json`). The QA scripts use Playwright and a system Chrome
(`CHROME_PATH`, default `/usr/bin/google-chrome`).

## Project structure

```
content/                     your content: portfolio.json, github.json (generated), diagrams/, scenes/
content/example/             the fictional demo persona (VITE_CONTENT=example)
schema/                      portfolio.schema.json, generated from shared/content/schema.ts (pnpm schema)
scripts/                     validate-content, sync-github, export-schema, qa/
build/content-plugin.ts      serves and bundles the content, writes the <head>
shared/content/              schema, build (JSON → typed content), ContentProvider
shared/three/                the registry of hand-made 3D scenes (content/scenes/)
editions/                    paper/ (default), atlas/, city/, editorial/, terminal/; index.ts lists them
src/                         boot: picks the edition and loads it
docs/                        CUSTOMIZE.md, ARCHITECTURE.md
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the content becomes these editions and how the
diagrams are laid out and played. Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).

<p align="center"><a href="#top">Back to top ↑</a></p>
