import type { StructureResolver } from "sanity/structure";
import { orderableDocumentListDeskItem } from "@sanity/orderable-document-list";
import { CaseIcon } from "@sanity/icons/Case";
import { InfoOutlineIcon } from "@sanity/icons/InfoOutline";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";

/**
 * The cases, in marquee order (drag to reorder), then the two singletons: the
 * info document and the CV. Singletons are opened by a fixed id rather than
 * listed, so there is no way to end up with two.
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
            S.listItem()
                .title("CV")
                .icon(DocumentTextIcon)
                .child(S.document().schemaType("cv").documentId("cv").title("CV")),
        ]);
