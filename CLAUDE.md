# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Next.js dev server at http://localhost:3000
npm run build    # Production build (also the main type/lint gate — there are no tests)
npm run start    # Serve the production build
npm run typecheck   # next typegen + tsc --noEmit — the build's type check, in seconds
npm run lint     # ESLint (flat config: next core-web-vitals + next typescript)
npx sanity documents validate -y   # Check every document in the dataset against the local schema
npx sanity cors add <origin> --credentials   # Allow the embedded Studio on a new origin
```

The Studio is at http://localhost:3000/studio (log in with a Sanity account that is a member of project `pvrqvvv0`). `npx sanity …` commands read `sanity.cli.ts` and use your CLI login.

There is no test suite. `npm run build` is the de facto correctness check, since it runs the TypeScript compiler (`strict` mode) and Next's production optimizations.

## What this is

A single-page portfolio site for "Atelier Jonas Baun" (Copenhagen design & development practice). Next.js 16 App Router, React 19, Tailwind CSS v4, GSAP for all motion. The entire site is `app/(site)/page.tsx` → a fixed `Nav` + a draggable, auto-playing project marquee. All content — the cases and the info panel — lives in **Sanity** (project `pvrqvvv0`, dataset `production`, public read), edited in an embedded Studio at `/studio`.

## Architecture

**The marquee is the whole app.** `components/Slider/` is the core. Understand it before touching anything motion-related:

- `Slider/index.tsx` is composition only (~20 lines of JSX). Every moving part is in `Slider/useMarquee.ts`; the pure geometry is in `Slider/scrub.ts`.

- A single infinite GSAP tween animates a `progress` proxy 0 → 1; its `onUpdate` places **each card** at `wrap(left + offset)`, where `offset = -progress × loopLength`. Cards wrap individually, a card-width plus a gap past the left edge, so a card only ever jumps while fully off screen. **Never go back to moving the whole track over a tripled array:** that wrap swapped every card on screen for its copy — the same picture but a different `<video>`, paused or unloaded — and cut playback back to the cover on every loop. Each case renders once (12 cards, 12 videos); fewer than `MIN_CARDS` (10) are repeated whole, since the loop must be at least the viewport plus a card long. `lefts`, `loopLength` and the wrap window are measured from rects and re-measured by a `ResizeObserver`, since card widths follow the viewport.
- At rest the first card sits at 20px (`first:ml-5`, aligned with the heading), and the last card sits a gap to its left, so its final 12px show at the left edge. That is the seamless loop's geometry, not a bug: the 20px margin is wider than the 8px gap.
- **Everything scrubs the same timeline via `tl.totalTime()`** — auto-play, drag (GSAP `Draggable` + `InertiaPlugin`), and wheel events all add/subtract time on that one tween rather than running separate animations. When changing interaction behavior, you are almost always converting a pixel delta to a time delta — that conversion is `timeDelta()` in `Slider/scrub.ts`, along with the nearest-centre maths and the proxy-tween helper. Drag and the snaps subtract; the wheel adds.
- Auto-play ("marquee") starts after 30s of inactivity and is paused on any interaction; `playMarquee`/`pauseMarquee`/`resetInactivityTimer` manage this. State that must be read inside GSAP callbacks (e.g. `activeIndex`, interaction flags) is mirrored into refs (`activeIndexRef`, `isInteractingRef`) because the callbacks close over stale values otherwise.
- On mobile (`< 768px`) only, releasing a drag/wheel snaps the nearest item to center (`snapToNearestCenterRef`).

**Content flow.** `sanity/lib/fetch.ts` is the only thing that reads Sanity: `getProjects()` and `getInfo()`, both with `next: { revalidate: 60 }`, so a published edit is live within a minute and there is no webhook. There is deliberately no `<SanityLive>` — one page edited by one person does not need a client subscription on every visit. The GROQ in `sanity/lib/queries.ts` projects editor field names onto the `Project` interface (`components/SliderItem/types.ts`) and the `Info` interface (`sanity/lib/fetch.ts`), coalescing every array, so components never guard `.length`/`.join` against null.
- `app/(site)/page.tsx` fetches the cases once and passes the same array to `ProjectIndex` and to `Slider` → `useMarquee`. Fetched once as a prop is what keeps each `project`'s identity stable for SliderItem's memo.
- The same page `preload`s the first three cases' posters (`fetchPriority: "high"`) into the server `<head>`. The cards' `<img>`s are in the HTML too, but an image only gets high priority once layout shows it in the viewport, so without it the first screen's covers start behind the scripts. The preload must carry the card `<img>`'s exact `src`, `srcset` and `sizes` (`videoPoster()`, `videoPosterSrcSet()`, `POSTER_SIZES` in `lib/bunny.ts`), or the two pick different files and every first-screen cover is fetched twice.
- Picked covers are served through a `srcset` (480–1280w, `fit=max`); `POSTER_SIZES` mirrors the card's width classes, so change them together. Bunny's own thumbnail cannot be resized and has no `srcset`.
- `app/(site)/layout.tsx` fetches the info and hands `<InfoPanel info={info} />` to AppShell as its `panel` slot. `StructuredData` and `/llms.txt` read the same documents (Next dedupes identical fetches within a render).
- Marquee order is drag-and-drop in the Studio's "Cases" list (`@sanity/orderable-document-list`, stored in `orderRank`).

**Two root layouts.** `app/(site)/layout.tsx` is the site; `app/studio/layout.tsx` is a bare `<html><body>` for the Studio. The Studio cannot share the site layout: AppShell would scale it into the miniature, and `globals.css` sets `overflow: hidden` on `html, body`. `robots.ts`, `sitemap.ts` and `llms.txt/` sit outside both groups. Moving between `/` and `/studio` is a full page load — that is the cost of two root layouts and it is fine.

**The Studio** is mounted by `app/studio/[[...tool]]/page.tsx` (`<NextStudio>`, `force-static`). Where things live:

| File | Role |
|---|---|
| `sanity.config.ts` | Studio config. `"use client"` is required. Singleton rules for `info`. |
| `sanity.cli.ts` | Lets `npx sanity …` run from the repo root. |
| `sanity/env.ts` | Project id, dataset, API version. Env vars override; live values are the fallback (same pattern as `lib/bunny.ts`), so nothing needs setting on Vercel. |
| `sanity/structure.ts` | Desk: "Cases" (orderable) and "Info" (pinned to the id `info`). |
| `sanity/schemaTypes/` | `project`, `info`, `bunnyVideo`. |
| `sanity/components/BunnyVideoInput.tsx` | The video field's custom input and cover picker. |
| `sanity/lib/` | `client.ts` (tokenless, `useCdn`), `queries.ts` (GROQ), `fetch.ts` (the only reader, plus the `Info` type). |

`info` is a singleton: filtered out of "create new", and stripped of delete/duplicate/unpublish actions.

**The marquee is server-rendered.** `page.tsx` renders `Slider` directly, so the cards, their cover `<img>`s and their (source-less) `<video>`s are in the HTML. It used to be `dynamic(..., { ssr: false })`, because older GSAP plugins touched `window` at module scope. GSAP 3.14's `Draggable`, `InertiaPlugin` and `Flip` import cleanly in Node, and the marquee only touches `window`/`document` in effects and handlers, so the boundary went. Keeping it cost a whole chunk round trip on mobile LCP: the chunk was only requested after the main bundle had run. Rules that keep it safe:
- Anything that reads `window`, `document` or layout goes in an effect or a handler, never in render or at module scope (the plugin registration is guarded by `typeof window`).
- The resting layout is the cards' natural flow at `x = 0`, so hydration moves nothing: measured, the first four cards sit at 20, 728, 1436 and 2144px both without JavaScript and hydrated.
- Reduced motion reads the server snapshot (false) during hydration; the re-render that follows tears the media observers down before they fire, so no source is ever assigned.
- `muted` reaches the server HTML (React 19 renders it), so the videos can autoplay.

**`components/AppShell.tsx`** scales the whole site into a miniature when the info view opens. It is deliberately still one file: the only available seam would hand four refs plus `open`, `viewport` and `close` across a boundary, and a seven-prop extraction is a worse boundary than the long function. It is one responsibility, and a third of the file is the reasoning behind it.

**`components/SliderItem/`** renders one card and owns its open/closed animation:
- `index.tsx` keeps only what owns the refs: the GSAP **`Flip`** morph between full-bleed (closed) and thumbnail (open) layouts, and the toggle's press feedback. The "from" state is captured in `handleToggle` *before* the parent toggles, then animated in a `useLayoutEffect`.
- `ProjectVisual.tsx` is the Flip target. `project.type` is `"full"` (full-bleed, sharp corners) or `"contained"` (padded, 7:5 aspect), which picks one of four box classes. Its inner markup is identical across open/closed on purpose — restructuring the DOM mid-Flip makes the visual jump.
- `ProjectDetails.tsx` is the text half, composed entirely from `components/ui/` primitives.
- `useProjectMedia.ts` owns loading and playback. There is **no player library and no iframe** — every visual is a progressive MP4 from Bunny in a plain `<video>`. Three rules, each load-bearing:
  - **Playback never touches React state.** The marquee never stops, so cards cross the observer boundary continuously; driving that through `setState` re-rendered every card several times a second. The observer mutates the element through `videoRef`.
  - **Two disjoint bands** (`threshold: 0`), so no card sits on a boundary: WARM at `rootMargin: "0px 100% 0px 100%"` assigns `src`, PLAY at `"0px 20% 0px 20%"` starts playback — and a card *stops* on leaving WARM, not PLAY. The asymmetry is the point: play and pause a full viewport apart is what stops a drag parked on a threshold from churning `play()`/`pause()`. The gap doubles as the buffering runway. An observer is needed at all because the marquee scrolls *horizontally*: `loading="lazy"` and autoplay heuristics only consider vertical position.
  - **The observers' `root` is `#slider-section`, never the viewport.** The section is `overflow-hidden`, and an observer clips its target by clipping ancestors *before* `rootMargin` (which only grows the root) — against the viewport both bands collapsed to the visible strip, so videos loaded only once on screen and play/pause shared an edge. Measured: at rest, the two off-screen cards inside WARM are now loaded, ready and paused.
  - **`src` is assigned once, on approach, and never unloaded.** The element renders with no `src` at all, so its `preload="metadata"` has nothing to act on until the warm band assigns one.
  - **The poster is an `<img>` under the `<video>`, not its `poster` attribute.** A `<video>` is transparent until it has a frame, so the image shows through every decode gap, in every engine; the attribute left that to the browser, and Firefox and Safari can drop it before the first frame, flashing `bg-surface`. It must stay `pointer-events-none`, or the native image drag steals presses from Draggable. **Once the video has painted a frame, the poster is hidden** (`requestVideoFrameCallback` + one rAF, through a ref): the clip anti-aliases its edge and corners layer by layer, so a poster left under a playing video traced a faint outline of the cover round the card. Both layers also overscan the clip by 1px a side, so their own edges never coincide with it.
  - Under reduced motion `src` stays null, so a card paints its poster and fetches **zero** video bytes.

