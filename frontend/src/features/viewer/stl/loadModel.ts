/**
 * Multi-format 3D model parsing + normalization helpers.
 *
 * Supports browser-renderable formats: STL, OBJ, 3MF, GLB/GLTF, and BLEND
 * (served as a backend GLB conversion).
 * Kept separate from React/R3F so parsing/fit math can be unit-tested without a canvas.
 *
 * @module features/viewer/stl/loadModel
 */
import { Box3, BufferGeometry, DoubleSide, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js'
import type { MeshFormat } from '../../../data/types'

/** Target max dimension (scene units) for a normalized model. */
export const MODEL_TARGET_SIZE = 2

const DEFAULT_COLOR = 0x7f8a99

function makeDefaultMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: DEFAULT_COLOR, roughness: 0.45, metalness: 0.1 })
}

/** True when the format can be loaded as a 3D model in the browser. */
export function isRenderableModelFormat(format: MeshFormat): boolean {
  // BLEND/SCAD have no browser parsers; the backend serves them as GLB/STL
  // conversions, so once the asset endpoint agrees the bytes are a format
  // this module understands.
  return (
    format === 'stl' ||
    format === 'obj' ||
    format === '3mf' ||
    format === 'glb' ||
    format === 'gltf' ||
    format === 'blend' ||
    format === 'scad'
  )
}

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
 * Centers an object on X/Z and places its base near y=0, then scales it so the
 * largest dimension equals `targetSize`.
 *
 * Mutates and returns the same object for convenience.
 *
 * Object3D transforms compose as M = T·R·S: position offsets are world-space and
 * are NOT shrunk by `scale`. So the order here must be scale first, then subtract
 * the *scaled* world centre — the old center-then-scale order left the model
 * displaced by (1 - scale)·centre, i.e. hundreds of scene units for
 * millimetre-authored files (invisible past the camera far plane).
 */
export function normalizeObject3D(object: Object3D, targetSize = MODEL_TARGET_SIZE): Object3D {
  object.updateMatrixWorld(true)

  const box = new Box3().setFromObject(object)
  const size = new Vector3()
  box.getSize(size)
  const maxDim = Math.max(size.x, size.y, size.z, 0.0001)
  object.scale.setScalar(targetSize / maxDim)
  object.updateMatrixWorld(true)

  const scaled = new Box3().setFromObject(object)
  const center = new Vector3()
  scaled.getCenter(center)
  object.position.sub(center)
  object.updateMatrixWorld(true)

  // Sit the model on the ground plane (slightly above grid line at y=-0.65 in scene).
  const settled = new Box3().setFromObject(object)
  object.position.y += 0.05 - settled.min.y
  return object
}

/** Ensures meshes have geometry normals and a material for consistent rendering. */
function ensureMeshDefaults(object: Object3D): void {
  object.traverse((node) => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    const geom = mesh.geometry as BufferGeometry | undefined
    if (geom && !geom.attributes.normal) {
      geom.computeVertexNormals()
    }
    if (!mesh.material) {
      mesh.material = makeDefaultMaterial()
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      if (material && 'side' in material) {
        ;(material as { side: unknown }).side = DoubleSide
      }
    }
    mesh.castShadow = true
    mesh.receiveShadow = true
  })
}

function objectFromGeometry(geometry: BufferGeometry): Object3D {
  geometry.computeVertexNormals()
  return new Mesh(geometry, makeDefaultMaterial())
}

/** Applies Z-up to Y-up rotation (3MF/STL convention) before normalization. */
function applyZUpToYUp(object: Object3D): void {
  object.rotation.x = -Math.PI / 2
  object.updateMatrixWorld(true)
}

function parseObj(text: string): Object3D {
  const loader = new OBJLoader()
  return loader.parse(text)
}

function parse3mf(arrayBuffer: ArrayBuffer): Object3D {
  const loader = new ThreeMFLoader()
  const object = loader.parse(arrayBuffer)
  if (!object) {
    throw new Error('Failed to parse 3MF model (loader returned no object).')
  }
  return object
}

async function parseGltf(arrayBuffer: ArrayBuffer): Promise<Object3D> {
  const loader = new GLTFLoader()
  // GLB/GLTF loader expects a path for resolving external refs; single-file assets have none.
  return await new Promise<Object3D>((resolve, reject) => {
    loader.parse(
      arrayBuffer,
      '',
      (gltf) => resolve(gltf.scene),
      (error) => reject(error instanceof Error ? error : new Error('Failed to parse GLTF/GLB model.')),
    )
  })
}

/**
 * Parses and normalizes model bytes into a render-ready Object3D.
 *
 * @param arrayBuffer - Raw model file contents.
 * @param format - Model format.
 * @param targetSize - Desired max dimension in scene units.
 * @returns Normalized object ready to render.
 */
export async function prepareModel(
  arrayBuffer: ArrayBuffer,
  format: MeshFormat,
  targetSize = MODEL_TARGET_SIZE,
): Promise<Object3D> {
  let object: Object3D
  switch (format) {
    // .scad arrives as OpenSCAD's STL render (Z-up, same as authored STL).
    case 'stl':
    case 'scad':
      object = objectFromGeometry(parseStl(arrayBuffer))
      applyZUpToYUp(object)
      break
    case 'obj': {
      const text = new TextDecoder().decode(arrayBuffer)
      object = parseObj(text)
      break
    }
    case '3mf':
      object = parse3mf(arrayBuffer)
      applyZUpToYUp(object)
      break
    case 'glb':
    case 'gltf':
      object = await parseGltf(arrayBuffer)
      break
    // The backend converts .blend to GLB (Y-up via export_yup) before it
    // reaches us, so the bytes are a GLB and need no axis fix.
    case 'blend':
      object = await parseGltf(arrayBuffer)
      break
    default:
      throw new Error(`Unsupported model format: ${format}`)
  }

  normalizeObject3D(object, targetSize)
  ensureMeshDefaults(object)

  // Diagnostic: helps debug "loaded but invisible" reports.
  let meshCount = 0
  let vertexCount = 0
  object.traverse((node) => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    meshCount += 1
    const pos = (mesh.geometry as BufferGeometry | undefined)?.attributes?.position
    vertexCount += pos?.count ?? 0
  })
  const box = new Box3().setFromObject(object)
  const size = new Vector3()
  box.getSize(size)
  console.info('[model-viewer] prepared model', {
    format,
    meshCount,
    vertexCount,
    size: { x: +size.x.toFixed(3), y: +size.y.toFixed(3), z: +size.z.toFixed(3) },
  })
  if (meshCount === 0) {
    throw new Error(`Model parsed but contains no renderable meshes (${format}).`)
  }

  return object
}

/** Disposes geometries/materials owned by a loaded model object. */
export function disposeModelObject(object: Object3D): void {
  object.traverse((node) => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    mesh.geometry?.dispose()
    const material = mesh.material
    if (Array.isArray(material)) {
      for (const m of material) m.dispose()
    } else {
      material?.dispose?.()
    }
  })
}
