import type { FC } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import type { AssemblyPart, PartPlacement } from '../../../data/types'

/**
 * Build-plate viewport for the Assembly Studio.
 *
 * Source: `AssemblyViewport` (`stitch/multi_model_assembly_alignment_studio/code.html:189-325`).
 * Transcribed unchanged: fov 40, camera `(4.5, 4.2, 5.2)`, `dampingFactor` 0.08, ambient 0.72, key
 * 0.82 at `(6,10,6)`, fill 0.45 `#d8e2ff` at `(-5,4,-5)`, grid `4.2 / 16` at `y = -0.11`, and a
 * cobalt `EdgesGeometry` plate border on the same plane (`:223-226`).
 *
 * Every part is drawn — `selected` controls which ones a drag or align action moves, not visibility,
 * matching the source (`:232-240` adds all parts; `:308-313` moves only selected ones).
 */
export interface AssemblyViewportProps {
  readonly parts: readonly AssemblyPart[]
  /** Live placement per part id; falls back to the assembled arrangement. */
  readonly placements: Readonly<Record<string, PartPlacement>>
  /** Group rotation about the plate normal, in degrees (`:262-266`). */
  readonly groupYaw: number
  readonly dragTogether: boolean
  readonly resetSignal: number
  readonly onDragStart: (point: { x: number; y: number }) => void
  readonly onDragMove: (point: { x: number; y: number }) => void
  readonly onDragEnd: () => void
}

const PLATE_SIZE = 4.2
const PLATE_HEIGHT = -0.11
const ASSEMBLY_CAMERA = [4.5, 4.2, 5.2] as const

/** Re-centres the camera on the plate when the reset signal changes. */
const CameraRig: FC<{
  resetSignal: number
  controlsRef: { current: OrbitControlsImpl | null }
}> = ({ resetSignal, controlsRef }) => {
  const camera = useThree((state) => state.camera)

  useEffect(() => {
    camera.position.set(...ASSEMBLY_CAMERA)
    controlsRef.current?.target.set(0, 0, 0)
    controlsRef.current?.update()
  }, [resetSignal, camera, controlsRef])

  return null
}

/** Wireframe outline marking the printable area. */
const PlateBorder: FC = () => {
  const geometry = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(PLATE_SIZE, 0.01, PLATE_SIZE)),
    [],
  )

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <lineSegments geometry={geometry} position={[0, PLATE_HEIGHT, 0]}>
      <lineBasicMaterial color={0x1a73e8} />
    </lineSegments>
  )
}

/** Orbitable build-plate canvas hosting the assembly parts. */
export const AssemblyViewport: FC<AssemblyViewportProps> = ({
  parts,
  placements,
  groupYaw,
  dragTogether,
  resetSignal,
  onDragStart,
  onDragMove,
  onDragEnd,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)

  return (
    <div
      className={dragTogether ? 'w-full h-full cursor-move' : 'w-full h-full cursor-grab active:cursor-grabbing'}
      onPointerDown={(event) => {
        if (!dragTogether) return
        onDragStart({ x: event.clientX, y: event.clientY })
      }}
      onPointerMove={(event) => {
        if (!dragTogether) return
        onDragMove({ x: event.clientX, y: event.clientY })
      }}
      onPointerUp={onDragEnd}
      onPointerLeave={onDragEnd}
    >
      <Canvas
        camera={{ fov: 40, near: 0.1, far: 100, position: [...ASSEMBLY_CAMERA] }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.72} />
        <directionalLight position={[6, 10, 6]} intensity={0.82} />
        <directionalLight position={[-5, 4, -5]} intensity={0.45} color={0xd8e2ff} />
        <gridHelper
          args={[PLATE_SIZE, 16, 0xc1c6d6, 0xdee2f2]}
          position={[0, PLATE_HEIGHT, 0]}
        />
        <PlateBorder />

        <group rotation={[0, THREE.MathUtils.degToRad(groupYaw), 0]}>
          {parts.map((part) => {
            const placement = placements[part.id] ?? part.arrangements.assembled

            return (
              <mesh
                key={part.id}
                position={[placement.position.x, placement.position.y, placement.position.z]}
                rotation={[0, THREE.MathUtils.degToRad(placement.rotationYDeg), 0]}
              >
                <boxGeometry
                  args={[part.sizeSceneUnits.w, part.sizeSceneUnits.h, part.sizeSceneUnits.d]}
                />
                <meshStandardMaterial color={part.tint} roughness={0.35} metalness={0.15} />
              </mesh>
            )
          })}
        </group>

        <CameraRig resetSignal={resetSignal} controlsRef={controlsRef} />
        <OrbitControls
          ref={(instance) => {
            controlsRef.current = instance
          }}
          enableDamping
          dampingFactor={0.08}
          target={[0, 0, 0]}
          enabled={!dragTogether}
        />
      </Canvas>
    </div>
  )
}
