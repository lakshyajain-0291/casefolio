# How the site works

This guide explains how one content file becomes five editions of the same portfolio: the parts, what happens
when a page loads, how the system diagrams are drawn, and why it is built this way. Every name below is a real
file, function or type.

## The idea

All personal content lives in `content/`: one typed `portfolio.json`, plus the system diagrams and 3D scenes.
Everything else is presentation. An **edition** is a complete React app that renders that content in its own
style: a short engineering paper, a set of blueprint sheets, a dark WebGL city, a magazine, a terminal. The URL
(`?template=`) picks the edition; the content stays the same.

## The parts

```mermaid
flowchart LR
    subgraph Content["content/ (or content/example/)"]
        json["portfolio.json<br/>schema v2"]
        diagrams["diagrams/*.ts<br/>ArchitectureSpec"]
        scenes["scenes/*.tsx<br/>three.js models"]
    end
    subgraph Build["build time"]
        plugin["build/content-plugin.ts<br/>serves the JSON, writes the head,<br/>virtual:casefolio-profile"]
    end
    subgraph Shared["shared/"]
        provider["content/ContentProvider<br/>fetch + buildContent"]
        registry3d["three/sceneRegistry<br/>lazy SCENES"]
        github["github/githubDataset"]
    end
    subgraph Packages["packages/ (workspace)"]
        engine["archwalk<br/>layout, validation, flow player, SVG"]
        react["@archwalk/react<br/>figure, flows, Model3D"]
    end
    boot["src/main.tsx"]
    editions["editions/index.ts<br/>EDITIONS"]
    apps["editions/paper, atlas,<br/>city, editorial, terminal"]

    json --> plugin --> provider
    diagrams --> provider
    github --> provider
    scenes --> registry3d
    boot --> editions --> apps
    provider --> apps
    engine --> react --> apps
    registry3d --> apps
```

| Part | Job |
|---|---|
| [`content/portfolio.json`](../content/portfolio.json) | everything the site says, typed by [`shared/content/schema.ts`](../shared/content/schema.ts) |
| [`content/diagrams/`](../content/diagrams), [`content/scenes/`](../content/scenes) | one `ArchitectureSpec` and one optional 3D scene per system, found by `import.meta.glob` |
| [`content/example/`](../content/example) | a fictional demo persona, used by `VITE_CONTENT=example` and by the tests |
| [`build/content-plugin.ts`](../build/content-plugin.ts) | serves `/data/portfolio.json` in development, adds it to the build, writes the `<title>` and link-preview tags, and provides the first-paint `PROFILE` |
| [`shared/content/build.ts`](../shared/content/build.ts) | `buildContent`: turns the JSON into `PortfolioContent` (case studies, projects, repository facts, diagrams, sources) and hides unverified items in production |
| [`shared/content/ContentProvider.tsx`](../shared/content/ContentProvider.tsx) | fetches the JSON once and shares the result; `useContent` reads it |
| [`packages/core`](../../../packages/core) (`archwalk`) | the diagram engine: spec types, `layoutDiagram`, `validateSpec`, `FlowPlayer` |
| [`packages/react`](../../../packages/react) (`@archwalk/react`) | `ArchitectureFigure`, `FlowWalkthrough`, `FlowStepper` and the hooks (`useDiagramSelection`, `useFlowPlayer`) |
| [`shared/three/sceneRegistry.ts`](../shared/three/sceneRegistry.ts) | the lazy registry of hand-made scenes in `content/scenes/` |
| [`editions/index.ts`](../editions/index.ts) | the edition registry: id, aliases, name, loader, fonts |
| [`src/main.tsx`](../src/main.tsx) | picks the edition, preloads its fonts and mounts it |

## A page load

```mermaid
sequenceDiagram
    actor Visitor
    participant HTML as index.html
    participant Boot as src/main.tsx
    participant Reg as EDITIONS
    participant App as edition App
    participant Provider as ContentProvider
    participant Server as /data/portfolio.json

    Visitor->>HTML: GET /?template=atlas
    Note over HTML: title and link-preview tags<br/>were written at build time
    HTML->>Boot: load the boot chunk
    Boot->>Reg: findEdition("atlas")
    Reg-->>Boot: Blueprint (fonts, loader)
    Boot->>Boot: preload the edition's fonts
    Boot->>App: load() the edition chunk
    App->>Visitor: first paint from PROFILE (name, role)
    App->>Provider: mount
    Provider->>Server: fetch
    Server-->>Provider: schema v2 JSON
    Provider->>Provider: buildContent()
    Provider-->>App: content ready
    App->>Visitor: full page
```

The first paint never waits for the fetch: the name, role and resume path come from
`virtual:casefolio-profile`, which the content plugin generates from the same JSON at build time.

### Choosing an edition

```mermaid
flowchart TD
    A{"?template= matches an id or alias?"} -- yes --> E[that edition]
    A -- no --> B{"VITE_TEMPLATE_NUMBER matches?"}
    B -- yes --> E
    B -- no --> P[Systems Paper]
```

The numeric aliases are the original template numbers: `0` is the centred Repository City, `1` the numbered
one, `2` Editorial, `3` Terminal. Old links keep working.

## The system diagrams

A diagram is data: nodes on a grid of tiers (columns) and lanes (rows), edges between them, and flows, each a
list of steps that name the nodes and edges they use.

