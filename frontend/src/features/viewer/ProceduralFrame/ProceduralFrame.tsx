import type { FC } from 'react'
import { FRAME_MATERIAL } from '../viewerConstants'

/** Placeholder mesh silhouettes the mockups stand in for un-parsed model files. */
export type FrameShape = 'frame_join' | 'frame_full' | 'frame_rail'

/**
 * Declarative port of `buildProceduralSTL` (`stitch/stl_visualizer_workspace/code.html:193-216`).
 *
 * The mockups cannot load real geometry from a CDN page, so each STL entry is drawn as a small
 * assembly of boxes. Every size, offset and material value below is transcribed from that function —
 * the layout is what makes the scene read as a HueForge frame rather than a pile of cubes, so the
 * numbers are treated as design tokens rather than incidental detail.
 *
 * A frame is a thin extrusion: `0.22`–`0.28` units tall against rails over a unit long, which is why
 * the boxes are listed with an explicit `args` tuple instead of a shared primitive.
 */

/** Material values shared by every frame part live in `viewerConstants` to keep this a pure component module. */
interface Part {
  readonly args: readonly [number, number, number]
  readonly position: readonly [number, number, number]
  /** Overrides the model tint; the base plate uses a fixed pale blue. @default undefined */
  readonly color?: number
  /** Standard-material roughness. @default 0.34 */
  readonly roughness?: number
}

const LIP_COLOR = 0xd8e2ff

const SHAPES: Readonly<Record<FrameShape, readonly Part[]>> = {
  frame_join: [
    { args: [1.1, 0.24, 0.26], position: [0.42, 0, -0.42] },
    { args: [0.26, 0.24, 1.1], position: [-0.42, 0, 0.42] },
    { args: [0.34, 0.28, 0.34], position: [-0.42, 0.02, -0.42] },
  ],
  frame_full: [
    { args: [1.5, 0.22, 0.16], position: [0, 0, -0.95] },
    { args: [1.5, 0.22, 0.16], position: [0, 0, 0.95] },
    { args: [0.16, 0.22, 2.06], position: [-0.67, 0, 0] },
    { args: [0.16, 0.22, 2.06], position: [0.67, 0, 0] },
    { args: [1.22, 0.06, 1.78], position: [0, -0.06, 0], color: LIP_COLOR, roughness: 0.5 },
  ],
  frame_rail: [
    { args: [1.85, 0.24, 0.22], position: [0, 0, 0] },
    { args: [1.85, 0.08, 0.14], position: [0, -0.08, 0.12] },
  ],
}

export interface ProceduralFrameProps {
  /** Silhouette to draw. */
  readonly shape: FrameShape
  /** Hex tint for the part, matching the file's `staging.tint`. */
  readonly tint: number
  /** Wireframe state inherited from the viewer toolbar. */
  readonly wireframe: boolean
}

/** Box assembly standing in for one un-loaded model file. */
export const ProceduralFrame: FC<ProceduralFrameProps> = ({ shape, tint, wireframe }) => (
  <group>
    {SHAPES[shape].map((part, index) => (
      <mesh
        key={`${shape}-${index}`}
        position={[part.position[0], part.position[1], part.position[2]]}
      >
        <boxGeometry args={[part.args[0], part.args[1], part.args[2]]} />
        <meshStandardMaterial
          color={part.color ?? tint}
          roughness={part.roughness ?? FRAME_MATERIAL.roughness}
          metalness={FRAME_MATERIAL.metalness}
          wireframe={wireframe}
        />
      </mesh>
    ))}
  </group>
)
