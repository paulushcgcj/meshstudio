# Mesh Studio

<p align="center">
  <img
    src="https://raw.githubusercontent.com/paulushcgcj/meshstudio/HEAD/assets/readme/hero.svg"
    width="100%"
    alt="Mesh Studio: a dot-grid canvas holding a four-rail frame assembly with floating folder and
         transform panels. Schematic of the interface, not a screenshot."
  />
</p>

<p align="center">
  <strong>A browser workspace for a local library of 3D printing models.</strong><br>
  Browse what you own, look at it, read where it came from, work out how the parts fit on the
  plate.<br>
  Everything stays on your machine.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-005BBF.svg" alt="MIT license"></a>
</p>

---

## The problem

A 3D model collection grows faster than it stays usable. Models get downloaded from MakerWorld,
Printables and elsewhere and land in folders named after whatever the title happened to be. Within a
year there are thousands of files across a hundred-odd projects, and simple questions stop being
simple:

| You want to know | Why it is hard |
| --- | --- |
| **What do I actually own?** | A file manager shows names, not contents. Knowing whether you already have a cable-chain mount means opening folder after folder. |
| **What does this look like?** | A `.stl` filename says nothing about shape. The honest options are opening a slicer, opening a heavyweight CAD viewer, or trusting a thumbnail you saved months ago. |
| **Where did this come from, and may I share it?** | Source page, author, license terms and print stats live on a website you visited once. If they were saved locally, they are YAML in a text file nobody opens. |
| **Will it fit, and does it go together?** | Multi-part prints are the worst case. You want to know whether four rails and a corner set assemble on a 256 × 256 mm plate before committing an hour to printing. |

The tools that answer these are built for people *publishing* models, not for someone trying to find
and use the ones already on their disk.

## What it does

It puts the library in the browser and treats the models as the interface.

**Browse by meaning, not by path.** A folder tree of categories and projects with the useful metadata
already visible — file counts, total size, author, platform, last touched. Search across titles,
authors and tags within a folder, plus a library-wide search that finds any folder by name wherever it
lives in the tree. Filter to categories only, or to one platform.

**Look at the model.** Geometry renders in the viewport. Orbit it, zoom, switch to wireframe to see
wall structure, rotate on any axis, and select several files at once to compare them or move them
together.

**Read the metadata without leaving the page.** The `info.md` that accompanies a downloaded project is
shown two ways at once: frontmatter as structured fields, and the Markdown body rendered —
description, stats table, print profiles, license terms, comments. A raw view is one toggle away, and
the outline jumps between sections.

**Plan the plate.** The assembly studio arranges a project's parts on a build plate with preset
layouts — assembled, angled to print larger diagonally, or exploded to show how pieces relate. Align
selections to edges and centres, drop them to the plate, snap movement to a grid, rotate the whole
arrangement, and carry a contour-compensation value through to the slicer.

## How the pieces fit

<p align="center">
  <img
    src="https://raw.githubusercontent.com/paulushcgcj/meshstudio/HEAD/assets/readme/architecture.svg"
    width="100%"
    alt="Data flow: the model library on disk is read by the Go service, which serves JSON and model
         bytes. The frontend reaches that through one MeshRepository interface, answered today by
         fixtures and later by an HTTP client. Four screens consume it."
  />
</p>

The screens talk to a single repository interface, never to a data source. That is the whole design
trick: the app ships and is fully usable before the backend exists, and connecting the real service is
one environment variable rather than a rewrite.

## Where it stands

| | State |
| --- | --- |
| **Frontend** | Built. All four screens exist and run today on sample data. |
| **Backend** | In progress. Contract specified, Go service being built. |

| Screen | Route | What it's for |
| --- | --- | --- |
| Project folders | `/folders` | Find the thing |
| 3D viewer | `/viewer` | Look at it, inspect geometry and files |
| Assembly studio | `/assembly` | Work out how parts fit on the plate |
| Document view | `/info` | Read source, stats, license, print notes |

## Running it

Needs Node.js 22 or newer.

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. It lands on the folders screen with the sample project loaded — no
backend, no configuration, nothing to download.

To check the work rather than just run it:

```bash
npm run lint        # eslint, zero warnings allowed
npm run test        # unit + integration tests
npm run build       # type-check and produce dist/
```

### Pointing it at a real library

Both apps read `.env` files, so the settings are stored once: copy `backend/.env.example` to
`backend/.env` and `frontend/.env.example` to `frontend/.env`, then just start both services — no
variables on the command line:

```bash
cd backend  && go run ./cmd/meshstudio-server   # reads backend/.env
cd frontend && npm run dev                      # Vite reads frontend/.env
```

Command-line variables still win over the files for one-off overrides:

```bash
MESHSTUDIO_MODEL_ROOT=/path/to/your/stl-library go run ./cmd/meshstudio-server
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `MESHSTUDIO_MODEL_ROOT` | `/mnt/nas/STL` | The folder holding your library |
| `MESHSTUDIO_ADDR` | `:8080` | Where the service listens |
| `MESHSTUDIO_EXCLUDE` | `mnemon,9-Downloads,to_ssd` | Top-level folders to ignore |
| `MESHSTUDIO_BLENDER_BIN` / `MESHSTUDIO_BLENDER_IMAGE` | `blender` / *(off)* | `.blend` → GLB conversion: local Blender binary, or a pinned sandbox image (build with `docker build backend/deploy/blender`); without either, `.blend` assets answer `501 converter_unavailable` |
| `MESHSTUDIO_OPENSCAD_BIN` / `MESHSTUDIO_OPENSCAD_IMAGE` | `openscad` / *(off)* | `.scad` → STL rendering with the same caching and sandbox rules; heavy parametric files may need a raised `MESHSTUDIO_CONVERT_TIMEOUT` |

Then tell the frontend where to find it:

```bash
cd frontend
VITE_API_BASE_URL=/ npm run dev
```

The dev server proxies `/api` to the service, so no CORS setup is needed. Set the same variable when
building, since it is inlined at build time.

## Limits worth knowing

- **Most model formats render; archives and CAD containers stay inventory.** The viewport parses
  `.stl`, `.3mf`, `.obj`, `.glb`/`.gltf` in the browser, and converts `.blend` (GLB, via Blender)
  and `.scad` (STL, via OpenSCAD) server-side (see `backend/README.md`). `.zip`, `.step`,
  `.chitubox` and `.lys` files are listed with their sizes but cannot be displayed yet.
- **Metadata depth depends on what you saved.** Projects keep their information only if an `info.md`
  came with them; a folder without one still appears, just without source, author or license detail.
- **It is a desktop-scale tool.** The layout assumes a wide viewport — fixed inspector rails over a
  canvas. Narrow screens are not a designed target.
- **The images on this page are schematics.** They show the intended interface, not captures, so they
  will not drift out of date as silently as screenshots do.

## Repository layout

```text
backend/      Go service over the model library
frontend/     the workspace app
stitch/       design mockups — the reference the UI is matched against
assets/       README visuals
DESIGN.md     the design system: colour, type, spacing, components, decisions
```

## License

Mesh Studio is licensed under the [MIT License](LICENSE).
