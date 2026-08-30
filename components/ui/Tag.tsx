import { cn } from "./cn";
import { ExternalLinkIcon } from "./icons";

/**
 * The small filled chip used for roles, stack entries and publication mentions.
 * 17 copies before extraction, across two files.
 *
 * Passing `href` switches it to the link variant: it gains a hover fill and the
 * outbound icon, and renders as an anchor. That's the whole API — the variant
 * set is closed, so a chip cannot acquire a one-off colour at a call site.
 *
 * No `className` either: Tags are laid out by `TagList`, so their position is
 * not the caller's to set.
 */
const VARIANT = {
    static: "",
    link: "gap-1.5 cursor-pointer hover:bg-chip-hover transition-colors",
} as const;

const BASE =
    "flex w-fit h-fit justify-center items-center px-2 py-1 rounded-chip bg-chip text-chip-foreground";

export default function Tag({
    children,
    href,
}: {
    children: React.ReactNode;
    href?: string;
}) {
    const variant = href ? "link" : "static";

    const chip = (
        <div className={cn(BASE, VARIANT[variant])}>
            {href && <ExternalLinkIcon size={10} />}
            <p className="text-label uppercase text-nowrap">{children}</p>
        </div>
    );

    if (!href) return chip;

    return (
        <a href={href} target="_blank" rel="noopener noreferrer">
            {chip}
        </a>
    );
}
