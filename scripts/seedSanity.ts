/**
 * One-off: moves the content that lived in code into Sanity.
 *
 *     npx sanity exec scripts/seedSanity.ts --with-user-token
 *
 * Uses your CLI login, so no write token exists anywhere. Idempotent: every
 * document has a fixed id and is written with createOrReplace, so a rerun
 * resets the dataset's copy of these documents to exactly this.
 */
import { getCliClient } from "sanity/cli";
import { LexoRank } from "lexorank";
import projects from "../data/projects.json";
import { SERVICES } from "../data/services";

const client = getCliClient({ apiVersion: "2026-10-01" });

const slug = (s: string) =>
    s
        .toLowerCase()
        .replace(/æ/g, "ae")
        .replace(/ø/g, "o")
        .replace(/å/g, "a")
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

type Span = { _type: "span"; _key: string; text: string; marks: string[] };

const span = (_key: string, text: string, marks: string[] = []): Span => ({ _type: "span", _key, text, marks });

const block = (_key: string, children: Span[], markDefs: object[] = []) => ({
    _type: "block",
    _key,
    style: "normal",
    markDefs,
    children,
});

const paragraphs = (prefix: string, texts: string[]) =>
    texts.map((text, i) => block(`${prefix}${i}`, [span(`${prefix}${i}s`, text)]));

let rank = LexoRank.middle();

const projectDocs = projects.map((p) => {
    const doc = {
        _id: `project-${slug(p.title)}`,
        _type: "project",
        title: p.title,
        year: p.year,
        description: p.description,
        link: p.link,
        layout: p.type,
        video: { _type: "bunnyVideo", guid: p.visuals[0].guid },
        ...(p.collaborator && "name" in p.collaborator && { collaborator: p.collaborator }),
        roles: p.tags.role,
        stack: p.tags.stack,
        features: p.features.map((f) => ({ _type: "feature", _key: slug(f.name), ...f })),
        new: p.new,
        orderRank: rank.toString(),
    };
    rank = rank.genNext();
    return doc;
});

const info = {
    _id: "info",
    _type: "info",
    intro: paragraphs("intro", [
        "Atelier Jonas Baun is the independent practice of, you guessed it, me Jonas Baun! I build bespoke frontend and full-stack web solutions, then take them past merely implemented into a cohesive experience.",
        "Simplicity has always been at the core of my practice, being intentional about what’s essential in order to achieve clarity. It isn’t just an aesthetic preference. I apply it the same way to a layout and to a component’s interactions: everything has to earn its place.",
        "My foundation as a designer gives me an intuition for more than how a design looks: it’s knowing which easing curve makes an interaction feel right, and caring enough to adjust it until it does.",
    ]),
    services: SERVICES.map(({ id, title, description }) => ({ _type: "service", _key: id, title, description })),
    contact: [
        block(
            "contact0",
            [
                span("contact0s", "Currently taking on new projects. Feel free to reach out at: "),
                span("contact0m", "atelier@jonasbaun.com", ["mail"]),
            ],
            [{ _type: "link", _key: "mail", href: "mailto:atelier@jonasbaun.com" }]
        ),
    ],
    experience: paragraphs("experience", [
        "I hold a master's degree from The Royal Danish Academy's School of Design, and have worked in design at e-Types, Playtype and Grilli Type.",
        "Technology ran alongside it the whole time: I taught myself to build the things I designed, and since 2024 that's been my primary focus.",
    ]),
    stack: "React, Next.js, TypeScript, JavaScript, CSS, Tailwind CSS, GSAP, (Framer) Motion, Sanity, WordPress, Shopify Liquid, Figma, Adobe After Effects, Blender.",
    links: [
        { label: "Mail", url: "mailto:atelier@jonasbaun.com" },
        { label: "LinkedIn", url: "https://www.linkedin.com/in/jonasbaun" },
        { label: "Instagram", url: "https://www.instagram.com/jonasbaun" },
        { label: "GitHub", url: "https://github.com/atelierjb" },
    ].map((link) => ({ _type: "profileLink", _key: slug(link.label), ...link })),
    office: ["c/o On Display", "Tagensvej 94A", "Copenhagen", "Denmark"],
};

const tx = client.transaction();
for (const doc of projectDocs) tx.createOrReplace(doc);
tx.createOrReplace(info);

tx.commit().then(
    (res) => console.log(`Wrote ${res.results.length} documents: ${projectDocs.length} cases + info.`),
    (err) => {
        console.error(err);
        process.exit(1);
    }
);