**Cover frames.** A case's `video` is a `bunnyVideo` object: `guid`, plus `poster` (a Sanity image) and `posterTime` (seconds). The two cover fields are always written and cleared together, and pasting a new guid clears both.
- **The input** (`BunnyVideoInput.tsx`) takes any Bunny link and extracts the guid, `HEAD`-checks it against the zone (the curl check below, done for the editor: 404 = wrong library, 403 = no referer), and lets the editor scrub. "Use this frame as cover" draws the painted frame into a canvas and uploads it as a Sanity image.
- **Why it can capture at all:** the zone answers `Access-Control-Allow-Origin: *`, so a `crossOrigin="anonymous"` video does not taint the canvas. No Bunny API key exists anywhere.
- **Why the Studio page overrides `referrer`:** next-sanity's studio metadata sets `same-origin`, which sends *no* `Referer` cross-origin — and the zone 403s exactly that, so the input could neither check nor play a video. The page spreads next-sanity's metadata and sets `strict-origin-when-cross-origin` (origin only, never the Studio path). Do not drop it.
- **On the site,** `videoPoster()` uses the picked cover (else `thumbnail_1.jpg`) and `videoSource()` appends `#t=<posterTime>`, so the first play starts on the cover frame and the poster hands over without a cut. `loop` still wraps to 0.

