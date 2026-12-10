import { describe, expect, it } from 'vitest'
import { Box3, BoxGeometry, Group, Mesh, Vector3 } from 'three'
import { MODEL_TARGET_SIZE, normalizeObject3D } from './loadModel'

/** Builds a Group holding one mesh whose geometry sits far from the origin, like a
 * millimetre-authored 3MF/STL plate (the case that used to normalize off-camera). */
function makeOffsetAssembly(): Group {
  const group = new Group()
  const mesh = new Mesh(new BoxGeometry(200, 100, 20))
  mesh.position.set(500, -300, 10)
  group.add(mesh)
  return group
}

describe('normalizeObject3D', () => {
  it('scales an offset assembly into view centred on the origin', () => {
    const object = normalizeObject3D(makeOffsetAssembly(), MODEL_TARGET_SIZE)
    object.updateMatrixWorld(true)

    const box = new Box3().setFromObject(object)
    const size = new Vector3()
    const center = new Vector3()
    box.getSize(size)
    box.getCenter(center)

    // Largest dimension (200) fills the target size...
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(MODEL_TARGET_SIZE, 3)
    // ...and, critically, the world box is near the origin, not at (1-scale)·raw-centre
    // (the old center-then-scale order left this assembly ~700 units away).
    expect(Math.abs(center.x)).toBeLessThan(0.01)
    expect(Math.abs(center.z)).toBeLessThan(0.01)
    expect(Math.abs(center.y)).toBeLessThan(MODEL_TARGET_SIZE)
    // Base sits slightly above the grid plane.
    expect(box.min.y).toBeCloseTo(0.05, 3)
  })

  it('keeps a pre-rotated object within camera bounds', () => {
    const object = makeOffsetAssembly()
    object.rotation.x = -Math.PI / 2
    normalizeObject3D(object, MODEL_TARGET_SIZE)
    object.updateMatrixWorld(true)

    const box = new Box3().setFromObject(object)
    const center = new Vector3()
    box.getCenter(center)

    // Z-up plate now lies flat: height is the thin dimension and X/Z stay around the origin.
    expect(sizeAt(box, 'y')).toBeLessThan(sizeAt(box, 'x'))
    expect(Math.abs(center.x)).toBeLessThan(0.01)
    expect(Math.abs(center.z)).toBeLessThan(0.01)
    expect(box.min.y).toBeCloseTo(0.05, 3)
  })
})

function sizeAt(box: Box3, axis: 'x' | 'y' | 'z'): number {
  const size = new Vector3()
  box.getSize(size)
  return size[axis]
}
