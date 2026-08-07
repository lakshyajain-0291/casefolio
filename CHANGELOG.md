# Changelog

All notable changes to casefolio are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Five editions of one `content/portfolio.json`: Systems Paper, Blueprint, Repository City, Editorial, Terminal.
- Case studies with architecture diagrams drawn by archwalk, a looping flow player, scroll-driven flows and an
  optional 3D model per system.
- A zod schema for `portfolio.json`, exported as `schema/portfolio.schema.json` for editor autocomplete.
- `pnpm validate`, run before every build: schema, sources, diagram ids and specs.
- `sync-github` workflow and script: weekly GitHub numbers in `content/github.json`.
- GitHub Pages and Netlify deploy targets that work under a repository subpath.
- A development banner while the content is still the demo persona.
- Optional resume: `content/resume.pdf` is published when present; otherwise no resume links.
- CI with a Lighthouse budget for the Paper edition.
