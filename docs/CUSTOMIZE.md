# Customising casefolio

Everything personal lives in `content/`. Code changes are only needed for a new edition or a new look.
While `content/portfolio.json` still holds the demo persona, `pnpm dev` shows a yellow banner saying so.

- [Your content](#your-content)
- [GitHub numbers](#github-numbers)
- [Editions](#editions)
- [Architecture diagrams](#architecture-diagrams)
- [3D models](#3d-models)
- [Resume](#resume)
- [Contact form](#contact-form)
- [Domain, title and link previews](#domain-title-and-link-previews)

## Your content

`content/portfolio.json` is the one source of truth. Its first line, `"$schema": "../schema/portfolio.schema.json"`,
gives VS Code (and other editors that read JSON Schema) autocomplete and hover descriptions for every field.
The full shape, with comments, is `shared/content/schema.ts`.

Two rules keep the numbers honest, and `pnpm validate` enforces the first:

- **Every metric names its kind and its source.** `kind` is `measured`, `target`, `projected`, `self-reported` or
  `count`; `source` is an id in `sources`. The editions print both.
- **Unchecked items carry `"verified": false`.** They show in `pnpm dev` and are hidden in production builds.

`pnpm validate` also runs before every `pnpm build`. It reports one line per problem, with the JSON path:

```
validate: content/portfolio.json projects[0] (shortly).metrics[0].source: unknown source "nope" (add it to sources)
```

To try the site with the demo persona at any time: `VITE_CONTENT=example pnpm dev` (reads `content/example/`).

## GitHub numbers

`content/github.json` holds repositories, stars, languages, the contribution calendar and recent activity. The
`sync-github` workflow regenerates it every Monday and commits it when it changed; run it from the Actions tab
for an immediate update, or locally:

```bash
GITHUB_TOKEN=$(gh auth token) pnpm sync-github           # the username comes from the chain below
GITHUB_TOKEN=$(gh auth token) pnpm sync-github octocat --dry-run
```

The username is, in order: the argument, `github.username` in `content/site.json`, the repository variable
`PORTFOLIO_GITHUB_USER`, the owner of the repository. `content/site.json` can also narrow the list:

```json
{
  "github": {
    "username": "your-handle",
    "exclude": ["dotfiles", "homework-2023"],
    "pinned": ["a-fork-you-maintain"],
    "topic": "portfolio"
  }
}
```

`exclude` drops repositories; `topic` keeps only those with that topic; `pinned` keeps a repository even if it is
a fork or lacks the topic, and lists it first. Totals (repositories, stars, forks) still count all your own
public repositories.

Anything you write in the `github` block of `portfolio.json` overrides the synced value: `stats` and `user`
field by field, lists as a whole. Leave the block out to let the sync drive everything.

## Editions

| Edition | `?template=` | Notes |
| --- | --- | --- |
| Systems Paper | `paper` | The default |
| Blueprint | `atlas` | The systems as engineering sheets |
| Repository City | `city` (`1`), `city-centred` (`0`) | WebGL background; the heaviest edition |
| Editorial | `editorial` (`2`) | Light and dark |
| Terminal | `terminal` (`3`) | A command line |

Set `VITE_TEMPLATE_NUMBER` (an id or a number from the table) in your host's environment to change the
default. Every edition reads the same content, so nothing else changes.

A new edition is a folder in `editions/` with a default-exported `App` and an entry in `editions/index.ts`; see
[CONTRIBUTING.md](../CONTRIBUTING.md#adding-an-edition).

## Architecture diagrams

A case study with `"tier": "system"` names a diagram: `"diagram": "url-shortener"`. The diagram is a TypeScript
file in `content/diagrams/` exporting an [archwalk](https://github.com/lakshyajain-0291/archwalk) `ArchitectureSpec`
with that `id`; every exported spec in the folder is picked up. Start from
`content/example/diagrams/url-shortener.ts`.

- Nodes sit on a grid: `tier` is the column on a wide screen (the row on a phone), `lane` the position within it.
- `flows` are narrated walks through the system; each step names the nodes and edges it lights.
- `meta.sources` (an array of ids in `sources`) lists the diagram's references; `meta.source` on a node or edge
  cites one. `pnpm validate` checks they exist.
- `meta.confirmed: true` marks a drawing you have reviewed. Unconfirmed diagrams show only in `pnpm dev`.

The archwalk playground (an editor with a live preview at any width) is the quickest way to draft a spec; paste
the JSON into a `.ts` file when it looks right.

## 3D models

Every diagram can be opened as a 3D model. Without anything else, the model is built from the spec. For a
hand-placed scene, add `content/scenes/<diagram-id>.tsx` with a default-exported React component; it receives
`SceneProps` (the spec, the theme, the lit nodes and edges of the current step, and whether to reduce motion)
and can use the building blocks in `@archwalk/react/three/kit`. Scenes load lazily, so three.js never reaches the
first page load. Browsers without WebGL, devices with little memory or CPU, and connections that ask to save data get a note and the 2D figure instead.

## Resume

Either set `profile.resume` to a path or URL, or drop a `content/resume.pdf` and leave `profile.resume` empty:
the build then publishes it as `resume.pdf`. With neither, every edition leaves out its resume links.

## Contact form

The Repository City editions show a contact form backed by a Google Form. Create a form with three short-answer
questions (name, email, message), open **Get pre-filled link**, fill in each field and copy the link: the
`entry.<number>` keys are the field ids.

```json
"contactForm": {
  "url": "https://docs.google.com/forms/d/e/<form id>/formResponse",
  "nameField": "entry.111111111",
  "emailField": "entry.222222222",
  "messageField": "entry.333333333"
}
```

Without `contactForm` the form is hidden and visitors see your email instead.

## Domain, title and link previews

`meta` in `portfolio.json` sets the `<title>`, description, canonical URL and link-preview image; each field has a
fallback (the title defaults to "name: role"). `meta.image` must be an absolute URL to a 1200×630 image.

- **Vercel / Netlify:** add the domain in the project's domain settings.
- **GitHub Pages:** add the domain under Settings → Pages and commit a `public/CNAME` file containing it. The
  `pages` workflow then builds for `/` instead of `/<repository>/`.
