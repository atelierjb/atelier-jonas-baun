import type { BunnyVideo } from "@/lib/bunny";

/**
 * The shape of one case, as `PROJECTS_QUERY` in `sanity/lib/queries.ts`
 * projects it.
 *
 * Kept in a `.ts` module, not beside a component: a type file cannot contain
 * JSX, so the compiler enforces that the content shape stays free of markup.
 * Change a field here and in the query together — nothing validates the
 * projection against this at runtime.
 */
export interface Project {
    /** The Sanity document `_id`. */
    id: string;
    title: string;
    description: string;
    year: number;
    /** "full" — full-bleed, sharp corners · "contained" — padded, 7:5. */
    type: string;
    /**
     * A Bunny Stream guid and its picked cover, not URLs. Every path is built
     * by `lib/bunny.ts`, so the pull zone lives in exactly one place. The query
     * only returns cases that have one, but the type stays honest.
     */
    video: BunnyVideo | null;
    link: { text?: string; url?: string };
    /** Flags a recent project. Not read by any component yet. */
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

/** What `useProjectMedia` resolves for a card's video. */
export interface ProjectMedia {
    video: BunnyVideo | null;
    /**
     * The poster, painted immediately and hidden once the video has painted a
     * frame. It is what the card shows before then — without it, that gap
     * paints the card background, which is the flicker this layer exists to
     * prevent.
     */
    poster: string | null;
    /** Resized candidates of `poster`, or null when it cannot be resized. */
    posterSrcSet: string | null;
    /**
     * Null under reduced motion, where no video bytes are fetched at all: the
     * poster is already on screen, so there is nothing to fall back to.
     * Otherwise the hook assigns it to the element on first approach — it is
     * deliberately not rendered as an attribute.
     */
    src: string | null;
    reduceMotion: boolean;
}
