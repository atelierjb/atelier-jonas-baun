/**
 * An inline link that fades toward `hover` on hover. Always `w-fit`, so the hit
 * area matches the glyphs rather than the column.
 *
 * External by default — every link on the site leaves it. `mailto:` targets pass
 * `external={false}` so they don't get a pointless target="_blank".
 *
 * No `className`: nothing passed one, and an open seam nothing uses is an
 * invitation to the drift the closed variant sets exist to prevent. If a caller
 * genuinely needs to position a link, add it back deliberately.
 */
export default function TextLink({
    href,
    external = true,
    children,
}: {
    href: string;
    external?: boolean;
    children: React.ReactNode;
}) {
    return (
        <a
            href={href}
            {...(external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
            className="w-fit hover:text-hover transition-colors"
        >
            {children}
        </a>
    );
}
