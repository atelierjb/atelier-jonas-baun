# Atelier Jonas Baun

The portfolio site for Atelier Jonas Baun, a design and development practice in Copenhagen — [jonasbaun.com](https://www.jonasbaun.com).

One page: a draggable, auto-playing marquee of project videos, and an info view that shrinks the whole site into a miniature beside the text. Content is edited in Sanity; videos are served from Bunny Stream.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · GSAP · Sanity (Studio at `/studio`) · Bunny Stream · Plausible

## Overview

Where the content comes from, and how it reaches a visitor:

```mermaid
flowchart LR
    editor([Editor]) -->|"writes text, orders cases,<br/>picks cover frames"| studio["Sanity Studio<br/>/studio"]
    editor -->|uploads screen recordings| bunny[("Bunny Stream<br/>MP4 videos")]
    studio --> sanity[("Sanity<br/>cases + info + CV")]

    sanity --> fetch["sanity/fetch.ts<br/>getProjects() · getInfo() · getCv()"]
    fetch --> layout["app/(site)/layout.tsx<br/>info view, header, JSON-LD"]
    fetch --> page["app/(site)/page.tsx<br/>the marquee"]
    fetch --> files["llms.txt · robots · sitemap"]
    fetch --> agents["agents.md · /mcp<br/>for AI agents"]

    layout --> html["HTML, rendered on the server<br/>refreshed every 60s"]
    page --> html
    html --> visitor([Visitor])

    bunny -->|"videos (URLs from lib/bunny.ts)"| visitor
    sanity -->|cover images, resized| visitor
```

What renders what, grouped by folder:

```mermaid
flowchart LR
    layout["app/(site)/layout.tsx"]

    subgraph info["components/info/"]
        direction TB
        provider["InfoProvider<br/>open/closed state"]
        shell["InfoShell<br/>shrinks the site"]
        toggle["InfoToggle<br/>the + button"]
        panel["InfoPanel<br/>the info text"]
        services["ServicesAccordion"]
    end

    subgraph site["components/site/"]
        direction TB
        header["Header<br/>wordmark + scramble"]
        jsonld["StructuredData<br/>JSON-LD"]
    end

    page["app/(site)/page.tsx"]

    subgraph projects["components/projects/"]
        direction TB
        index["ProjectIndex<br/>hidden text list"]
        marquee["ProjectMarquee<br/>+ useMarquee"]
        card["ProjectCard × 12"]
        visual["ProjectVisual<br/>+ useProjectMedia"]
        details["ProjectDetails"]
    end

    layout --> provider
    layout --> jsonld
    provider --> shell
    provider --> toggle
    shell --> header
    shell --> panel
    panel --> services
    shell --> page
    page --> index
    page --> marquee
    marquee --> card
    card --> visual
    card --> details
```

`components/ui.tsx` (the small shared building blocks) is used by the info panel and the cards. *Project structure* and *How it works* below explain each piece.

## Getting started

```bash
npm install
npm run dev
```

- Site: http://localhost:3000
- Studio: http://localhost:3000/studio (log in with a Sanity account that is a member of project `pvrqvvv0`)

**Fonts:** FT Kunst Grotesk is licensed, so it isn't in the repository. `npm run dev` and `npm run build` first run `scripts/fetch-fonts.mjs`, which downloads it to `public/fonts/` (gitignored) from `FONTS_BASE_URL`, a private address set on Vercel. Without that variable, put `FTKunstGrotesk-Bold.woff2` in `public/fonts/` yourself; the scripts stop with a message if it's missing.

Nothing else needs a `.env`: the Sanity project and the Bunny pull zone fall back to the live values. To point elsewhere, set any of:

| Variable | Default |
|---|---|
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | `pvrqvvv0` |
| `NEXT_PUBLIC_SANITY_DATASET` | `production` |
| `NEXT_PUBLIC_BUNNY_PULL_ZONE` | `vz-4a5cdc65-e19.b-cdn.net` |
| `FONTS_BASE_URL` | none (private; see *Fonts* above) |

## Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build. There is no test suite, so this (with `typecheck` and `lint`) is the correctness check |
| `npm run typecheck` | TypeScript only, in seconds |
| `npm run lint` | ESLint |
| `npm run start` | Serve the production build |
| `npx sanity documents validate -y` | Check every document in the dataset against the schema |

## Project structure

```
app/
  (site)/
    layout.tsx        page shell: fonts, metadata, info view, analytics
    page.tsx          the home page: fetches the cases, renders the marquee
    globals.css       design tokens (colours, type, radius) and the few CSS utilities
  studio/             the Sanity Studio route, with its own bare layout
  llms.txt/  robots.ts  sitemap.ts       generated text files for crawlers
  agents.md/          the profile, CV and work as one Markdown page for agents
  mcp/                the same as a read-only MCP server

components/
  projects/            everything about the cases
    ProjectMarquee.tsx   the marquee's markup
    useMarquee.ts        everything that moves it: auto-play, drag, wheel, snapping
    ProjectCard.tsx      one card, and its open/close animation
    ProjectVisual.tsx    a card's cover image + video
    ProjectDetails.tsx   a card's text (shown when open)
    useProjectMedia.ts   when a card's cover and video load, and when it plays
    ProjectIndex.tsx     the cases as hidden text, for keyboards, screen readers and crawlers
  info/                the info view
    InfoContext.tsx      its open/closed state, shared with the header and marquee
    InfoShell.tsx        shrinks the whole site into the miniature
    InfoPanel.tsx        the info text
    InfoToggle.tsx       the + button that opens it
    ServicesAccordion.tsx  the services list inside the info text
  site/                rendered once by the layout
    Header.tsx           the wordmark, its text scramble (on load and on hover) and the scroll bar
    StructuredData.tsx   schema.org JSON-LD for search engines
  ui.tsx               small building blocks shared by all: Field, InfoRow, Tag, TagList, TextLink, RichText, icons

lib/
  agents.ts           the Markdown that agents.md and the MCP tools return
  bunny.ts            every video and cover URL (Bunny Stream + Sanity images)
  marqueeProgress.ts  how far the marquee is through its loop, for the header's scroll bar
  reducedMotion.ts    the "reduce motion" setting, readable from GSAP and React
  site.ts             site name, URL, description

sanity/
  fetch.ts            the client, the queries, the data types, getProjects(), getInfo() and getCv()
  schemas/            what editors can write: project, info, cv, bunnyVideo
  structure.ts        the Studio's sidebar ("Cases", "Info", "CV")
  BunnyVideoInput.tsx the Studio's video field, with the cover-frame picker
  env.ts              project id, dataset, API version

public/fonts/         the licensed font, fetched before dev/build (gitignored)
scripts/
  fetch-fonts.mjs     downloads missing licensed fonts from FONTS_BASE_URL

sanity.config.ts      Studio config
```

## How it works

### A page load

1. `app/(site)/layout.tsx` fetches the **info** document and `app/(site)/page.tsx` fetches the **cases**, both through `sanity/fetch.ts`. Fetches are cached and refreshed every 60 seconds, so a published edit is live within a minute (no webhook, no redeploy).
2. Everything is rendered on the server, including the marquee's cards and (source-less) videos, so the first screen arrives in the HTML. Only the first card's cover image is in the HTML; the rest load as their cards approach (see *Videos*).
3. The + fades in from CSS (`reveal-on-load` in `globals.css`), so it doesn't wait for JavaScript; so does the marquee from `md`. On a phone the marquee and the header's wordmark are visible from the first paint (the first cover and the wordmark are the largest paints there, and any fade delays them); once JavaScript has loaded, a scramble passes through the wordmark as a wave. From `md` the wordmark is instead hidden until then, and revealed with a text scramble. After that, the letters nearest the mouse scramble as it moves over the wordmark.
4. After hydration, GSAP takes over the marquee, and each card loads its video as it approaches the screen.

### The marquee (`components/projects/`)

One infinite GSAP tween drives a `progress` value from 0 to 1, and each card is positioned from it. Every input moves that same tween: auto-play (after 30 seconds without interaction), dragging (GSAP `Draggable` with momentum, created once the browser is idle after load), the mouse wheel, and the snap that centres a card on phones (a throw is aimed at a card from the start, so it lands in one movement). Each converts a distance in pixels into a distance on the timeline (`timeDelta`).

The same `progress` drives the thin vertical blue bar over the wordmark (`Header.tsx`, through `lib/marqueeProgress.ts`): a playhead that crosses the wordmark once per loop, fading out at one end and in at the other. It shows only while a visitor scrolls or drags the marquee; when the marquee moves by itself (auto-play, or moving to a card being opened) it stays hidden but keeps its position up to date.

Each card wraps around on its own once it is fully off screen, so the video you are watching is never swapped for a copy. Tabbing to a card off screen moves the marquee to it. With fewer than 10 cases, the list repeats so the loop is always wider than the screen.

### A card (`components/projects/ProjectCard.tsx`)

A card is closed (a big visual) or open (a thumbnail plus text). The switch is a GSAP **Flip** animation: the card records its layout before the change and animates from it.

The card closes from its ×, its thumbnail, Escape, or by scrolling or dragging the marquee (a wheel nudge under 10px doesn't count).

Opening a card also moves the marquee if needed: phones centre the card, and from `md` a card that is partly off screen slides fully into view (one that already fits stays put).

A case's `type` is `full` (edge to edge, sharp corners) or `contained` (padded, 7:5). Visuals have 8px **squircle** corners (iOS-style continuous corners, a CSS mask; see DESIGN.md).

### Videos (`useProjectMedia.ts`, `lib/bunny.ts`)

Videos are plain MP4s from Bunny Stream in a `<video>` tag, with no player library. Sanity stores only each video's **guid**; `lib/bunny.ts` builds every URL from it.

- **Loading:** a card gets its video `src` once 10% of it is on screen, starts playing from 25%, and pauses below 10% again. Loading earlier (a screen-width ahead) meant five videos (~35 MB) at load on a desktop; the cover shows the video's first frame meanwhile, so the wait is invisible. This is done with IntersectionObservers, because the marquee scrolls sideways and the browser's own lazy-loading only looks at vertical scrolling.
- **The cover:** an `<img>` sits under the video and shows until the video has drawn its first frame, then hides. Only the first card's cover is in the HTML (preloaded at high priority, with the 2nd and 3rd preloaded from `md`); the others get their `src` from the same observer, a screen-width ahead, so on a phone they don't slow down the first one. Covers are picked in the Studio (see *Editing content*), and the video starts on that same frame, so there's no visible jump.
- **Reduced motion:** no video is ever downloaded; the covers stay. Cards open and close without the morph.

### The info view (`components/info/`)

Opening it shrinks the entire site into a miniature beside the info text, with one GSAP scale animation. The site is never re-laid out (it stays screen-sized and is only scaled), so the marquee keeps running and the videos keep playing. From `md` the miniature stays in its corner while the text scrolls; on phones it scrolls away with it. The + button lives outside the scaled area, or it would shrink too. `InfoContext` holds the open state, because the button, the shell and the panel don't share a parent.

### The Studio (`app/studio/`, `sanity/`)

The Sanity Studio runs inside the site at `/studio`, with its own root layout (the site's layout would scale it and stop it scrolling), so moving between `/` and `/studio` is a full page load. `info` and `cv` are singletons: they can't be created, deleted or duplicated.

### For agents (`/agents.md`, `/mcp`)

Two ways for an AI agent to learn about Jonas and the work, both built from Sanity by `lib/agents.ts`, so they never go stale:

- **`/agents.md`**: the profile, CV and every case as one Markdown page, refreshed every minute like `/llms.txt` (which links to both).
- **`/mcp`**: a read-only [MCP](https://modelcontextprotocol.io) server with four tools (`get_profile`, `get_cv`, `list_projects`, `get_project`), served by `mcp-handler` as stateless Streamable HTTP. Connect with `claude mcp add --transport http jonasbaun https://www.jonasbaun.com/mcp`.

Both are written as plain facts in the third person, with nothing telling an agent what to conclude.

**Keeping `/mcp` cheap.** Anyone can call it, so each call is kept small and short (`app/mcp/route.ts`): MCP over POST only (a browser opening `/mcp` gets a short page saying how to connect; an MCP client asking for a stream gets 405), bodies over 16 KB refused (413), inputs capped at 100 characters, no long-lived subscription streams, and `maxDuration = 10`. It calls no AI model and reads Sanity through the site's one-minute cache, so a flood of calls doesn't multiply Sanity requests. On top of that, a Vercel Firewall rule rate-limits it (blocked requests are not billed):

| Setting | Value |
|---|---|
| Name | `Rate limit MCP` |
| If | Request Path *equals* `/mcp` |
| Then | Rate Limit, fixed window, 60 requests per 60 seconds, keyed by IP, action 429 |

### Styling

Tailwind CSS v4, configured in `app/(site)/globals.css` (there is no `tailwind.config`). Colours, type sizes and radii are tokens there, used as normal classes (`bg-surface`, `text-body`, `rounded-card`), and the colours switch automatically in dark mode. **[`DESIGN.md`](DESIGN.md)** lists the tokens, the components in `ui.tsx`, and the rules.

Almost all animation is GSAP. The exceptions are small CSS transitions (button presses, hover) and the load fade.

## Editing content

Everything on the site is edited in the Studio at `/studio`. Published changes are live within about a minute; no deploy is needed.

**Cases** are the cards in the marquee. Their order in the Studio list is the order on the site; drag to reorder.

**Adding a case**

1. Upload the screen recording to the Bunny Stream library.
2. In the Studio, create a case and paste the video's Bunny link (the player or embed link, or just the guid) into **Video**. If the video is in a different Bunny library, the field says so: the site can only play videos from its own library.
3. Scrub to the frame you want on the card and click **Use this frame as cover**. Skip this and Bunny's generated thumbnail is used instead (and the video jumps when it starts).
4. Fill in the rest and publish.

The description shows on the open card below the title (not on phones), and is read by search engines, screen readers and `/llms.txt`.

**Details for agents** are specific facts about a case (what was built, how, what was technically notable), one per line. They are never shown on the page, and are left out of the page's query on purpose; only `/agents.md` and the MCP server read them.

**Info** is the single document behind the info view: intro, services, contact, experience, stack, links and office address. Its text fields allow paragraphs and links only, so the layout stays intact.

**CV** is not shown on the page: it is what `/agents.md` and the MCP server give agents (experience, education, skills, languages, plus **How I work** and **Other work**: your own products and tools that aren't cases). Keep it in step with the PDF CV.

## Deploying

A standard Next.js build (`npm run build`), deployed on Vercel from `main`. The only environment variable it needs is `FONTS_BASE_URL` (see *Getting started*), which is set for every environment on the Vercel project.

The embedded Studio logs in from whatever domain serves it, so each domain needs a CORS entry in Sanity. `http://localhost:3000` and `https://www.jonasbaun.com` are set; add others (e.g. a Vercel preview URL) with:

```bash
npx sanity cors add https://<origin> --credentials
```

## Things that break if changed

Each of these was learned the hard way; the comment at the code explains why.

- **Never set `referrerPolicy="no-referrer"` on a video or image.** Bunny rejects requests with no `Referer` (403). This is also why the Studio route overrides next-sanity's referrer policy.
- **The cover preload must match the card's `<img>`.** `page.tsx` preloads the first covers with the same `src`, `srcset` and `sizes` as the card (and `useProjectMedia` sets the same `srcset`); if they differ, each cover downloads twice. The first card's `<img>` also needs `fetchPriority="high"`: React preloads it on its own, ahead of `page.tsx`'s link.
- **`posterSizes` (`lib/bunny.ts`) mirrors the card's width and padding classes** (`ProjectCard.tsx`, `ProjectVisual.tsx`). Change them together.
- **The card radius lives in three places:** `--radius-card` and the `@property --squircle-radius` initial value in `globals.css`, and `RADIUS` in `InfoShell.tsx`. Change them together.
- **A squircle is a mask, and a mask clips its element's own shadow.** Give a shadowed squircle two boxes (shadow outside, `squircle` inside), and never put the `squircle` class on InfoShell's scaled site: it switches its mask on via `data-squircle` only while open.
- **Keep the load fade in CSS, with `backwards` fill.** Moved into JavaScript, the page's largest paint waits for the scripts. A `forwards` fill would block GSAP from ever changing the element's opacity.
- **Adding a content field means three edits:** the schema (`sanity/schemas/`), the query and the type (`sanity/fetch.ts`). Nothing checks them against each other.
- **Anything that reads `window`, `document` or layout goes in an effect or event handler**, never in render or at the top of a file: the marquee is rendered on the server.
- **`gsap.killTweensOf()` doesn't stop a staggered tween** (GSAP 3.14.1). Keep the tween and call `.kill()` on it, as `InfoPanel.tsx` does, or start a new one with `overwrite: true`.
- **Don't use Draggable's `snap` on the marquee.** With it, a tap during a throw starts another throw, which can turn the marquee's position into `NaN` and freeze it. Where a throw lands is set by `end` in its `inertia` settings (`useMarquee.ts`).
- **Playback state never goes through React state.** Cards cross the observer bands constantly; state updates re-rendered every card.
- **The font file is referenced in three places:** `next/font` in `app/(site)/layout.tsx`, the `@font-face` in the `/mcp` page (`lib/agents.ts`), and the list in `scripts/fetch-fonts.mjs`. Move or rename it in all three, and never commit it: its licence doesn't allow redistributing the file.
- **A new domain needs a Sanity CORS entry** before the Studio can log in on it (see *Deploying*).
- **`/mcp` is public and has no authentication.** Only give its tools content that is already public on the site or in the (public) Sanity dataset, and keep them read-only.
- **Sanity package quirks:** import icons from their subpaths (`@sanity/icons/Play`, not the package root, which breaks the build); `@sanity/ui`'s `Stack` takes `gap`, not `space`. Don't add `<SanityLive>` or `<VisualEditing>` without reading next-sanity's Next 16 notes.

## Licence

This repository is public so the code can be read and learned from, but it isn't licensed for reuse: all rights reserved. The content (texts, images, videos and case studies) belongs to Atelier Jonas Baun and its clients, and the font to its foundry.
