/**
 * A wrapping row of Tags. The only layout the chips are ever used in, and the
 * last string in the codebase that appeared three times identically.
 *
 * Deliberately takes children rather than an items array: the three call sites
 * map over different shapes (plain strings for roles and stack, {name, url} for
 * features), and an API that swallowed all three would be doing more explaining
 * than the map it replaced.
 */
export default function TagList({ children }: { children: React.ReactNode }) {
    return <div className="flex flex-wrap gap-1">{children}</div>;
}
