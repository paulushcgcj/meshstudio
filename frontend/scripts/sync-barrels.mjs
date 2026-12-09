import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

/** Regenerates per-component barrels so they track the current exported surface. */
function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

const files = walk('src/components')
  .concat(walk('src/features'))
  .filter((f) => f.endsWith('.tsx') && !f.includes('.unit.test.'))

let updated = 0
for (const file of files) {
  const dir = dirname(file)
  const name = basename(file, '.tsx')
  // A component barrel only exists where the folder is named after its component file.
  if (basename(dir) !== name) continue

  const source = readFileSync(file, 'utf8')
  const types = [...source.matchAll(/^export (?:interface|type) (\w+)/gm)]
    .map((m) => m[1])
    .filter((t) => t !== name)

  const barrel =
    `export { ${name} } from './${name}'\n` +
    (types.length
      ? `export type { ${[...new Set(types)].join(', ')} } from './${name}'\n`
      : '')

  const target = join(dir, 'index.ts')
  if (!existsSync(target) || readFileSync(target, 'utf8') !== barrel) {
    writeFileSync(target, barrel)
    updated += 1
  }
}

console.log(`updated ${updated} barrels`)
