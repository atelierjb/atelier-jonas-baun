/**
 * Joins class strings, dropping falsy entries.
 *
 * Deliberately not `tailwind-merge`: appending rather than merging is what keeps
 * the primitives' escape hatch narrow. A call site can add layout (`col-span-2`,
 * `mb-10`) but cannot quietly out-specify a primitive's own appearance, because
 * a later duplicate utility doesn't win — CSS source order does. If you find
 * yourself needing to override a primitive's colour or padding, that's a missing
 * variant, not a missing merge.
 */
export function cn(...classes: (string | false | null | undefined)[]) {
    return classes.filter(Boolean).join(" ");
}
