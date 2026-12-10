/**
 * Client-side presentation for models the library cannot describe.
 *
 * The mockups fabricated per-file tint, staging position and placeholder shape so their scenes looked
 * populated. A real filesystem cannot supply those, so the API contract resolves the gap by having the
 * client assign them deterministically from the file identity (contract: "Gap: procedural scene data",
 * resolution 1). Deterministic matters: a stable hash means the same model gets the same tint and slot
 * across reloads, rather than the scene re-scrambling on every fetch.
 *
 * @module data/presentation
 */
import type { FrameShape } from '../features/viewer/ProceduralFrame'
import type { ProjectFile, Vec3 } from './types'

/** Tints from the colours the mockups actually used for parts. */
const TINTS = [0x1a73e8, 0x475e8c, 0x9e4300, 0x005bbf, 0x2d3038] as const

/** Rail silhouettes cycled through so a multi-part scene is distinguishable. */
const SHAPES: readonly FrameShape[] = ['frame_full', 'frame_join', 'frame_rail']

/** Non-cryptographic FNV-1a, used only to pick a stable index. */
function stableIndex(seed: string, bucket: number): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return Math.abs(hash) % bucket
}

/**
 * Slot layout for the viewer: models are spread on a ring so several selections remain readable
 * instead of stacking at the origin, which is what the fixtures' hand-placed offsets did.
 */
function ringPosition(index: number, total: number): Vec3 {
  if (total <= 1) return { x: 0, y: 0, z: 0 }
  const angle = (index / total) * Math.PI * 2
  const radius = total > 3 ? 1.9 : 1.4
  return { x: Number((Math.cos(angle) * radius).toFixed(3)), y: 0, z: Number((Math.sin(angle) * radius).toFixed(3)) }
}

/** Presentation for one model file, stable across reloads for the same id. */
export function presentationFor(file: ProjectFile, index: number, total: number) {
  const seed = file.id
  return {
    tint: file.staging?.tint ?? TINTS[stableIndex(seed, TINTS.length)],
    placeholderShape: file.staging?.placeholderShape ?? SHAPES[index % SHAPES.length],
    defaultPosition: file.staging?.defaultPosition ?? ringPosition(index, total),
  } as const
}

/**
 * Which models start visible. The server has no notion of a default selection, so the first few
 * renderables are shown — enough to make the canvas useful without loading a whole project at once.
 */
export const INITIAL_VISIBLE_MODELS = 3

export function initiallyVisibleIds(files: readonly ProjectFile[]): Set<string> {
  return new Set(
    files
      .filter((file) => file.kind === 'model' && file.renderable)
      .slice(0, INITIAL_VISIBLE_MODELS)
      .map((file) => file.id),
  )
}
