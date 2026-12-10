# MeshStudio model-library service

Read-only `net/http` service that exposes the local STL library (by default the
NAS mount `/mnt/nas/STL`) to the React frontend. Stdlib only — no third-party
dependencies, no database, no auth (v1 is a local tool).

The API contract lives in
`~/Plans/paulushcgcj/meshstudio/stitch-react-port/10-topics/backend-api-contract.md`;
where the measured library survey
(`…/90-evidence/library-root-survey.md`) contradicts the contract, the survey
wins and the deviation is noted below.

## Run

```bash
cd backend
go run ./cmd/meshstudio-server            # listens on :8080, root /mnt/nas/STL
MESHSTUDIO_MODEL_ROOT=/tmp/my-library MESHSTUDIO_ADDR=:9090 go run ./cmd/meshstudio-server
```

Startup validation fails fast (exit 1, message names the variable) if the
model root is missing, is not a directory, or cannot be listed. Shutdown is
graceful on SIGINT/SIGTERM.

### `.env` files

The service reads a dotenv file before validating configuration, so day-to-day
settings live in `backend/.env` (gitignored; copy from `backend/.env.example`):

- Precedence: `--env-file <path>` flag > `MESHSTUDIO_ENV_FILE` > `./.env` in the working directory.
- **Real environment variables always win** — the file only fills gaps, so one-off overrides and CI
  keep working unchanged.
- Syntax: `KEY=VALUE`, `export KEY=VALUE`, `#` comments, blank lines; one layer of surrounding
  quotes is stripped. A malformed line fails startup naming file and line number; a missing file is
  not an error.
- Deliberately minimal (`internal/envfile`, ~70 lines) instead of a third-party dotenv dependency —
  consistent with the stdlib-only rule.

## Configuration

Every variable is read in exactly one place (`internal/config`). The only
occurrence of `/mnt/nas/STL` in the code is the default constant.

| Variable | Default | Meaning |
| --- | --- | --- |
| `MESHSTUDIO_MODEL_ROOT` | `/mnt/nas/STL` | Library root. Validated at startup: must exist, be a directory, be readable. |
| `MESHSTUDIO_ADDR` | `:8080` | Listen address (`host:port` or `:port`). |
| `MESHSTUDIO_EXCLUDE` | `mnemon,9-Downloads,to_ssd` | Comma-separated **top-level** entries to hide completely (downloader scratch dirs). They are unlistable *and* unresolvable — requests for them 404. |
| `MESHSTUDIO_CORS_ORIGIN` | *(empty = CORS off)* | Single allowed browser origin, e.g. `http://localhost:5173`. Enables GET/HEAD/OPTIONS CORS with the `Range` header and preflight support. |
| `MESHSTUDIO_BLENDER_BIN` | `blender` | Blender executable used to convert `.blend` assets to GLB (name on `PATH` or absolute). |
| `MESHSTUDIO_OPENSCAD_BIN` | `openscad` | OpenSCAD executable used to render `.scad` assets to STL. Defaults to a **300 s** timeout (CSG renders of complex parametric models far outlast Blender exports); `MESHSTUDIO_CONVERT_TIMEOUT`, when set, overrides both converters. |
| `MESHSTUDIO_OPENSCAD_IMAGE` | *(empty = local mode)* | Sandbox image whose entrypoint is the `openscad` CLI; when set, `.scad` renders run in Docker with the same containment flags as Blender. |
| `MESHSTUDIO_BLENDER_IMAGE` | *(empty = local mode)* | Sandbox image (built from `deploy/blender/`); when set, conversions run via `docker run --network=none --memory=2g …` with the source mounted read-only. |
| `MESHSTUDIO_CONVERT_DIR` | OS user cache under `meshstudio/convert` | Where cached GLBs live. The library root is never written to. |
| `MESHSTUDIO_CONVERT_TIMEOUT` | `120s` | Max duration of one Blender run (`Go` duration or plain seconds). |

### `.blend` and `.scad` conversion

The library root stays strictly read-only. `.blend` assets are converted with a
headless Blender (`-b … --disable-autoexec`) and `.scad` assets with OpenSCAD
(`-o out.stl --export-format binstl in.scad`) into `MESHSTUDIO_CONVERT_DIR`, keyed by
path+mtime+size, and re-served from that cache as GLB/STL respectively. **Treat `.blend` files
as untrusted input**: they can embed Python. `--disable-autoexec` stops
file-internal startup scripts, but the containment story for a shared or
internet-facing deployment is `MESHSTUDIO_BLENDER_IMAGE` — the pinned sandbox
in `deploy/blender/` runs with `--network=none --memory=2g --cpus=2
--pids-limit=256`, the source mounted read-only, and only the cache directory
writable:

