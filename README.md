# Atelier Jonas Baun

The portfolio site for Atelier Jonas Baun, a design and development practice in Copenhagen — [jonasbaun.com](https://www.jonasbaun.com).

One page: a draggable, auto-playing marquee of cases, and an info view that scales the whole site down into a miniature beside the text. Content is edited in Sanity, videos are served from Bunny Stream.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · GSAP · Sanity (Studio embedded at `/studio`) · Bunny Stream · Plausible

## Getting started

```bash
npm install
npm run dev
```

- Site: http://localhost:3000
- Studio: http://localhost:3000/studio — log in with a Sanity account that is a member of the project.

No `.env` is needed. The Sanity project and the Bunny pull zone fall back to the live values; to point elsewhere, set any of:

| Variable | Default |
|---|---|
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | `pvrqvvv0` |
| `NEXT_PUBLIC_SANITY_DATASET` | `production` |
| `NEXT_PUBLIC_BUNNY_PULL_ZONE` | `vz-4a5cdc65-e19.b-cdn.net` |

## Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build — also the type check; there is no test suite |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npx sanity documents validate -y` | Validate every document in the dataset against the schema |

## Editing content

Everything on the site is in the Studio at `/studio`. Published changes reach the live site within about a minute — no deploy needed.

**Cases** are the cards in the marquee. Their order in the Studio list is the order on the site; drag to reorder.

**Adding a case**

1. Upload the screen recording to the Bunny Stream library.
2. In the Studio, create a case and paste the video's Bunny link (the player or embed link, or just the guid) into **Video**. If the video is in a different Bunny library, the field says so — the site can only play videos from its own library.
3. Scrub to the frame you want on the card and click **Use this frame as cover**. Playback on the site starts from that frame, so the cover hands over to the video without a jump. Skip this and Bunny's generated thumbnail is used instead.
4. Fill in the rest and publish.

The description is not shown on the card; it is read by search engines, screen readers and `/llms.txt`.

**Info** is the single document behind the info view: intro, services, contact, experience, stack, links and office address. Its text fields allow paragraphs and links only, so the panel's typography stays intact.

## How it fits together

```
app/
  (site)/           the site — layout, page, globals.css, font, icons
  studio/           the Sanity Studio route, with its own bare layout
  llms.txt/  robots.ts  sitemap.ts
components/         Slider (the marquee), SliderItem (a card), AppShell, InfoPanel, ui/ primitives
lib/bunny.ts        every Bunny URL, built from a video's guid
sanity/             schema, Studio structure, the cover-picker input, client and queries
sanity.config.ts    Studio config
```

The site and the Studio have separate root layouts: the site's layout scales everything into the miniature and blocks page scrolling, neither of which the Studio can live inside.

Deeper documentation:

- [`CLAUDE.md`](CLAUDE.md) — architecture, the marquee and video-loading rules, and the facts about the Bunny zone that the code depends on.
- [`DESIGN.md`](DESIGN.md) — design tokens and theming. The source of truth for styling.
- [`PATTERNS.md`](PATTERNS.md) — the contract for every component and primitive.

## Deploying

A standard Next.js build (`npm run build`), so any Next host works; no environment variables are required.

The embedded Studio logs in from whatever origin serves it, so each origin needs a credentialed CORS entry in Sanity. `http://localhost:3000` and `https://www.jonasbaun.com` are set; add others (e.g. a Vercel preview URL) with:

```bash
npx sanity cors add https://<origin> --credentials
```
