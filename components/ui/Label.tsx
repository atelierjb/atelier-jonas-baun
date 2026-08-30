/**
 * The 9px micro-caps that title every block of information — "Project",
 * "Deliverables", "Stack", "Contact". The single most repeated string in the
 * codebase before extraction (15 copies across two files).
 *
 * Carries no line-height: `text-label` sets size and tracking only, so the
 * label inherits its parent's ratio and label stacks keep their current rhythm.
 *
 * No `className`: a Label is always rendered by `Field`, which owns where it
 * sits. There is nothing legitimate for a call site to override here.
 */
export default function Label({ children }: { children: React.ReactNode }) {
    return <p className="text-label uppercase text-muted">{children}</p>;
}
