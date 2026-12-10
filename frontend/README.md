# MeshStudio — Frontend

React 19 + TypeScript + Vite implementation of the four **MeshStudio Canvas** screens designed in
[`../stitch/`](../stitch). A 3D model library browser, an STL inspection workspace, a multi-model
assembly studio, and an `info.md` metadata viewer.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # tsc -b && vite build  → dist/
npm run preview  # serve the production build
npm run lint     # eslint . --max-warnings=0
```

## Routes

| Route | Screen | Stitch source |
| --- | --- | --- |
| `/` | redirects to `/folders` | — |
| `/folders` | Project Folders Directory | `stitch/project_folders_directory/code.html` |
| `/viewer?project=<designId>` | STL Visualizer Workspace | `stitch/stl_visualizer_workspace/code.html` |
| `/assembly?project=<designId>` | Multi-Model Assembly & Alignment Studio | `stitch/multi_model_assembly_alignment_studio/code.html` |
| `/info?project=<designId>` | Metadata & Info Panel View | `stitch/metadata_info_panel_view/code.html` |

## Stack

| Concern | Choice |
| --- | --- |
| UI | React 19.3, TypeScript 6.0 |
| Build | Vite 8.4 |
| Routing | TanStack Router (file-based, `src/pages`) |
| Server state | TanStack Query 5 |
| Styling | Tailwind CSS 4.3, CSS-first `@theme` (no `tailwind.config.js`) |
| 3D | three.js 0.187 via `@react-three/fiber` 9 + `@react-three/drei` 10 |
| Markdown | react-markdown 10 + remark-gfm 4 |
| Icons | Material Symbols Outlined (self-hosted) |
| Fonts | Space Grotesk, Geist, Geist Mono — `@fontsource-variable/*` |

Design tokens and their rationale live in [`../DESIGN.md`](../DESIGN.md).

## Layout

```text
src/
├── pages/          route files only (TanStack file-based routing)
├── features/       screen-scoped components and scene code
│   ├── folders/  viewer/  assembly/  info/
├── components/
│   ├── ui/         primitives: Icon, PanelRail, Breadcrumb, SliderRow, …
│   └── chrome/     shared shell: WorkspaceTopBar, ScreenFallback
├── data/           types, fixtures, repository seam, query hooks
├── lib/            frontmatter, search params, cx, query client
└── styles/         tokens.css (@theme), base.css (globals + fonts)
```

## Data layer

The Go backend in `../backend/` is not implemented yet. Every screen reads through
`src/data/repository.ts` → `MeshRepository`, which is currently answered by
`src/data/fixtures.ts` (the mockups' own data, transcribed with `file:line` citations).

To point the app at a real server, implement `MeshRepository` against the documented HTTP
contract (maintainer-local planning tree, not published in this repository; `README.md` at the
root summarises it) and change the single `repository` export. No component needs to change.
The shapes to match are the TypeScript types in `src/data/types.ts`.

```bash
# same-origin through the Vite proxy (dev and preview forward /api to the service)
VITE_API_BASE_URL=/ npm run dev

# or a service on another host
VITE_API_BASE_URL=http://localhost:8080 npm run dev
```

The variable is inlined at build time, so set it when running `npm run build`, not when serving
`dist/`. Leaving it unset keeps the bundled sample data. An empty value is *not* treated as
same-origin: Vite drops empty env values, so `VITE_API_BASE_URL=` silently means "unset" — use `/`.

For a stable setup put those values in `frontend/.env` (copy from `.env.example`): Vite loads it
automatically for both the app (`VITE_API_BASE_URL`) and the dev-server proxy
(`MESHSTUDIO_PROXY_TARGET`, read by `vite.config.ts` via `loadEnv`). Test runs ignore developer
`.env` files — `src/test/setup.ts` removes `VITE_API_BASE_URL` before the repository singleton
loads, and suites that exercise the HTTP seam stub it explicitly.

## Porting notes

The Stitch screens are standalone `code.html` files using CDN Tailwind v3, React 18 UMD and three.js
r128 UMD. Porting them forward means three traps that do not fail a build but do change pixels:

1. **Radius scale.** Tailwind v4 remaps bare `rounded` away from the v3 `DEFAULT` of 8px. The
   stylesheet pins the scale back; verified against built CSS, not by eye.
2. **Dead links.** The mockups cross-link with relative `.html` paths that never existed in this
   repo. They are now typed route links carrying the project id.
3. **Markdown injection.** The metadata screen renders Markdown by writing HTML strings through
   `dangerouslySetInnerHTML`. That is replaced with `react-markdown`, which escapes by default.

Every deliberate deviation from the mockups — inert controls given real behaviour, dead links turned
into routes, the Markdown renderer replaced — is annotated at its call site with a `stitch/` citation,
so the diff against the source is readable from the code itself.

## Not implemented

Go server, dark theme, mobile layout, auth, upload persistence, automated tests. See the plan's
non-goals for what "wrong" would look like if any of these were added casually.