```bash
docker build -t blender-export:4.2 backend/deploy/blender
MESHSTUDIO_BLENDER_IMAGE=blender-export:4.2 go run ./cmd/meshstudio-server
```

Without a converter, `.blend`/`.scad` listings still appear (`renderable:
true`) but their asset requests answer `501 converter_unavailable`, which the
viewer shows as a load error rather than a silent no-op. OpenSCAD 2021.01+ is
installable via `apt install openscad` or flatpak; there is no official
sandbox image, so build one wrapping a pinned release the same way
`deploy/blender/` wraps Blender.

## Endpoints (all GET, base `/api/v1`)

| Endpoint | Query | Returns |
| --- | --- | --- |
| `/health` | — | `{status, version, modelRoot, folders}` — `folders` is the visible top-level directory count. |
| `/folders` | `path` (optional, root-relative), `depth=1\|all` (default `1`) | One `FolderNode`, lazily: categories (with contents-derived counts) and projects at that level. `depth=all` recurses through **categories only**, capped at 400 expansions / depth 6. `ETag` (weak) + `Cache-Control: private, max-age=30, must-revalidate`; honours `If-None-Match`. |
| `/project` | `path` (required) | `ProjectSummary`. |
| `/project/meta` | `path` | `ProjectMeta` breadcrumbs (from `info.md` frontmatter when present, directory-derived fallbacks otherwise). |
| `/project/files` | `path` (required), `kind=3d\|image\|all` (default `all`), `limit` (1-500, default `200`), `cursor` (opaque, from prior `nextCursor`) | `{items: ProjectFile[], nextCursor: string|null, total: null, truncated: bool}`. `items` are the requested page in deterministic path order; `nextCursor` is set when more matching files exist. STL entries include `triangleCount` (binary header, `(size-84)/50`) and, for files ≤ 32 MB, a streamed `boundingBoxMm`; `widthPx`/`heightPx` for png/jpg. `renderable: true` for `stl`, `obj`, `3mf`, `glb`, `gltf` (browser-native), `blend` (GLB conversion) and `scad` (STL conversion); the `/asset` endpoint serves those and answers `501` when no converter is configured. |
| `/project/info` | `path`, `doc=info\|page` (default `info`) | Raw `text/markdown` bytes of `info.md` **or** `page.md` — the two documents are never conflated. 404 `info_not_found` when absent (the common case: only ~52 of ~102 projects have metadata). |
| `/project/assembly` | `path` | `assembly.json` passthrough when the project declares one, else 404 `assembly_not_found` (client falls back to deriving parts from `/files`). |
| `/project/asset` | `path`, `file` (project-relative, may contain `/`) | Raw bytes via `http.ServeContent`: `Accept-Ranges: bytes`, full `Range`/`If-Range` support, strong `ETag` (mtime+size), `Last-Modified`, conditional 304. Content types: `model/stl`, `model/3mf`, `model/gltf-binary`, `model/obj`, `application/step`, `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `text/markdown`, `text/plain`, `application/zip`, else `application/octet-stream`. `.blend` requests are answered with the cached GLB conversion (`model/gltf-binary`) and `.scad` requests with the cached STL render (`model/stl`), not the raw file: `501 converter_unavailable` when the tool is not configured, `422 conversion_failed` when the run fails. |

| `/search` | `q` (≥ 2 chars), `limit` (1-50, default 10) | `{items: [{kind: "project"\|"category", name, path, project?}], truncated}`. Breadth-first folder-name walk over the whole tree (shallow matches first), capped at 600 directory expansions / depth 8; `truncated: true` when the budget or limit cut results. Project hits carry the full `ProjectSummary`. |

Errors are RFC 9457 `application/problem+json` with the contract's codes:
`invalid_path`, `invalid_query`, `project_not_found`, `folder_not_found`,
`asset_not_found`, `info_not_found`, `assembly_not_found`,
`library_unavailable` (409), `range_not_satisfiable` (416),
`converter_unavailable` (501), `conversion_failed` (422), `internal` (500),
plus `not_found`/`method_not_allowed` for unknown API routes.

### Deviations from the contract (survey-driven)

1. **Project addressing.** `/projects/{designId}/…` became
   `/project…?path=<root-relative path>`. Folder names are not unique ids, and
   a trailing `{path...}` wildcard cannot appear mid-pattern in Go's
   `ServeMux`, so paths travel as query parameters. `designId` is still
   reported in payloads, resolved in the survey's order: `info.md`
   `design_id:` → trailing ` - <digits>` folder suffix → folder name.
2. **Health `projects` count → `folders`.** Counting projects would require
   the forbidden full-tree walk (8,964 files / 169 GB); `folders` is one
   readdir.
3. **Asset caching downgraded** per the contract's own OQ-006 clause: the NAS
   tree is mutated in place, so assets get `private, max-age=300,
   must-revalidate` with a strong ETag instead of `immutable`.
4. **`format` enum** is the survey's extended set (`stl 3mf glb gltf obj step
   chitubox lys blend zip png jpg webp gif md txt unknown`); `jpeg` folds to
   `jpg`.
5. **No gzip.** Responses are identity-coded (JSON payloads are one level
   small; binaries must not be gzipped for byte-range serving).
6. **`/project/metadata`** (frontmatter-as-record) is not implemented — the
   contract marks it optional and the frontend parses raw `info.md` itself.

## Security rules (non-negotiable, all tested)

The library root contains `/mnt/nas/STL/.env` with a live token, `.DS_Store`
files and downloader tooling. Therefore:

- **Hidden entries never exist** for this service: any path component starting
  with `.` (and `__pycache__`) is rejected with 400 `invalid_path` at every
  entry point — list, detail, files, info, asset. `.env` can never be served.
- **Containment** is checked twice: lexically after joining onto the resolved
  root, and again after `filepath.EvalSymlinks`, using separator-boundary
  comparison (so `/mnt/nas/STLevil` does not pass a naive prefix check).
  Escaping symlinks answer 400, missing paths 404.
- `..` components are rejected, never normalised — including in the asset
  `file` parameter before joining.
- Excluded top-level directories are unreachable through every endpoint.
- Error bodies never contain absolute filesystem paths; the real error goes to
  the server log only. Request logs record method/path/status — never file
  contents.
- Listings are lazy (one directory level per call) and walks are budgeted
  (2000 files / 200 dirs per project, 400 nodes for `depth=all`), so no
  request can turn into a 169 GB crawl.

## CORS vs Vite proxy — recommendation

CORS is **off by default**. The recommended frontend setup is the **Vite dev
proxy** instead:

```ts
// vite.config.ts
server: { proxy: { '/api': 'http://localhost:8080' } }
```

The proxy keeps the frontend same-origin (no preflights, no origin
management, identical behaviour in dev and any future preview build) and the
`MeshRepository` HTTP implementation can just use relative `/api/v1/…` URLs.
`MESHSTUDIO_CORS_ORIGIN=http://localhost:5173` remains available for pointing
a dev server at the backend cross-origin directly; it allows GET/HEAD/OPTIONS
and the `Range` request header (needed because `Range` is not
CORS-safelisted, so browsers preflight ranged STL fetches).

## Tests

Hermetic — they build synthetic fixture trees with `t.TempDir()`
(`internal/testtree`) and never touch the NAS (which may be unmounted in CI
and is 169 GB regardless):

```bash
cd backend
gofmt -l .          # must print nothing
go vet ./...
go test -race ./...
```

Covered: both project layouts (downloaded `files/`+`images/`+`info.md` vs
hand-organised loose models) and contents-derived classification, designId
resolution order, dotfile rejection at every endpoint, `..`/absolute/encoded
(`%2e%2e%2f`) traversal, sibling-prefix and planted-symlink escapes, Range
correctness incl. 416 problem+json, ETag/304 flows, problem+json code
taxonomy, format/kind classification, binary-vs-ASCII STL parsing, config
validation, and CORS on/off.

## Layout

```
cmd/meshstudio-server/   wiring: config → repo → router → graceful shutdown
internal/config/         env parsing + startup validation (single source)
internal/library/        filesystem repository (no HTTP types): containment,
                         classification, summaries, files, STL geometry, docs
internal/httpapi/        ServeMux routing, handlers, problem+json, ETag/Range,
                         CORS + request-log middleware
internal/testtree/       synthetic fixture builder for tests
```