**`lib/bunny.ts`** is the only thing that knows the pull zone (`NEXT_PUBLIC_BUNNY_PULL_ZONE`, with the live zone as a fallback default). A case stores a **guid**, not a URL — the guid is the last segment of a Bunny player link (`.../play/<libraryId>/<guid>`), and the pull zone encodes the library, so a video from another library needs its own zone. Check a new guid before wiring it up:

```bash
curl -I -H 'Referer: http://localhost:3000/' https://<zone>/<guid>/play_720p.mp4
```

Five facts about this zone, all verified against the live CDN:

- **Hotlink protection rejects a *missing* referer, not a foreign one.** No `Referer` header → 403; any referer → 200. Never set `referrerPolicy="no-referrer"` on a media request.
- **The poster is `thumbnail_1.jpg`, not `thumbnail.jpg`.** The latter does not exist for these videos and returns an HTML 404, which Chrome then blocks via ORB — a broken poster rather than a missing one.
- **720p is the only rendition.** `play_{240,360,480,1080}p.mp4` all 404, and `playlist.m3u8` resolves but its master manifest carries a single variant. There is no bitrate for a player to adapt between, which is why there is no hls.js here: it would buy nothing and cost one MSE instance per card.
- Sources run 0.8–16.2 MB, so lazy `src` assignment is what keeps first paint cheap.
- **CORS is `*`**, which is what the cover picker relies on (see above). Bunny's own thumbnail is not frame 0, and Bunny has no URL for a thumbnail at an arbitrary time — hence capturing in the browser.

