import { describe, expect, it } from 'vitest'
import { Box3, Vector3 } from 'three'
import { normalizeStlGeometry, parseStl, prepareStlGeometry, STL_TARGET_SIZE } from './loadStl'

/** Builds a minimal binary STL containing one triangle. */
function makeBinaryStl(triangle: { normal: [number, number, number]; vertices: [[number, number, number], [number, number, number], [number, number, number]] }): ArrayBuffer {
  const buffer = new ArrayBuffer(84 + 50)
  const view = new DataView(buffer)
  // header (80 bytes) left as zeros
  view.setUint32(80, 1, true) // triangle count
  let offset = 84
  const writeVec3 = (v: [number, number, number]) => {
    view.setFloat32(offset, v[0], true); offset += 4
    view.setFloat32(offset, v[1], true); offset += 4
    view.setFloat32(offset, v[2], true); offset += 4
  }
  writeVec3(triangle.normal)
  writeVec3(triangle.vertices[0])
  writeVec3(triangle.vertices[1])
  writeVec3(triangle.vertices[2])
  view.setUint16(offset, 0, true) // attribute byte count
  return buffer
}

describe('loadStl', () => {
  it('parses a binary STL into a geometry with positions', () => {
    const stl = makeBinaryStl({
      normal: [0, 0, 1],
      vertices: [[0, 0, 0], [10, 0, 0], [0, 20, 0]],
    })

    const geometry = parseStl(stl)
    const position = geometry.getAttribute('position')

    expect(position).toBeDefined()
    expect(position.count).toBe(3)
    geometry.dispose()
  })

  it('normalizes geometry to target size and sits base near y=0', () => {
    const stl = makeBinaryStl({
      normal: [0, 0, 1],
      vertices: [[0, 0, 0], [10, 0, 0], [0, 20, 0]],
    })
    const geometry = prepareStlGeometry(stl, STL_TARGET_SIZE)

    geometry.computeBoundingBox()
    const box = geometry.boundingBox ?? new Box3()
    const size = new Vector3()
    box.getSize(size)

    // Max dimension (original Y = 20) should be scaled to target size.
    expect(size.y).toBeCloseTo(STL_TARGET_SIZE, 3)
    expect(size.x).toBeCloseTo(1, 3) // 10/20 * 2
    // Base should sit slightly above ground plane.
    expect(box.min.y).toBeCloseTo(-0.05, 3)
    // Centered on X/Z.
    const center = new Vector3()
    box.getCenter(center)
    expect(center.x).toBeCloseTo(0, 3)
    expect(center.z).toBeCloseTo(0, 3)

    geometry.dispose()
  })

  it('normalizeStlGeometry is idempotent-ish in scale for a unit cube bounds', () => {
    const stl = makeBinaryStl({
      normal: [0, 0, 1],
      vertices: [[-1, -1, 0], [1, -1, 0], [0, 1, 0]],
    })
    const geometry = parseStl(stl)
    normalizeStlGeometry(geometry, 4)

    geometry.computeBoundingBox()
    const box = geometry.boundingBox ?? new Box3()
    const size = new Vector3()
    box.getSize(size)
    const maxDim = Math.max(size.x, size.y, size.z)
    expect(maxDim).toBeCloseTo(4, 3)
    expect(box.min.y).toBeCloseTo(-0.05, 3)

    geometry.dispose()
  })
})
