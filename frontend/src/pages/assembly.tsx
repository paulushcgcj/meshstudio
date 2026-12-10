import { useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ScreenFallback } from '../components/chrome/ScreenFallback'
import { AssemblyStudio } from '../features/assembly/AssemblyStudio'
import { useAssembly, useProjectFiles, useProjectMeta } from '../data/queries'
import type { AssemblyPart, ProjectFile } from '../data/types'
import { TINT_RAMP } from '../features/assembly/tintRamp'
import { validateProjectSearch } from '../lib/search'
import { fallbackProjectMeta } from '../lib/fallbackMeta'

/**
 * `/assembly` — Multi-Model Assembly & Alignment Studio.
 *
 * The contract says a project with no declared assembly answers `assembly_not_found`
 * (`10-topics/backend-api-contract.md`, endpoint 7). Rather than dead-ending the route, parts are
 * derived from the file list so every card on the folder screen can open this view; a declared
 * assembly always wins.
 */
export const Route = createFileRoute('/assembly')({
  validateSearch: validateProjectSearch,
  component: AssemblyRoute,
})

/** Deterministic stand-in placements: rails laid out around the plate origin. */
function derivePlacement(index: number): AssemblyPart['arrangements'] {
  const angle = (index * Math.PI) / 3
  const radius = 0.7 + (index % 2) * 0.35
  const assembled = { x: Math.cos(angle) * radius, y: 0, z: Math.sin(angle) * radius }
  const exploded = { x: assembled.x * 1.6, y: 0.2, z: assembled.z * 1.6 }
  const diagonal = { x: assembled.x * 0.8, y: 0, z: assembled.z * 0.8 }

  return {
    assembled: { position: assembled, rotationYDeg: 0 },
    diagonal: { position: diagonal, rotationYDeg: 45 },
    exploded: { position: exploded, rotationYDeg: 0 },
  }
}

/** Builds an assembly from model files when the project declares none. */
function partsFromFiles(files: readonly ProjectFile[]): readonly AssemblyPart[] {
  const models = files.filter((file) => file.kind === 'model')
  const longest = models.reduce((max, file) => Math.max(max, file.triangleCount ?? 0), 0)

  return models.map((file, index) => {
    const share = longest > 0 ? (file.triangleCount ?? 0) / longest : 0.5
    const length = 0.9 + share * 1.1

    return {
      id: file.id,
      fileId: file.id,
      name: file.name,
      quantity: 1,
      tint: TINT_RAMP[index % TINT_RAMP.length],
      sizeSceneUnits: { w: length, h: 0.22, d: 0.2 },
      initiallySelected: index < 4,
      arrangements: derivePlacement(index),
    }
  })
}

/** Fallback plate snap/compensation used when no assembly document declares them. */
const DEFAULT_SNAP_MM = 5
const DEFAULT_XY_COMP_MM = 0.1

function AssemblyRoute() {
  const { project: address } = Route.useSearch()
  const assembly = useAssembly(address)
  const files = useProjectFiles(address)
  const meta = useProjectMeta(address)

  const allFiles = useMemo(
    () => files.data?.pages.flatMap((page) => page.items) ?? [],
    [files.data],
  )
  const derived = useMemo(() => partsFromFiles(allFiles), [allFiles])


  if (!address) {
    return (
      <ScreenFallback
        state="error"
        backHref="/folders"
        message="No project selected. Open a project from the folders screen."
      />
    )
  }
  if (meta.error || files.error) {
    return (
      <ScreenFallback
        state="error"
        backHref="/folders"
        message={`No project folder found at ${address}.`}
      />
    )
  }

  const parts = assembly.data?.parts ?? derived
  const canLoadMoreFiles = !assembly.data && (files.hasNextPage ?? false)
  const isLoading = meta.isPending || files.isPending || assembly.isPending
  if (parts.length === 0 && !canLoadMoreFiles && !files.isPending && !assembly.isPending) {
    return (
      <ScreenFallback
        state="error"
        backHref="/folders"
        message="This project folder contains no 3D models to arrange."
      />
    )
  }

  return (
    <AssemblyStudio
      key={address}
      address={address}
      meta={meta.data ?? fallbackProjectMeta(address)}
      parts={parts}
      snapMm={assembly.data?.defaults.snapMm ?? DEFAULT_SNAP_MM}
      initialXYCompensationMm={
        assembly.data?.defaults.xyContourCompensationMm ?? DEFAULT_XY_COMP_MM
      }
      isLoading={isLoading}
      hasMoreFiles={canLoadMoreFiles}
      isLoadingMoreFiles={files.isFetchingNextPage}
      onLoadMoreFiles={() => {
        void files.fetchNextPage()
      }}
    />
  )
}
