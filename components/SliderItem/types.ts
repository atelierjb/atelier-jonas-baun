/**
 * The shape of one entry in `data/projects.json`.
 *
 * Kept in a `.ts` module, not beside a component: a type file cannot contain
 * JSX, so the compiler enforces that the content shape stays free of markup.
 * Add a field here and in the JSON together — nothing validates them at runtime.
 */
export interface Project {
    id: number;
    title: string;
    description: string;
    year: number;
    /** "full" — full-bleed, sharp corners · "contained" — padded, 7:5. */
    type: string;
    visuals?: {
        type: string;
        /**
         * Bunny Stream guid, not a URL. Every path is built from it by
         * `lib/bunny.ts`, so the pull zone lives in exactly one place.
         */
        guid: string;
    }[];
    link: { text?: string; url?: string };
    /** Flags a recent project; present on every entry in the JSON. */
    new?: boolean;
    collaborator?: {
        title?: string;
        name?: string;
        url?: string;
    } | null;
    tags: {
        stack: string[];
        role: string[];
    };
    features: {
        name: string;
        url: string;
    }[];
}

/** What `useProjectMedia` resolves for a card's first visual. */
export interface ProjectMedia {
    visual: { type: string; guid: string } | null;
    /**
     * The poster, painted immediately and never removed. It is what the card
     * shows before the video has decoded a frame — without it, that gap paints
     * the card background, which is the flicker this layer exists to prevent.
     */
    poster: string | null;
    /**
     * Null under reduced motion, where no video bytes are fetched at all: the
     * poster is already on screen, so there is nothing to fall back to.
     * Otherwise the hook assigns it to the element on first approach — it is
     * deliberately not rendered as an attribute.
     */
    src: string | null;
    reduceMotion: boolean;
}
