/**
 * Fixture data transcribed verbatim from the four Stitch screens.
 *
 * This is the only place the mockups' invented numbers live. Every value carries a source citation
 * so a later backend swap can be diffed against what the screens actually showed.
 *
 * @module data/fixtures
 */
import type {
  AssemblyPlan,
  CategoryNode,
  FolderNode,
  ProjectFile,
  ProjectMeta,
  ProjectSummary,
} from './types'
import { formatFromName, kindFromFormat } from './types'

/** The single project the three workspace screens are all scoped to. */
export const FEATURED_DESIGN_ID = '3381811'

const TINT = {
  cobalt: 0x1a73e8,
  slate: 0x475e8c,
  terracotta: 0x9e4300,
  primary: 0x005bbf,
  ink: 0x2d3038,
} as const

/**
 * `stitch/stl_visualizer_workspace/code.html:178-187`.
 *
 * The source declares `type: 'stl'` for all five models including two `.3mf` files and one `.glb`.
 * Here `format`/`kind` are derived from the filename instead, and `renderable` is true only for
 * genuine STL — see OQ-001. Sizes are the source's `sizeMB` expressed as bytes.
 */
const VIEWER_FILES: readonly ProjectFile[] = [
  {
    id: 'frame_elements',
    name: 'HueForge Frame Elements V2.3mf',
    kind: 'model',
    format: '3mf',
    sizeBytes: 1_000_000,
    renderable: false,
    triangleCount: 34_820,
    staging: { defaultPosition: { x: -1.4, y: 0, z: 0 }, tint: TINT.cobalt, placeholderShape: 'frame_join', initiallyVisible: true },
  },
  {
    id: 'frame_144x250',
    name: 'HueForge Frame 144x250 V2.3mf',
    kind: 'model',
    format: '3mf',
    sizeBytes: 1_100_000,
    renderable: false,
    triangleCount: 48_640,
    staging: { defaultPosition: { x: 1.2, y: 0, z: 0 }, tint: TINT.slate, placeholderShape: 'frame_full', initiallyVisible: true },
  },
  {
    id: 'frame_100_190',
    name: 'HueForge Frame 100-190.3mf',
    kind: 'model',
    format: '3mf',
    sizeBytes: 900_000,
    renderable: false,
    triangleCount: 26_410,
    staging: { defaultPosition: { x: 0, y: 0, z: 1.8 }, tint: TINT.terracotta, placeholderShape: 'frame_rail' },
  },
  {
    id: 'frame_200_310',
    name: 'HueForge Frame 200-310.3mf',
    kind: 'model',
    format: '3mf',
    sizeBytes: 900_000,
    renderable: false,
    triangleCount: 29_180,
    staging: { defaultPosition: { x: 0, y: 0, z: -1.8 }, tint: TINT.primary, placeholderShape: 'frame_rail' },
  },
  {
    id: 'preview_glb',
    name: '3848037-preview.glb',
    kind: 'model',
    format: 'glb',
    sizeBytes: 20_000,
    renderable: false,
    triangleCount: 14_200,
    staging: { defaultPosition: { x: 0, y: 0, z: 0 }, tint: TINT.ink, placeholderShape: 'frame_full' },
  },
  {
    id: 'cover_png',
    name: 'cover.png',
    kind: 'image',
    format: 'png',
    sizeBytes: 3_000_000,
    renderable: false,
    widthPx: 2400,
    heightPx: 1600,
  },
  {
    id: 'cover_portrait',
    name: 'cover-portrait.png',
    kind: 'image',
    format: 'png',
    sizeBytes: 2_900_000,
    renderable: false,
    widthPx: 1600,
    heightPx: 2400,
  },
  {
    id: 'gallery_01',
    name: 'gallery-01.jpg',
    kind: 'image',
    format: 'jpg',
    sizeBytes: 5_100_000,
    renderable: false,
    widthPx: 2560,
    heightPx: 1440,
  },
]

