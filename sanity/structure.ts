import type { StructureResolver } from "sanity/structure";
import { orderableDocumentListDeskItem } from "@sanity/orderable-document-list";
import { CaseIcon } from "@sanity/icons/Case";
import { InfoOutlineIcon } from "@sanity/icons/InfoOutline";

/**
 * Two entries, because the site has two kinds of content: the cases, in marquee
 * order (drag to reorder), and the one info document. The info is opened by a
 * fixed id rather than listed, so there is no way to end up with two.
 */
export const structure: StructureResolver = (S, context) =>
    S.list()
        .title("Content")
        .items([
            orderableDocumentListDeskItem({ type: "project", title: "Cases", icon: CaseIcon, S, context }),
            S.listItem()
                .title("Info")
                .icon(InfoOutlineIcon)
                .child(S.document().schemaType("info").documentId("info").title("Info")),
        ]);
