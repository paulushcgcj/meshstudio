import type { FC } from 'react'
import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { Vector3 } from 'three'
import { ProceduralFrame } from '../ProceduralFrame'
import type { StlLoadState } from '../stl/useStlModels'
import { isRenderableStl } from '../stl/useStlModels'
import type { ProjectFile, Vec3 } from '../../../data/types'
import { DEFAULT_CAMERA, DEFAULT_TARGET, DRAG_SCALE, FALLBACK_TINT } from '../viewerConstants'

/**
 * Three.js canvas for the STL workspace.
 *
 * Source: `ThreeViewport` (`stitch/stl_visualizer_workspace/code.html:296-421`), reimplemented with
 * `@react-three/fiber` so the scene is described rather than imperatively built in an effect
 * (plan decision D-003). The camera, lights, grid and damping values are transcribed from the source
 * verbatim — changing them alters how the scene reads (plan risk R-002).
 *
 * Visibility, rotation and wireframe are driven by props instead of the source's
 * `useEffect`-mutates-refs pattern (`:359-374`), and linked dragging reports new offsets through
 * `onDragOffset` so position survives a React render.
 */
export interface SceneCanvasProps {
  readonly files: readonly ProjectFile[]
  /** Ids currently toggled into the scene. */
  readonly selectedIds: ReadonlySet<string>
  /** True while a reference image covers the canvas. */
  readonly imageOverlayActive: boolean
  /** Shared rotation applied to every selected model, in degrees. */
  readonly rotation: Readonly<Vec3>
  readonly wireframe: boolean
  /** Per-file position, already resolved from staging + user drag. */
  readonly positions: Readonly<Record<string, Vec3>>
  /** When true, orbit is released so pointer drag moves the selection instead. */
  readonly dragTogether: boolean
  /** Bumped by the reset-camera button; the canvas recentres when it changes. */
  readonly resetSignal: number
  /** Loaded STL states keyed by file id. */
  readonly stlStates: Readonly<Record<string, StlLoadState>>
  /** Camera-relative XZ world delta for a drag movement. */
  readonly onDragDelta: (delta: { x: number; z: number }) => void
}

/** Recentres the camera and orbit target when the reset signal changes. */
const CameraRig: FC<{
  resetSignal: number
  controlsRef: { current: OrbitControlsImpl | null }
}> = ({ resetSignal, controlsRef }) => {
  const camera = useThree((state) => state.camera)

  useEffect(() => {
    camera.position.set(...DEFAULT_CAMERA)
    controlsRef.current?.target.set(...DEFAULT_TARGET)
    controlsRef.current?.update()
  }, [resetSignal, camera, controlsRef])

  return null
}

/** Exposes the live R3F camera to DOM pointer handlers outside the canvas. */
const CameraBridge: FC<{ cameraRef: { current: import('three').Camera | null } }> = ({ cameraRef }) => {
  const camera = useThree((state) => state.camera)
  useEffect(() => {
    cameraRef.current = camera
  }, [camera, cameraRef])
  return null
}

const RIGHT = new Vector3()
const UP = new Vector3()

/** Maps a screen-space drag to a camera-relative XZ world delta. */
function cameraRelativeDelta(
  camera: import('three').Camera | null,
  dxScreen: number,
  dyScreen: number,
): { x: number; z: number } {
  if (!camera) {
    return { x: dxScreen * DRAG_SCALE, z: dyScreen * DRAG_SCALE }
  }
  RIGHT.setFromMatrixColumn(camera.matrixWorld, 0)
  UP.setFromMatrixColumn(camera.matrixWorld, 1)
  // Project camera axes onto the XZ ground plane so dragging follows the current view.
  RIGHT.y = 0
  UP.y = 0
  if (RIGHT.lengthSq() > 1e-6) RIGHT.normalize()
  else RIGHT.set(1, 0, 0)
  if (UP.lengthSq() > 1e-6) UP.normalize()
  else UP.set(0, 0, -1)

  const scale = DRAG_SCALE
  // Screen-right => camera-right. Screen-down => opposite of camera-up.
  const worldX = (RIGHT.x * dxScreen - UP.x * dyScreen) * scale
  const worldZ = (RIGHT.z * dxScreen - UP.z * dyScreen) * scale
  return { x: worldX, z: worldZ }
}