const HUEFORGE_SUMMARY: ProjectSummary = {
  designId: '3381811',
  title: 'Lightweight Parametric HueForge Frame',
  path: '/3d-printing/makerworld/3381811',
  platform: 'makerworld',
  status: 'inbox',
  author: 'UP 3D (@up_3d)',
  updated: '2026-12-06',
  fileCount: 8,
  stlCount: 5,
  sizeMB: 14.9,
  tags: ['HUEFORGE', 'parametric', 'frame'],
  hasInfoMd: true,
  featured: true,
}

/** Nested copy under the HueForge category (`project_folders_directory/code.html:188-205`). */
const HUEFORGE_NESTED_SUMMARY: ProjectSummary = {
  ...HUEFORGE_SUMMARY,
  path: '/3d-printing/HueForge & Wall Art/3381811',
}

const CABLE_CHAIN_SUMMARY: ProjectSummary = {
  designId: '2910442',
  title: 'Bambu A1 Mini Cable Chain',
  path: '/3d-printing/Printer Mods/2910442',
  platform: 'makerworld',
  status: 'printed',
  author: 'MakerLab (@makerlab)',
  updated: '2026-12-04',
  fileCount: 5,
  stlCount: 4,
  sizeMB: 9.4,
  tags: ['bambu', 'cable-chain', 'mod'],
  hasInfoMd: true,
  featured: false,
}

const VORON_SUMMARY: ProjectSummary = {
  designId: '771204',
  title: 'Voron 0.2 Skirt & Feet Kit',
  path: '/3d-printing/Printer Mods/771204',
  platform: 'printables',
  status: 'archived',
  author: 'VoronTeam',
  updated: '2026-11-10',
  fileCount: 9,
  stlCount: 7,
  sizeMB: 5.8,
  tags: ['voron', 'functional', 'abs'],
  hasInfoMd: true,
  featured: false,
}

const GRIDFINITY_SUMMARY: ProjectSummary = {
  designId: '884120',
  title: 'Gridfinity 4×3 Soldering Tray',
  path: '/3d-printing/Workshop/884120',
  platform: 'printables',
  status: 'inbox',
  author: 'ZackF (@zackf)',
  updated: '2026-11-29',
  fileCount: 11,
  stlCount: 9,
  sizeMB: 22.1,
  tags: ['gridfinity', 'workshop', 'tray'],
  hasInfoMd: true,
  featured: false,
}

const RPI_CASE_SUMMARY: ProjectSummary = {
  designId: '3104892',
  title: 'Raspberry Pi 5 Snap Case',
  path: '/3d-printing/makerworld/3104892',
  platform: 'makerworld',
  status: 'printed',
  author: 'TechPrint (@techprint)',
  updated: '2026-11-22',
  fileCount: 6,
  stlCount: 3,
  sizeMB: 14.2,
  tags: ['enclosure', 'snap-fit', 'rpi5'],
  hasInfoMd: true,
  featured: false,
}

const GIMBAL_SUMMARY: ProjectSummary = {
  designId: 'gimbal-rev-c',
  title: 'Gimbal-Assembly Rev-C',
  path: '/3d-printing/local-cad/gimbal-rev-c',
  platform: 'local-cad',
  status: 'inbox',
  author: 'Internal Lab',
  updated: '2026-11-18',
  fileCount: 6,
  stlCount: 4,
  sizeMB: 62.0,
  tags: ['drone', 'gimbal', 'carbon'],
  hasInfoMd: false,
  featured: false,
}

/** `project_folders_directory/code.html:173-322`. */
const FOLDER_TREE_SOURCE: FolderNode = {
  id: '3d-printing',
  name: '3d-printing',
  path: ['Workspace', '3d-printing'],
  categories: [
    {
      id: 'cat-hueforge',
      name: 'HueForge & Wall Art',
      path: '/3d-printing/HueForge & Wall Art',
      subcategoryCount: 2,
      projectCount: 4,
      children: {
        categories: [
          {
            id: 'cat-frames',
            name: 'Parametric Frames',
            path: '/3d-printing/HueForge & Wall Art/Parametric Frames',
            subcategoryCount: 0,
            projectCount: 2,
            children: { categories: [], projects: [] },
          },
          {
            id: 'cat-lithophanes',
            name: 'Lithophanes & Backlit',
            path: '/3d-printing/HueForge & Wall Art/Lithophanes & Backlit',
            subcategoryCount: 0,
            projectCount: 2,
            children: { categories: [], projects: [] },
          },
        ],
        projects: [HUEFORGE_NESTED_SUMMARY],
      },
    },
    {
      id: 'cat-printer-mods',
      name: 'Printer Mods & Enclosures',
      path: '/3d-printing/Printer Mods & Enclosures',
      subcategoryCount: 3,
      projectCount: 6,
      children: { categories: [], projects: [CABLE_CHAIN_SUMMARY, VORON_SUMMARY] },
    },
    {
      id: 'cat-workshop',
      name: 'Workshop & Gridfinity',
      path: '/3d-printing/Workshop & Gridfinity',
      subcategoryCount: 1,
      projectCount: 5,
      children: { categories: [], projects: [GRIDFINITY_SUMMARY] },
    },
  ],
  projects: [HUEFORGE_SUMMARY, RPI_CASE_SUMMARY, GIMBAL_SUMMARY],
}

