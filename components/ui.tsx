import { PortableText, type PortableTextBlock, type PortableTextComponents } from "next-sanity";

/**
 * The small building blocks the info panel and the project cards are made of.
 * Each has a fixed set of looks; a call site can position one (`Field` takes a
 * `className` for that) but not restyle it — a new look is a new variant here.
 *
 * `data-reveal` marks a row of text: the card and the info panel stagger these as they open.
 */

/** Joins class strings, dropping falsy ones. */
function cn(...classes: (string | false | null | undefined)[]) {
    return classes.filter(Boolean).join(" ");
}

/** A 9px micro-caps label with its content beneath: every row of a project card. */
export function Field({
    label,
    className,
    children,
}: {
    label: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div data-reveal className={cn("flex flex-col gap-1", className)}>
            <p className="text-label uppercase text-muted">{label}</p>
            {children}
        </div>
    );
}

/**
 * A section of the info panel: its title in the first column, its content across
 * the rest. Three columns until `xl`, as a quarter of the panel is too narrow
 * for the titles before that. On phones the title sits above the content, in
 * grey to set it apart.
 */
export function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div data-reveal className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-2.5">
            <p className="text-muted sm:text-foreground">{label}</p>
            {/* Paragraphs are indented, like the intro; a list sets its own indent. */}
            <div className="sm:col-span-2 xl:col-span-3 wrap-break-word [&>p]:indent-5">
                {children}
            </div>
        </div>
    );
}

/** A small filled chip (roles, stack, mentions). With `href` it becomes an outbound link. */
export function Tag({ children, href }: { children: React.ReactNode; href?: string }) {
    const chip = (
        <div
            className={cn(
                "flex w-fit h-fit justify-center items-center px-2 py-1 rounded-chip bg-chip text-chip-foreground",
                href && "gap-1.5 cursor-pointer hover:bg-chip-hover transition-colors"
            )}
        >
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

/** The wrapping row Tags always sit in. */
export function TagList({ children }: { children: React.ReactNode }) {
    return <div className="flex flex-wrap gap-1">{children}</div>;
}

/** An inline link that fades on hover. Opens in a new tab unless `external={false}` (mailto). */
export function TextLink({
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
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="w-fit hover:text-hover transition-colors"
        >
            {children}
        </a>
    );
}

/**
 * Info-panel prose from Sanity: paragraphs and links only. Unstyled — the
 * wrapper sets size and indent, so the same blocks work at any text size.
 */
const richTextComponents: PortableTextComponents = {
    block: { normal: ({ children }) => <p>{children}</p> },
    marks: {
        link: ({ value, children }) => {
            const href: string = value?.href ?? "";
            return (
                <TextLink href={href} external={!href.startsWith("mailto:")}>
                    {children}
                </TextLink>
            );
        },
    },
};

export function RichText({ value }: { value: PortableTextBlock[] }) {
    return <PortableText value={value} components={richTextComponents} />;
}

/**
 * The + that rotates to a × (info toggle, cards, accordion rows).
 *
 * The viewBox is cropped tight, so `overflow-visible` keeps the square line
 * caps from clipping. Stroke width scales with the icon, so each size has its
 * own, tuned by eye to sit just under the weight of the text beside it.
 */
const PLUS_STROKE = {
    18: "1.67",
    9: "3",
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

/** The ↗ that marks an outbound link. `mb-[1px]` lines it up optically with the text. */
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
