/**
 * Deterministic part tints for derived assemblies.
 *
 * Drawn from the palette the Stitch fixtures already use for models
 * (`stitch/stl_visualizer_workspace/code.html:179-183` and
 * `stitch/multi_model_assembly_alignment_studio/code.html:178-182`), so a derived part is coloured
 * with a source-endorsed value rather than an invented one. Index-based assignment keeps colours
 * stable across renders.
 *
 * @module features/assembly/tintRamp
 */
export const TINT_RAMP = [0x1a73e8, 0x475e8c, 0x9e4300, 0x005bbf] as const