/** Category nodes keyed by id, so a breadcrumb trail can be rebuilt from a single id. */
const CATEGORY_INDEX: ReadonlyMap<string, CategoryNode> = (() => {
  const map = new Map<string, CategoryNode>()
  const walk = (nodes: readonly CategoryNode[]): void => {
    for (const node of nodes) {
      map.set(node.id, node)
      walk(node.children.categories)
    }
  }
  walk(FOLDER_TREE_SOURCE.categories)
  return map
})()

/** Project summaries keyed by designId across the whole tree. */
const PROJECT_INDEX: ReadonlyMap<string, ProjectSummary> = (() => {
  const map = new Map<string, ProjectSummary>()
  for (const project of FOLDER_TREE_SOURCE.projects) map.set(project.designId, project)
  for (const category of FOLDER_TREE_SOURCE.categories) {
    for (const project of category.children.projects) {
      if (!map.has(project.designId)) map.set(project.designId, project)
    }
  }
  return map
})()

/** `stl_visualizer_workspace/code.html:571-578`. */
const FEATURED_META: ProjectMeta = {
  designId: '3381811',
  title: 'Lightweight Parametric HueForge Frame',
  domain: '3d-printing',
  platform: 'makerworld',
  author: 'UP 3D (@up_3d)',
  updated: '2026-12-06',
  status: 'inbox',
  instanceId: '3848037',
  sourceUrl:
    'https://makerworld.com/en/models/3381811-lightweight-parametric-hueforge-frame?from=search#profileId-3848037',
}

/**
 * `multi_model_assembly_alignment_studio/code.html:177-183`.
 * Positions are scene units; `sizeSceneUnits` reproduces the source `dims` exactly.
 */
