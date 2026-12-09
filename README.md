# Mesh Studio

A 3D model library browser and inspection workspace. A Go service exposes a folder of STL and
reference assets over HTTP; a React frontend renders them on a WebGL canvas with floating inspector
panels.

## Status

| Part | State |
| --- | --- |
| Frontend | Implemented. Four screens ported from the design mockups in [`stitch/`](stitch/). |
| Backend | In progress. Contract specified; no Go service yet. |
| Design system | Documented in [`DESIGN.md`](DESIGN.md). |

The frontend currently runs against transcribed fixture data behind a repository interface, so it is
fully usable before the backend lands.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

| Route | Screen |
| --- | --- |
| `/folders` | Project folders directory |
| `/viewer?project=<id>` | STL visualizer workspace |
| `/assembly?project=<id>` | Multi-model assembly and alignment studio |
| `/info?project=<id>` | `info.md` metadata and document view |

```bash
npm run test        # vitest, 118 tests
npm run lint
npm run build
```

See [`frontend/README.md`](frontend/README.md) for the stack, layout and data seam.

## Backend

`backend/` is not implemented yet. Its HTTP contract is specified in the plan set (see *Planning*),
and the frontend reaches data through a single `MeshRepository` interface
(`frontend/src/data/repository.ts`) so the service can be attached by changing one export.

Planned configuration:

| Variable | Default | Purpose |
| --- | --- | --- |
| `MESHSTUDIO_MODEL_ROOT` | `/mnt/nas/STL` | Directory the service lists and serves |
| `MESHSTUDIO_ADDR` | `:8080` | Listen address |
| `MESHSTUDIO_EXCLUDE` | `mnemon,9-Downloads,to_ssd` | Top-level entries not treated as categories |

## Layout

```
backend/     Go model service (planned)
frontend/    React 19 + Vite 8 app
stitch/      Generated design mockups — the parity reference, not a build input
DESIGN.md    Canonical design system: tokens, type scale, components, decisions
```

## Planning

Design and planning documents live in a separate, non-published plans tree rather than in this
repository, so links to them will not resolve for outside readers. `DESIGN.md` is the in-repo source
of truth for the design system; the mockups under `stitch/` are the parity target for the UI.

## License

MIT — see [LICENSE](LICENSE).
