/**
 * Domain model for the MeshStudio model library.
 *
 * These types mirror `10-topics/backend-api-contract.md` one-for-one. The fixture repository and
 * the future Go HTTP client both answer them, so screens never learn which one is wired up.
 *
 * @module data/types
 */

/** Container format, derived from the filename — never trusted from a `type` field. */
export type MeshFormat =
  | 'stl'
  | '3mf'
  | 'glb'
  | 'gltf'
  | 'obj'
  | 'step'
  | 'chitubox'
  | 'lys'
  | 'zip'
  | 'blend'
  | 'scad'
  | 'png'
  | 'jpg'
  | 'gif'
  | 'webp'
  | 'md'
  | 'txt'
  | 'unknown'

/**
 * Top-level discriminator the UI branches on.
 *
 * `archive` is a real category, not a catch-all: the surveyed library holds 238 `.zip` bundles that
 * are neither renderable nor viewable in the canvas, so the viewer must be able to say "inventory"
 * without pretending they are models.
 */
export type FileKind = 'model' | 'image' | 'document' | 'archive'

/** Where a project folder came from. */
export type Platform = 'makerworld' | 'printables' | 'local-cad'

/** Lifecycle of a project folder within the workspace. */
export type ProjectStatus = 'inbox' | 'printed' | 'archived'

/** Arrangement presets offered by the Assembly Studio. */
export type ArrangementMode = 'assembled' | 'diagonal' | 'exploded'

/**
 * Root-relative library path, e.g. `/Household/A6 Notepad for Ultimate DND Players Kit`.
 *
 * This is how the service addresses a project. It is NOT the design id: the real library's folder
 * names are titles that are neither unique nor ids, and the id (`designId`) is a display field
 * resolved from `info.md`, a ` - <digits>` suffix, or the folder name. URLs carry this value in the
 * `project` search parameter.
 */
export type ProjectAddress = string