const ASSEMBLY_PLAN: AssemblyPlan = {
  designId: '3381811',
  buildPlateMm: { x: 256, y: 256 },
  parts: [
    {
      id: 'top_rail',
      name: 'Top Rail (144 mm)',
      quantity: 1,
      initiallySelected: true,
      tint: TINT.cobalt,
      sizeSceneUnits: { w: 1.56, h: 0.22, d: 0.18 },
      arrangements: {
        assembled: { position: { x: 0, y: 0, z: -1.12 }, rotationYDeg: 0 },
        diagonal: { position: { x: -0.75, y: 0, z: -0.75 }, rotationYDeg: 45 },
        exploded: { position: { x: 0, y: 0.25, z: -1.75 }, rotationYDeg: 0 },
      },
    },
    {
      id: 'bottom_rail',
      name: 'Bottom Rail (144 mm)',
      quantity: 1,
      initiallySelected: true,
      tint: TINT.primary,
      sizeSceneUnits: { w: 1.56, h: 0.22, d: 0.18 },
      arrangements: {
        assembled: { position: { x: 0, y: 0, z: 1.12 }, rotationYDeg: 0 },
        diagonal: { position: { x: 0.75, y: 0, z: 0.75 }, rotationYDeg: 45 },
        exploded: { position: { x: 0, y: 0.25, z: 1.75 }, rotationYDeg: 0 },
      },
    },
    {
      id: 'left_rail',
      name: 'Left Rail (250 mm)',
      quantity: 1,
      initiallySelected: true,
      tint: TINT.slate,
      sizeSceneUnits: { w: 0.18, h: 0.22, d: 2.06 },
      arrangements: {
        assembled: { position: { x: -0.69, y: 0, z: 0 }, rotationYDeg: 0 },
        diagonal: { position: { x: -0.45, y: 0, z: 0.45 }, rotationYDeg: 45 },
        exploded: { position: { x: -1.35, y: 0, z: 0 }, rotationYDeg: 0 },
      },
    },
    {
      id: 'right_rail',
      name: 'Right Rail (250 mm)',
      quantity: 1,
      initiallySelected: true,
      tint: TINT.slate,
      sizeSceneUnits: { w: 0.18, h: 0.22, d: 2.06 },
      arrangements: {
        assembled: { position: { x: 0.69, y: 0, z: 0 }, rotationYDeg: 0 },
        diagonal: { position: { x: 0.45, y: 0, z: -0.45 }, rotationYDeg: 45 },
        exploded: { position: { x: 1.35, y: 0, z: 0 }, rotationYDeg: 0 },
      },
    },
    {
      id: 'corner_joiner',
      name: 'Corner Joiner Set (×4)',
      quantity: 4,
      initiallySelected: false,
      tint: TINT.terracotta,
      sizeSceneUnits: { w: 0.34, h: 0.14, d: 0.34 },
      arrangements: {
        assembled: { position: { x: -0.69, y: 0.14, z: -1.12 }, rotationYDeg: 0 },
        diagonal: { position: { x: 1.25, y: 0, z: -1.15 }, rotationYDeg: 45 },
        exploded: { position: { x: -1.35, y: 0.48, z: -1.75 }, rotationYDeg: 0 },
      },
    },
  ],
  defaults: { snapMm: 5, xyContourCompensationMm: 0.1 },
}

/**
 * `metadata_info_panel_view/code.html:175-248`, the sample `info.md`.
 * Kept as one template literal so the Raw view and the parsed view share an identical source.
 */
const SAMPLE_INFO_MD = `---
type: source
status: inbox
domain: ['3d-printing']
source_platform: makerworld
tags: ["HUEFORGE", "HueForge", "Hueforge", "hueforge", "Frame", "frame", "picture", "photo", "lightweight", "parametric", "custom", "adjustable", "wall", "desktop", "desk"]
source_url: "https://makerworld.com/en/models/3381811-lightweight-parametric-hueforge-frame?from=search#profileId-3848037"
source_title: "Lightweight Parametric HueForge Frame - MakerWorld"
source_author: "UP 3D (@up_3d)"
source_published: "2026-10-01"
source_accessed: "2026-12-06"
created: "2026-12-06"
updated: "2026-12-06"
design_id: 3381811
instance_id: 3848037
---

# Lightweight Parametric HueForge Frame

> [!info] Source
> [MakerWorld](https://makerworld.com/en/models/3381811-lightweight-parametric-hueforge-frame?from=search) — by **UP 3D** (@up_3d), released 2026-10-01, updated 2026-12-06.
> Downloaded 2026-12-06 with \`mw_download.py\`.

## Stats

| Metric | Value |
|---|---|
| Likes | 160 |
| Collections | 649 |
| Downloads | 721 |
| Prints | 168 |
| Comments | 28 |
| Creator fans | 1087 |
| License | Standard Digital File License |
| Categories | Other House Models, Household |
| AI-generated | No |
| Exclusive | Yes |

## Description

A **lightweight parametric frame designed for HueForge prints**, created to minimise filament use while still giving the finished artwork a clean, solid presentation.

The frame is designed so that larger sizes can be printed **diagonally on a standard 256 × 256 mm build plate**. This makes it possible to produce frames for artwork up to approximately **300 × 300 mm** on printers such as the **Bambu Lab A1, P and X series**, without requiring a larger-format printer.

The supplied example is designed for a **144 × 250 mm HueForge image**, and the complete frame weighs **less than 100 g**, making it a practical option for larger wall art without using unnecessary material.

- Go to the **Objects** tab and select all **Join** parts.
- Go to **Quality → Precision** and adjust **X-Y contour compensation** (start at **0.1 mm**).
- If the joint is **too tight**, reduce the compensation slightly; if **too loose**, increase the value.

## Print profiles

### Frame Elements — *designer profile*

| Setting | Value |
|---|---|
| Instance / profile id | \`3848037\` |
| Estimated print time | 0.9 h (3,290 s) |
| Plates | 4 |
| Filament | PLA #000000 25 g |
| Layer height | 0.2 mm |
| Walls / infill | 2 loops / 15% |
| Nozzle | 0.4 mm |

## Comments

- **islandman89** (2026-10-14): Masterful design. Flawless prints. Thank you. — 1 likes
- **Fire_ice_girl** (2026-10-07): Tried to print on my bambulab but it said it was incompatible.

## License (full text)

**This user content is licensed under a Standard Digital File License.**

You shall not share, sub-license, sell, rent, host, transfer, or distribute in any way the digital or 3D printed versions of this object, nor any other derivative work of this object in its digital or physical format.`

