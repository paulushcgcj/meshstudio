/**
 * Scene constants for the viewer, transcribed from the Stitch source.
 *
 * These are visual parameters, not tuning knobs: they were chosen so the mock scene reads as a
 * framed object against the dot grid. Each value cites where it came from.
 *
 * @module features/viewer/viewerConstants
 */

/** Camera start position — `stitch/stl_visualizer_workspace/code.html:312`. */
export const DEFAULT_CAMERA = [4.8, 3.6, 5.4] as const

/** Orbit pivot — `stitch/stl_visualizer_workspace/code.html:323`. */
export const DEFAULT_TARGET = [0, 0.35, 0] as const

/** Grid plane height — `stitch/stl_visualizer_workspace/code.html:330`. */
export const GRID_HEIGHT = -0.65

/**
 * Screen pixels to scene units for linked dragging —
 * `stitch/stl_visualizer_workspace/code.html:401-402`.
 */
export const DRAG_SCALE = 0.012

/** Tint used when a file declares no staging colour. */
export const FALLBACK_TINT = 0x1a73e8

/** Initial rotation of the selected models, in degrees (`code.html:581`). */
export const INITIAL_ROTATION = { x: 0, y: 25, z: 0 } as const

/** Standard-material values shared by every procedural frame part (`code.html:196`). */
export const FRAME_MATERIAL = { roughness: 0.34, metalness: 0.18 } as const
