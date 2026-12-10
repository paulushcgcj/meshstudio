/**
 * Pure STL parsing + normalization helpers.
 *
 * Kept separate from React/R3F so the parse/fit math can be unit-tested without a canvas.
 *
 * @module features/viewer/stl/loadStl
 */
import { Box3, BufferGeometry, Vector3 } from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'

/** Target max dimension (scene units) for a normalized model. */
export const STL_TARGET_SIZE = 2

/**
 * Parses binary or ASCII STL bytes into a BufferGeometry.
 *
 * @param arrayBuffer - Raw STL file contents.
 * @returns Parsed geometry (un-normalized).
 */
export function parseStl(arrayBuffer: ArrayBuffer): BufferGeometry {
  const loader = new STLLoader()
  return loader.parse(arrayBuffer)
}

/**
 * Centers an STL geometry on X/Z and places its base near y=0, then scales it so the
 * largest dimension equals `targetSize`.
 *
 * Mutates and returns the same geometry for convenience.
 *
 * @param geometry - Geometry to normalize.
 * @param targetSize - Desired max dimension in scene units.
 * @returns The normalized geometry.
 */
export function normalizeStlGeometry(geometry: BufferGeometry, targetSize = STL_TARGET_SIZE): BufferGeometry {
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  const box = geometry.boundingBox ?? new Box3()
  const center = new Vector3()
  box.getCenter(center)
  geometry.translate(-center.x, -center.y, -center.z)

  geometry.computeBoundingBox()
  const centeredBox = geometry.boundingBox ?? new Box3()
  const size = new Vector3()
  centeredBox.getSize(size)
  const maxDim = Math.max(size.x, size.y, size.z, 0.0001)
  const scale = targetSize / maxDim
  geometry.scale(scale, scale, scale)

  // Sit the model on the ground plane (slightly above grid line at y=-0.65 in scene).
  geometry.computeBoundingBox()
  const scaledBox = geometry.boundingBox ?? new Box3()
  geometry.translate(0, -scaledBox.min.y - 0.05, 0)

  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  return geometry
}

/**
 * Parses and normalizes STL bytes into a render-ready geometry.
 *
 * @param arrayBuffer - Raw STL file contents.
 * @param targetSize - Desired max dimension in scene units.
 * @returns Normalized geometry ready to render.
 */
export function prepareStlGeometry(arrayBuffer: ArrayBuffer, targetSize = STL_TARGET_SIZE): BufferGeometry {
  return normalizeStlGeometry(parseStl(arrayBuffer), targetSize)
}
