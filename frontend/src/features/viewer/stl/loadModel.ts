/**
 * Multi-format 3D model parsing + normalization helpers.
 *
 * Supports browser-renderable formats: STL, OBJ, 3MF, GLB/GLTF.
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
  return format === 'stl' || format === 'obj' || format === '3mf' || format === 'glb' || format === 'gltf'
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
 */
export function normalizeObject3D(object: Object3D, targetSize = MODEL_TARGET_SIZE): Object3D {
  const box = new Box3().setFromObject(object)
  const center = new Vector3()
  box.getCenter(center)
  object.position.sub(center)

  const centered = new Box3().setFromObject(object)
  const size = new Vector3()
  centered.getSize(size)
  const maxDim = Math.max(size.x, size.y, size.z, 0.0001)
  const scale = targetSize / maxDim
  object.scale.setScalar(scale)

  const scaled = new Box3().setFromObject(object)
  // Sit the model on the ground plane (slightly above grid line at y=-0.65 in scene).
  object.position.y -= scaled.min.y + 0.05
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

async function parseGltf(arrayBuffer: ArrayBuffer, format: MeshFormat): Promise<Object3D> {
  const loader = new GLTFLoader()
  const isGlb = format === 'glb'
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
    case 'stl':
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
      object = await parseGltf(arrayBuffer, format)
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
