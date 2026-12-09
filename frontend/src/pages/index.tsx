import { createFileRoute, redirect } from '@tanstack/react-router'

/**
 * Landing route.
 *
 * The Stitch deliverable had no index page — its entry point was the folder browser
 * (`stitch/project_folders_directory/code.html`), which is where a library starts. Redirecting here
 * reproduces that without inventing a home screen the design system does not define.
 */
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/folders' })
  },
})
