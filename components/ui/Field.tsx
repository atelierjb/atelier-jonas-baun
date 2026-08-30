import { cn } from "./cn";
import Label from "./Label";

/**
 * A Label with its content beneath it — the unit that every block of the info
 * panel and every row of a project card is built from.
 *
 * `density` is the card/panel distinction and nothing else: the card packs more
 * rows into a fixed aspect ratio, so its stacks sit 2px tighter. Two values, and
 * the set is closed — a third would mean the layout is being nudged rather than
 * chosen.
 */
const DENSITY = {
    default: "gap-1.5",
    compact: "gap-1",
} as const;

export default function Field({
    label,
    density = "default",
    className,
    children,
}: {
    label: string;
    density?: keyof typeof DENSITY;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div className={cn("flex flex-col", DENSITY[density], className)}>
            <Label>{label}</Label>
            {children}
        </div>
    );
}
