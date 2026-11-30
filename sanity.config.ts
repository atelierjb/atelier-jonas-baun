"use client";

/**
 * The Studio, mounted at `/studio` by `app/studio/[[...tool]]/page.tsx`.
 * `"use client"` is required — the Studio is a client-side app, and without it
 * Next tries to evaluate this config on the server.
 */
import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { visionTool } from "@sanity/vision";
import { apiVersion, dataset, projectId } from "./sanity/env";
import { schemaTypes } from "./sanity/schemas";
import { structure } from "./sanity/structure";

const SINGLETONS = new Set(["info", "cv"]);

export default defineConfig({
    basePath: "/studio",
    title: "Atelier Jonas Baun",
    projectId,
    dataset,
    plugins: [structureTool({ structure }), visionTool({ defaultApiVersion: apiVersion })],
    schema: {
        types: schemaTypes,
        // A singleton must not be creatable from the global "+" menu.
        templates: (templates) => templates.filter(({ schemaType }) => !SINGLETONS.has(schemaType)),
    },
    document: {
        // …nor deleted, duplicated or unpublished out from under the site.
        actions: (actions, { schemaType }) =>
            SINGLETONS.has(schemaType)
                ? actions.filter(({ action }) => action === "publish" || action === "discardChanges" || action === "restore")
                : actions,
    },
});