/**
 * Files for the other fixture projects. Derived by proportioning each project's declared
 * `stlCount`/`fileCount`/`sizeMB` from the directory screen; the mockups never enumerated them, so
 * the names are synthetic and clearly per-project rather than invented Stitch content.
 */
function deriveFiles(summary: ProjectSummary): readonly ProjectFile[] {
  const perFileBytes = Math.round((summary.sizeMB * 1_000_000) / Math.max(summary.fileCount, 1))
  const models = Array.from({ length: summary.stlCount }, (_, i): ProjectFile => ({
    id: `${summary.designId}_model_${i + 1}`,
    name: `${summary.title.replace(/[^\w]+/g, '_')}_${i + 1}.stl`,
    kind: 'model',
    format: 'stl',
    sizeBytes: perFileBytes,
    renderable: true,
    triangleCount: 12_000 + i * 4_500,
    staging: {
      defaultPosition: { x: (i % 3) - 1, y: 0, z: Math.floor(i / 3) - 1 },
      tint: [TINT.cobalt, TINT.slate, TINT.terracotta, TINT.primary][i % 4],
      placeholderShape: 'frame_rail',
    },
  }))
  const cover: ProjectFile = {
    id: `${summary.designId}_cover`,
    name: 'cover.png',
    kind: 'image',
    format: 'png',
    sizeBytes: perFileBytes,
    renderable: false,
    widthPx: 1600,
    heightPx: 900,
  }
  const info: ProjectFile[] = summary.hasInfoMd
    ? [
        {
          id: `${summary.designId}_info`,
          name: 'info.md',
          kind: 'document',
          format: 'md',
          sizeBytes: 4_096,
          renderable: false,
        },
      ]
    : []
  return [...models, cover, ...info]
}

/** Every file the fixture library exposes, keyed by designId. */
const FILES_BY_PROJECT: ReadonlyMap<string, readonly ProjectFile[]> = (() => {
  const map = new Map<string, readonly ProjectFile[]>()
  map.set(FEATURED_DESIGN_ID, VIEWER_FILES)
  for (const summary of PROJECT_INDEX.values()) {
    if (!map.has(summary.designId)) map.set(summary.designId, deriveFiles(summary))
  }
  return map
})()

/**
 * Normalises the source's mislabelled file types through the same derivation the HTTP client will
 * use, so fixtures and a live backend cannot diverge on `format`/`kind`.
 */
function normalize(file: ProjectFile): ProjectFile {
  const format = formatFromName(file.name)
  const kind = kindFromFormat(format)
  return {
    ...file,
    format,
    kind,
    renderable: kind === 'model' && format === 'stl',
  }
}

export const fixtures = {
  folderTree: FOLDER_TREE_SOURCE,
  categoryIndex: CATEGORY_INDEX,
  projectIndex: PROJECT_INDEX,
  featuredDesignId: FEATURED_DESIGN_ID,
  featuredMeta: FEATURED_META,
  sampleInfoMd: SAMPLE_INFO_MD,
  assemblyPlan: ASSEMBLY_PLAN,
  /** Files per project, with source type labels corrected by filename. */
  filesFor: (designId: string): readonly ProjectFile[] =>
    (FILES_BY_PROJECT.get(designId) ?? []).map(normalize),
} as const