```mermaid
classDiagram
    class ArchitectureSpec {
        +string id
        +string title
        +string caption
        +ArchGroup[] groups
        +ArchNode[] nodes
        +ArchEdge[] edges
        +ArchFlow[] flows
        +Meta meta
    }
    class ArchNode {
        +string id
        +string label
        +ArchNodeKind kind
        +number tier
        +number lane
        +string description
    }
    class ArchEdge {
        +string id
        +string from
        +string to
        +string label
        +boolean sync
    }
    class ArchFlow {
        +string id
        +string title
        +FlowStep[] steps
    }
    class FlowStep {
        +string title
        +string text
        +string[] nodes
        +string[] edges
    }
    ArchitectureSpec "1" o-- "*" ArchNode
    ArchitectureSpec "1" o-- "*" ArchEdge
    ArchitectureSpec "1" o-- "*" ArchFlow
    ArchFlow "1" o-- "*" FlowStep
```

`layoutDiagram(spec, width)` in [`archwalk`](../../../packages/core/src/layout.ts) is a pure function with no
layout library:

- **wide** (640 px and up): tiers are columns. Edges leave from ports spread along the facing sides and turn in
  the gap before their target column.
- **narrow** (below 640 px): every node gets a full-width row. Edges to the next node drop straight down; the
  rest run in channels on the right.
- Edges carry a number instead of a text label, and a text list explains each number, so labels never collide.

One renderer draws it: archwalk's `drawLayout` turns the layout into SVG elements with a theme (`paper` or
`blueprint`: node shapes, label metrics, arrowheads, markers), and `<ArchitectureFigure>` from
[`@archwalk/react`](../../../packages/react) renders them. The Paper's `DiagramSvg` and the Blueprint's
`BlueprintDrawing` are thin wrappers that pick a theme and class names; the edition CSS does the rest. The
Blueprint adds its dimension lines as an overlay. `renderSvg` in archwalk produces the same drawing as a static SVG.

### Playing a flow

```mermaid
stateDiagram-v2
    [*] --> Playing: figure on screen
    Playing --> Playing: next step every few seconds
    Playing --> Held: hover or keyboard focus
    Held --> Playing: pointer or focus leaves
    Playing --> Paused: Pause, or figure off screen
    Paused --> Playing: Play, or figure back on screen
    [*] --> Paused: reduced motion requested
```

This is archwalk's `FlowPlayer`. The editions do not autoplay today: a reader picks a flow and steps through it,
and each step lights only the nodes and edges it names. On a case-study page the figure stays pinned while you
scroll through the steps.

### 3D models

Every system has a 3D view, drawn by `Model3D` from `@archwalk/react/three`. A hand-made scene in
`content/scenes/<diagram id>.tsx` (built from `@archwalk/react/three/kit`) is used when there is one;
`sceneRegistry.ts` wraps each in `React.lazy`. Otherwise the package's auto scene builds a model from the spec:
tiers along x, lanes along z, a shape per node kind, links on the floor and pulses along the current step.
Either way three.js downloads only when someone opens the model, and
[`scripts/qa/check-bundle.mjs`](../scripts/qa/check-bundle.mjs) fails if it reaches an initial bundle.
`Model3D` skips WebGL on browsers that cannot draw it or on devices that save data, and keeps a failing scene
from taking the page down.

## Content rules the code enforces

- Every metric names its `kind` (measured, target, projected, self-reported, count) and a `source` id.
- Anything marked `"verified": false` shows in development and is hidden in production (`buildContent`).
- The GitHub numbers come from `content/github.json` (written weekly by `scripts/sync-github.mjs` in the `sync-github` workflow), merged at build time under the hand-written `github` block of `portfolio.json` (`shared/content/mergeGithub.ts`, called by `build/content-plugin.ts`). `githubDataset.ts` normalises the result; nothing fetches at runtime.

## Design decisions

| Decision | Why | Cost |
|---|---|---|
| One content file, many editions | the content is checked once; editions are only presentation | every edition must handle every field being empty |
| Editions are separate lazy chunks | a visitor downloads only the edition they open | some UI is written once per edition |
| Personal content only in `content/` | the code can be published without the owner's data; the demo persona proves it | diagrams and scenes are loaded by glob, not imported by name |
| Head and first paint generated at build time | correct link previews and no blank first screen, from the same JSON | a content change needs a rebuild (the site is static anyway) |
| Own diagram layout instead of a layout library | small, predictable, and readable at phone width | new layouts mean new geometry code |
| 3D only behind a lazy import | the first page stays light | a short wait the first time a model opens |

## Testing

- `pnpm typecheck`: strict TypeScript over `shared/`, `editions/`, `content/`, `src/` and `tests/`.
- `pnpm test`: renders every edition from the registry with the demo persona in jsdom (WebGL stubbed) and waits
  for content that only the JSON holds, and snapshots the layout of the owner's diagrams at three widths.
- The packages have their own tests (`pnpm -r test` at the root), and the playground runs axe-core on a page
  that draws the demo spec every way the packages can.
- `node scripts/qa/check-bundle.mjs`: three.js and other heavy code stay out of the Paper's and Blueprint's
  initial bundles.
- CI (`.github/workflows/ci.yml`) runs all of these, the builds, the demo-persona build, the package size
  budgets, publint and arethetypeswrong.

## Extending

- **Content:** edit `content/portfolio.json`; add a system diagram as `content/diagrams/<name>.ts` exporting an
  `ArchitectureSpec`, and point a project's `diagram` field at its id.
- **A 3D model:** nothing is needed: the auto scene draws one. For a hand-made one, add
  `content/scenes/<diagram id>.tsx` with a default-exported scene built from `@archwalk/react/three/kit`.
- **An edition:** add a folder under `editions/` whose `App` wraps itself in `ContentProvider`, then add an entry
  to `EDITIONS`. The smoke test picks it up automatically.