/** Orbitable canvas hosting the selected frame models. */
export const SceneCanvas: FC<SceneCanvasProps> = ({
  files,
  selectedIds,
  imageOverlayActive,
  rotation,
  wireframe,
  positions,
  dragTogether,
  resetSignal,
  stlStates,
  onDragDelta,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const cameraRef = useRef<import('three').Camera | null>(null)
  const lastPointRef = useRef({ x: 0, y: 0 })
  const draggingRef = useRef(false)
  const models = files.filter((file) => file.kind === 'model')

  return (
    <div
      className={dragTogether ? 'w-full h-full cursor-move' : 'w-full h-full cursor-grab active:cursor-grabbing'}
      onPointerDown={(event) => {
        if (!dragTogether || imageOverlayActive) return
        draggingRef.current = true
        lastPointRef.current = { x: event.clientX, y: event.clientY }
      }}
      onPointerMove={(event) => {
        if (!dragTogether || imageOverlayActive || !draggingRef.current) return
        const dx = event.clientX - lastPointRef.current.x
        const dy = event.clientY - lastPointRef.current.y
        lastPointRef.current = { x: event.clientX, y: event.clientY }
        if (dx === 0 && dy === 0) return
        onDragDelta(cameraRelativeDelta(cameraRef.current, dx, dy))
      }}
      onPointerUp={() => {
        draggingRef.current = false
      }}
      onPointerLeave={() => {
        draggingRef.current = false
      }}
    >
      <Canvas
        camera={{
          fov: 42,
          near: 0.1,
          far: 100,
          position: [...DEFAULT_CAMERA],
        }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.68} />
        <directionalLight position={[6, 10, 6]} intensity={0.85} />
        <directionalLight position={[-6, 4, -5]} intensity={0.45} color={0xd8e2ff} />
        <gridHelper args={[10, 20, 0xc1c6d6, 0xdee2f2]} position={[0, -0.65, 0]} />

        <Suspense fallback={null}>
          {models.map((file) => {
            const selected = selectedIds.has(file.id)
            const position = positions[file.id] ?? { x: 0, y: 0, z: 0 }
            const visible = !imageOverlayActive && selected
            const stlState = stlStates[file.id]
            const renderableStl = isRenderableStl(file)

            return (
              <group
                key={file.id}
                visible={visible}
                position={[position.x, position.y, position.z]}
                rotation={[(rotation.x * Math.PI) / 180, (rotation.y * Math.PI) / 180, (rotation.z * Math.PI) / 180]}
              >
                {renderableStl ? (
                  stlState?.status === 'ready' ? (
                    <mesh geometry={stlState.geometry} castShadow receiveShadow>
                      <meshStandardMaterial
                        color={file.staging?.tint ?? FALLBACK_TINT}
                        roughness={0.45}
                        metalness={0.1}
                        wireframe={wireframe}
                      />
                    </mesh>
                  ) : null
                ) : (
                  <ProceduralFrame
                    shape={file.staging?.placeholderShape ?? 'frame_rail'}
                    tint={file.staging?.tint ?? FALLBACK_TINT}
                    wireframe={wireframe}
                  />
                )}
              </group>
            )
          })}
        </Suspense>

        <CameraBridge cameraRef={cameraRef} />
        <CameraRig resetSignal={resetSignal} controlsRef={controlsRef} />
        <OrbitControls
          ref={(instance) => {
            controlsRef.current = instance
          }}
          enableDamping
          dampingFactor={0.07}
          target={[...DEFAULT_TARGET]}
          enabled={!dragTogether}
        />
      </Canvas>
    </div>
  )
}
