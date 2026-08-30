# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Next.js dev server at http://localhost:3000
npm run build    # Production build (also the main type/lint gate — there are no tests)
npm run start    # Serve the production build
npm run lint     # ESLint (flat config: next core-web-vitals + next typescript)
```

There is no test suite. `npm run build` is the de facto correctness check, since it runs the TypeScript compiler (`strict` mode) and Next's production optimizations.

## What this is

A single-page portfolio site for "Atelier Jonas Baun" (Copenhagen design & development practice). Next.js 16 App Router, React 19, Tailwind CSS v4, GSAP for all motion. The entire site is `app/page.tsx` → a fixed `Nav` + a draggable, auto-playing project marquee. There is no backend, routing, or data fetching — content lives in `data/projects.json`.

## Architecture

**The marquee is the whole app.** `components/Slider/` is the core. Understand it before touching anything motion-related:

- `Slider/index.tsx` is composition only (~20 lines of JSX). Every moving part is in `Slider/useMarquee.ts`; the pure geometry is in `Slider/scrub.ts`.

- A single infinite GSAP tween animates `track.x` by one `loopLength` (= `track.scrollWidth / 3`), wrapped seamlessly via `modifiers: { x: gsap.utils.wrap(...) }`. The project array is tripled (`[...projects, ...projects, ...projects]`) so the wrap is invisible.
- **Everything scrubs the same timeline via `tl.totalTime()`** — auto-play, drag (GSAP `Draggable` + `InertiaPlugin`), and wheel events all add/subtract time on that one tween rather than running separate animations. When changing interaction behavior, you are almost always converting a pixel delta to a time delta — that conversion is `timeDelta()` in `Slider/scrub.ts`, along with the nearest-centre maths and the proxy-tween helper. Drag and the snaps subtract; the wheel adds.
- Auto-play ("marquee") starts after 30s of inactivity and is paused on any interaction; `playMarquee`/`pauseMarquee`/`resetInactivityTimer` manage this. State that must be read inside GSAP callbacks (e.g. `activeIndex`, interaction flags) is mirrored into refs (`activeIndexRef`, `isInteractingRef`) because the callbacks close over stale values otherwise.
- On mobile (`< 768px`) only, releasing a drag/wheel snaps the nearest item to center (`snapToNearestCenterRef`).

**SSR boundary.** `Slider` is imported through `components/SliderClient.tsx` with `dynamic(..., { ssr: false })` and a fixed-height placeholder. This is required — GSAP plugins (`Draggable`, `InertiaPlugin`, `Flip`) reference `window` at module scope. Do not import `Slider` directly into a server component.

**`components/AppShell.tsx`** scales the whole site into a miniature when the info view opens. It is deliberately still one file: the only available seam would hand four refs plus `open`, `viewport` and `close` across a boundary, and a seven-prop extraction is a worse boundary than the long function. It is one responsibility, and a third of the file is the reasoning behind it.

**`components/SliderItem/`** renders one card and owns its open/closed animation:
- `index.tsx` keeps only what owns the refs: the GSAP **`Flip`** morph between full-bleed (closed) and thumbnail (open) layouts, and the toggle's press feedback. The "from" state is captured in `handleToggle` *before* the parent toggles, then animated in a `useLayoutEffect`.
- `ProjectVisual.tsx` is the Flip target. `project.type` is `"full"` (full-bleed, sharp corners) or `"contained"` (padded, 7:5 aspect), which picks one of four box classes. Its inner markup is identical across open/closed on purpose — restructuring the DOM mid-Flip makes the visual jump.
- `ProjectDetails.tsx` is the text half, composed entirely from `components/ui/` primitives.
- `useProjectMedia.ts` owns loading and playback. There is **no player library and no iframe** — every visual is a progressive MP4 from Bunny in a plain `<video>`. Three rules, each load-bearing:
  - **Playback never touches React state.** The marquee never stops and the array is tripled, so 33 cards cross the observer boundary continuously; driving that through `setState` re-rendered every card several times a second. The observer mutates the element through `videoRef`.
  - **Two disjoint bands** (`threshold: 0`), so no card sits on a boundary: WARM at `rootMargin: "0px 100% 0px 100%"` assigns `src`, PLAY at `"0px 20% 0px 20%"` starts playback — and a card *stops* on leaving WARM, not PLAY. The asymmetry is the point: play and pause a full viewport apart is what stops a drag parked on a threshold from churning `play()`/`pause()`. The gap doubles as the buffering runway. An observer is needed at all because the marquee scrolls *horizontally*: `loading="lazy"` and autoplay heuristics only consider vertical position.
  - **`src` is assigned once, on approach, and never unloaded.** The element renders with no `src` at all, so its `preload="metadata"` has nothing to act on until the warm band assigns one; the `poster` carries the card until a frame decodes. That poster is the flicker fix — without it the decode gap paints `bg-surface`.
  - Under reduced motion `src` stays null, so a card paints its poster and fetches **zero** video bytes.

**`lib/bunny.ts`** is the only thing that knows the pull zone (`NEXT_PUBLIC_BUNNY_PULL_ZONE`, with the live zone as a fallback default). `data/projects.json` stores a **guid**, not a URL — the guid is the last segment of a Bunny player link (`.../play/<libraryId>/<guid>`), and the pull zone encodes the library, so a video from another library needs its own zone. Check a new guid before wiring it up:

```bash
curl -I -H 'Referer: http://localhost:3000/' https://<zone>/<guid>/play_720p.mp4
```

Four facts about this zone, all verified against the live CDN:

- **Hotlink protection rejects a *missing* referer, not a foreign one.** No `Referer` header → 403; any referer → 200. Never set `referrerPolicy="no-referrer"` on a media request.
- **The poster is `thumbnail_1.jpg`, not `thumbnail.jpg`.** The latter does not exist for these videos and returns an HTML 404, which Chrome then blocks via ORB — a broken poster rather than a missing one.
- **720p is the only rendition.** `play_{240,360,480,1080}p.mp4` all 404, and `playlist.m3u8` resolves but its master manifest carries a single variant. There is no bitrate for a player to adapt between, which is why there is no hls.js here: it would buy nothing and cost up to 33 MSE instances.
- Sources run 0.8–16.2 MB, so lazy `src` assignment is what keeps first paint cheap.

**`components/Nav.tsx`** runs a `requestAnimationFrame` text-scramble reveal on the heading line, then fades in `#info-toggle` and `#slider-section` (both start at `opacity-0` in markup and are revealed by GSAP — so the slider section's initial hidden state is intentional, not a bug). The reveal goes through `revealWhenPresent`, which tweens what is in the DOM and watches for what is not: `#slider-section` belongs to the `ssr:false` chunk, and a plain `gsap.to(selector)` that resolves to nothing is a silent no-op that would strand the section at `opacity-0` forever. Never re-tie that reveal to a timer.

