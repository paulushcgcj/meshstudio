/**
 * Joins class names, dropping falsy entries.
 *
 * The Stitch screens interpolate conditionals straight into template literals; this keeps the same
 * class strings readable while never emitting `undefined` into `class`.
 *
 * @module lib/cx
 */

/** Concatenates defined class fragments into a single `class` value. */
export function cx(...parts: readonly (string | false | null | undefined)[]): string {
  return parts.filter((part) => Boolean(part)).join(' ')
}