/** Scene-space offset. Values are scene units, not millimetres — see `MM_PER_SCENE_UNIT`. */
export interface Vec3 {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** One file inside a project folder. */
export interface ProjectFile {
  readonly id: string
  readonly name: string
  readonly kind: FileKind
  readonly format: MeshFormat
  readonly sizeBytes: number
  /** True when the client can load and render this model format in-browser. */
  readonly renderable: boolean
  readonly triangleCount?: number
  readonly vertexCount?: number
  /** Real millimetre extent when geometry has been parsed; absent in fixtures. */
  readonly boundingBoxMm?: { readonly x: number; readonly y: number; readonly z: number }
  readonly widthPx?: number
  readonly heightPx?: number
  /**
   * Mockup-invented staging for the empty-scene case. A real library cannot supply these, so
   * every consumer must tolerate their absence. See "Gap: procedural scene data".
   */
  readonly staging?: {
    readonly defaultPosition?: Vec3
    readonly tint?: number
    readonly placeholderShape?: 'frame_join' | 'frame_full' | 'frame_rail'
    /** Mirrors the source's `selected` flag (`stl_visualizer_workspace/code.html:179-186`). */
    readonly initiallyVisible?: boolean
  }
}

/** Options for a paginated project-file listing. */
export interface ProjectFilesPageOptions {
  /** Opaque cursor returned by the previous page (decimal offset string). */
  readonly cursor?: string
  /** Maximum number of items to return (1..500). */
  readonly limit?: number
}

/** One page of a project's file listing (offset/cursor paginated). */
export interface ProjectFilesPage {
  readonly items: readonly ProjectFile[]
  /** Opaque cursor for the next page, or null when there is no next page. */
  readonly nextCursor: string | null
  /** Total file count when known; null when the listing did not do a full walk. */
  readonly total: number | null
  /** True only when a hard safety cap truncated the listing. */
  readonly truncated: boolean
}

/** One project folder as listed in the directory tree. */
export interface ProjectSummary {
  readonly designId: string
  readonly title: string
  readonly path: string
  readonly platform: Platform
  readonly status: ProjectStatus
  readonly author: string
  readonly updated: string
  readonly fileCount: number
  readonly stlCount: number
  readonly sizeMB: number
  readonly tags: readonly string[]
  readonly hasInfoMd: boolean
  readonly featured: boolean
}

/** Breadcrumb/header fields derived from a project's `info.md` frontmatter. */
export interface ProjectMeta {
  readonly designId: string
  readonly title: string
  readonly domain: string
  readonly platform: string
  readonly author: string
  readonly updated: string
  readonly status: ProjectStatus
  readonly instanceId?: string
  readonly sourceUrl?: string
}

/** A category subfolder. Counts are declared folder counts, not array lengths. */
export interface CategoryNode {
  readonly id: string
  readonly name: string
  /** Root-relative path, used to request this category's own listing. */
  readonly path: ProjectAddress
  readonly subcategoryCount: number
  readonly projectCount: number
  readonly children: {
    readonly categories: readonly CategoryNode[]
    readonly projects: readonly ProjectSummary[]
  }
}

/** A browsable folder node: categories and projects may both be present. */
export interface FolderNode {
  readonly id: string
  readonly name: string
  /** Breadcrumb segments from the workspace root; empty for the root itself. */
  readonly path: readonly string[]
  readonly categories: readonly CategoryNode[]
  readonly projects: readonly ProjectSummary[]
}

/** One library-wide search hit: a fully summarised project or a plain category. */
export interface LibrarySearchResult {
  readonly kind: 'project' | 'category'
  readonly name: string
  readonly path: ProjectAddress
  readonly project?: ProjectSummary
}

/** Bounded search listing; `truncated` is true when the walk budget or match limit ran out. */
export interface LibrarySearchPage {
  readonly items: readonly LibrarySearchResult[]
  readonly truncated: boolean
}

/** Placement of one part within a named arrangement. */
export interface PartPlacement {
  readonly position: Vec3
  readonly rotationYDeg: number
}

/** A part in the Assembly Studio. */
export interface AssemblyPart {
  readonly id: string
  readonly fileId?: string
  readonly name: string
  readonly quantity: number
  readonly tint: number
  readonly sizeSceneUnits: { readonly w: number; readonly h: number; readonly d: number }
  readonly arrangements: Readonly<Record<ArrangementMode, PartPlacement>>
  /**
   * Whether the part starts in the selection. Mirrors the source's per-part `selected` flag
   * (`multi_model_assembly_alignment_studio/code.html:178-182`), where the corner joiner starts
   * deselected.
   */
  readonly initiallySelected?: boolean
}

/** Full assembly declaration for a project. */
export interface AssemblyPlan {
  readonly designId: string
  readonly buildPlateMm: { readonly x: number; readonly y: number }
  readonly parts: readonly AssemblyPart[]
  readonly defaults: {
    readonly snapMm: number
    readonly xyContourCompensationMm: number
  }
}

/** Parsed `info.md`: raw frontmatter pairs plus the Markdown body. */
export interface ProjectInfo {
  readonly designId: string
  readonly raw: string
  readonly metadata: Readonly<Record<string, string>>
  readonly body: string
}

/**
 * Scene units per millimetre, reproduced from the mockup's part-list readout
 * (`multi_model_assembly_alignment_studio/code.html:462`), which rounds `x * 60`.
 *
 * The Stitch fixture is internally inconsistent with its own declared 256 × 256 mm plate; this
 * constant is kept so the ported numbers match the reference exactly. Real backend data supplies
 * millimetres directly and bypasses it. Tracked as OQ-007.
 */
export const MM_PER_SCENE_UNIT = 60

/** Extension → format. Fixes the fixtures, which label `.3mf`/`.glb` files as `type: 'stl'`. */
export function formatFromName(name: string): MeshFormat {
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  switch (ext) {
    case 'stl':
      return 'stl'
    case '3mf':
      return '3mf'
    case 'glb':
      return 'glb'
    case 'gltf':
      return 'gltf'
    // Slicer and CAD containers the surveyed library actually contains (obj 202, chitubox 67).
    case 'obj':
      return 'obj'
    case 'step':
    case 'stp':
      return 'step'
    case 'chitubox':
      return 'chitubox'
    case 'lys':
      return 'lys'
    // No browser BLEND parser; the backend converts it to GLB on request.
    case 'blend':
      return 'blend'
    // OpenSCAD files are CSG source, not geometry; the backend renders them to STL.
    case 'scad':
      return 'scad'
    case 'zip':
      return 'zip'
    case 'png':
      return 'png'
    case 'jpg':
    case 'jpeg':
      return 'jpg'
    case 'gif':
      return 'gif'
    case 'webp':
      return 'webp'
    case 'md':
      return 'md'
    case 'txt':
      return 'txt'
    default:
      return 'unknown'
  }
}

/** Kind from format, so a mislabelled `type` in source data cannot put an image in the 3D scene. */
export function kindFromFormat(format: MeshFormat): FileKind {
  if (format === 'png' || format === 'jpg' || format === 'gif' || format === 'webp') return 'image'
  if (format === 'md' || format === 'txt') return 'document'
  // Archives are neither renderable nor viewable in the canvas; they are inventory.
  if (format === 'zip') return 'archive'
  return 'model'
}

/** Bytes → display megabytes, matching the `MB` one-decimal convention in the screens. */
export function toDisplayMB(sizeBytes: number): number {
  return sizeBytes / 1_000_000
}

/** Whether a file may be toggled into the 3D scene. */
export function isRenderableModel(file: ProjectFile): boolean {
  return file.kind === 'model' && file.renderable
}
