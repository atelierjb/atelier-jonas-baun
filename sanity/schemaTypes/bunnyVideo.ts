import { defineField, defineType } from "sanity";
import { PlayIcon } from "@sanity/icons/Play";
import BunnyVideoInput from "../components/BunnyVideoInput";

/**
 * A Bunny Stream video plus the frame chosen to stand in for it.
 *
 * Only the guid is stored, never a URL — `lib/bunny.ts` derives every path from
 * it, so the pull zone stays configured in one place. `poster` and `posterTime`
 * are written together by the cover picker and cleared together by its reset;
 * neither is meant to be edited by hand, which is why the whole object renders
 * through `BunnyVideoInput` rather than as three fields.
 */
export const bunnyVideo = defineType({
    name: "bunnyVideo",
    title: "Video",
    type: "object",
    icon: PlayIcon,
    components: { input: BunnyVideoInput },
    fields: [
        defineField({
            name: "guid",
            title: "Bunny guid",
            type: "string",
            validation: (rule) =>
                rule
                    .required()
                    .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, {
                        name: "Bunny guid",
                    }),
        }),
        defineField({ name: "poster", title: "Cover", type: "image" }),
        defineField({ name: "posterTime", title: "Cover time (s)", type: "number" }),
    ],
});
