/**
 * The two glyphs that appeared verbatim in more than one component.
 *
 * Both are Lucide paths, kept inline rather than pulled from a package: three
 * icons don't justify a dependency, and the plus in particular is drawn on a
 * deliberately tight viewBox that a library import would not preserve.
 */

/**
 * The + that rotates to a × — the site's one recurring control, on the info
 * toggle, on every project card, and (smaller) on each accordion row.
 *
 * `overflow-visible` is required by the tight 14-unit viewBox: the square
 * linecaps extend 0.75 units past each end of the path and would otherwise clip.
 *
 * Stroke width is in viewBox units, so it renders scaled by width/viewBox — the
 * two entries below are the hand-picked pairs that keep the glyph from getting
 * lighter as it gets smaller. 1.5 at 18px paints 1.93px; 2.75 at 9px paints
 * 1.77px, deliberately a shade lighter so the small plus doesn't read as bold
 * beside body text. Closed set: a third size means re-tuning the stroke, which
 * is a design decision and belongs here rather than at a call site.
 */
const PLUS_STROKE = {
    18: "1.5",
    9: "2.75",
} as const;

export function PlusIcon({
    size = 18,
    ref,
}: {
    size?: keyof typeof PLUS_STROKE;
    ref?: React.Ref<SVGSVGElement>;
}) {
    return (
        <svg
            ref={ref}
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="5 5 14 14"
            fill="none"
            stroke="currentColor"
            strokeWidth={PLUS_STROKE[size]}
            strokeLinecap="square"
            strokeLinejoin="round"
            className="overflow-visible"
        >
            <path d="M5 12h14" />
            <path d="M12 5v14" />
        </svg>
    );
}

/**
 * The ↗-in-a-box that marks an outbound link.
 *
 * `mb-[1px]` is an optical nudge, not a grid slip: the icon's box is centred on
 * its own bounding box while the type beside it sits on a baseline, so it reads
 * a pixel high without it. Kept as an arbitrary value on purpose — a 1px optical
 * correction is not a spacing decision and does not belong on the scale.
 */
export function ExternalLinkIcon({ size = 12 }: { size?: 10 | 12 }) {
    return (
        <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mb-[1px] shrink-0"
        >
            <path d="M15 3h6v6" />
            <path d="M10 14 21 3" />
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        </svg>
    );
}