**`components/Nav.tsx`** runs a `requestAnimationFrame` text-scramble reveal on the heading line, which needs JavaScript and so starts at hydration.

**The cards and the info toggle fade in from CSS, not from Nav.** `#slider-section` and `#info-toggle` carry the `reveal-on-load` utility (`globals.css`): a 1s fade after a 0.25s lead-in, on `--ease-out-quad` (GSAP's `power2.out` exactly), starting at first paint straight from the server HTML. Under reduced motion it is a 0.5s fade with no lead-in. Two rules:
- **Never move this reveal back into JavaScript.** A transparent element is no LCP candidate, so the page's LCP (the first card's cover) waits for whatever starts the fade. Started from a hydration effect, it waited on the whole main bundle; started after the scramble, it waited on that too. On a slow connection the cards can lead the scramble, which is the accepted trade.
- **The fill mode is `backwards`, never `forwards`/`both`.** It holds opacity 0 through the lead-in and then lets go, so the elements end on their own (default) opacity. A forwards fill outranks inline styles in the cascade, so any later GSAP opacity tween on either element would silently do nothing.

## Conventions

- **Data shape:** the schema in `sanity/schemaTypes/` is what editors write; the queries in `sanity/lib/queries.ts` are what components receive. Adding a field means the schema, the query projection and the TS interface together — nothing validates the projection against the interface at runtime. `collaborator` and `features` are optional and guarded before render.
- **Info prose** (`intro`, `contact`, `experience`) is Portable Text limited to paragraphs and links, rendered by `components/ui/RichText.tsx`. The wrapper sets type and indent; `text-indent` inherits into each `<p>`.
- **Path alias:** `@/*` maps to repo root (e.g. `@/components/Nav`).
- **Styling:** Tailwind v4 via `@import "tailwindcss"` in `app/(site)/globals.css` (no `tailwind.config`). **`DESIGN.md` is the source of truth** — a two-tier token layer (primitive `neutral` ramp → semantic `surface`/`foreground`/`chip`…) exposed through `@theme inline`, which is what makes the `prefers-color-scheme` flip work. Components consume semantic tokens only; a raw `neutral-*` or a hex outside `globals.css` is a bug.
- **Primitives:** `components/ui/` holds `Label`, `Field`, `Tag`, `TagList`, `TextLink`, `RichText` and the icons, each with a closed variant set — see `PATTERNS.md`. Only `Field` accepts `className`, and only for position.
- **Font:** single local font `FTKunstGrotesk-Bold` loaded via `next/font/local`, exposed as `--font-ftkunst`.
- **Analytics:** Plausible, via an inline `<Script>` in `app/(site)/layout.tsx`.
- The Bunny pull zone is preconnected in the layout `<head>`, with the host read from `bunnyZone()` so it is configured in exactly one place. `cdn.sanity.io` is preconnected beside it for picked covers.
- **CORS:** the embedded Studio authenticates from the site's own origin, so every origin it runs on needs a credentialed CORS entry in Sanity (`npx sanity cors add <origin> --credentials`). `http://localhost:3000` and `https://www.jonasbaun.com` are set.
- `next.config.ts` sets only `experimental.inlineCss`: the ~6 KiB stylesheet ships in a `<style>` rather than a render-blocking `<link>`. Production builds only, so the dev server still shows a `<link>`.

## Sanity gotchas

- **`@sanity/icons` v5 has no named exports at its root at runtime** (the types claim otherwise, and the build fails). Import each icon from its subpath: `import { PlayIcon } from "@sanity/icons/Play"`.
- **`@sanity/ui` v4 `Stack` takes `gap`, not `space`** (`space` is typed `never`).
- **Never render `<SanityLive>` or `<VisualEditing>` in the Studio's layout** — and if they are ever added to the site, read next-sanity v13's Next 16 notes first; v12 + Next 16 multiplied request counts.
- **A new origin needs CORS before the Studio will log in on it** — including Vercel preview URLs.

## Legacy files

`data/projects.json`, `data/services.ts` and `scripts/seedSanity.ts` are the pre-Sanity content and the one-off script that imported it (`npx sanity exec scripts/seedSanity.ts --with-user-token`). Nothing in the app reads them. Rerunning the script **overwrites** the 12 seeded documents with the old copy — including any Studio edits — so do not run it against a live dataset; delete all three once nobody needs the reference.