## Conventions

- **Data shape:** all content is in `data/projects.json`; the `Project` interface is in `components/SliderItem/types.ts`. Keep them in sync when adding fields — nothing validates them at runtime. Optional fields (`collaborator`, `features`, `visuals`) are guarded before render.
- **Path alias:** `@/*` maps to repo root (e.g. `@/components/Nav`).
- **Styling:** Tailwind v4 via `@import "tailwindcss"` in `app/globals.css` (no `tailwind.config`). **`DESIGN.md` is the source of truth** — a two-tier token layer (primitive `neutral` ramp → semantic `surface`/`foreground`/`chip`…) exposed through `@theme inline`, which is what makes the `prefers-color-scheme` flip work. Components consume semantic tokens only; a raw `neutral-*` or a hex outside `globals.css` is a bug.
- **Primitives:** `components/ui/` holds `Label`, `Field`, `Tag`, `TagList`, `TextLink` and the icons, each with a closed variant set — see `PATTERNS.md`. Only `Field` accepts `className`, and only for position.
- **Font:** single local font `FTKunstGrotesk-Bold` loaded via `next/font/local`, exposed as `--font-ftkunst`.
- **Analytics:** Plausible, via an inline `<Script>` in `app/layout.tsx`.
- The Bunny pull zone is preconnected in the layout `<head>`, with the host read from `bunnyZone()` so it is configured in exactly one place.
- `next.config.ts` is empty.
