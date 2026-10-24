import { PortableText, type PortableTextBlock, type PortableTextComponents } from "next-sanity";
import TextLink from "./TextLink";

/**
 * Info-panel prose from Sanity: paragraphs and links, the only two things the
 * `info` schema lets an editor write. Unstyled on purpose. The caller's wrapper
 * sets the type and indent (`text-indent` inherits into each `<p>`), so the
 * same blocks can sit at `text-lead` in the intro and `text-body` elsewhere.
 */
const components: PortableTextComponents = {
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

export default function RichText({ value }: { value: PortableTextBlock[] }) {
    return <PortableText value={value} components={components} />;
}
