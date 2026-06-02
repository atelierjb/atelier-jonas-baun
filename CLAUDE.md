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

**The marquee is the whole app.** `components/Slider.tsx` is the core and the only complex file. Understand it before touching anything motion-related:

- A single infinite GSAP tween animates `track.x` by one `loopLength` (= `track.scrollWidth / 3`), wrapped seamlessly via `modifiers: { x: gsap.utils.wrap(...) }`. The project array is tripled (`[...projects, ...projects, ...projects]`) so the wrap is invisible.
- **Everything scrubs the same timeline via `tl.totalTime()`** — auto-play, drag (GSAP `Draggable` + `InertiaPlugin`), and wheel events all add/subtract time on that one tween rather than running separate animations. When changing interaction behavior, you are almost always converting a pixel delta to a time delta: `p = (deltaX / loopLength) * tl.duration()`.
- Auto-play ("marquee") starts after 30s of inactivity and is paused on any interaction; `playMarquee`/`pauseMarquee`/`resetInactivityTimer` manage this. State that must be read inside GSAP callbacks (e.g. `activeIndex`, interaction flags) is mirrored into refs (`activeIndexRef`, `isInteractingRef`) because the callbacks close over stale values otherwise.
- On mobile (`< 768px`) only, releasing a drag/wheel snaps the nearest item to center (`snapToNearestCenterRef`).

**SSR boundary.** `Slider` is imported through `components/SliderClient.tsx` with `dynamic(..., { ssr: false })` and a fixed-height placeholder. This is required — GSAP plugins (`Draggable`, `InertiaPlugin`, `Flip`) reference `window` at module scope. Do not import `Slider` directly into a server component.

**`components/SliderItem.tsx`** renders one card and owns its open/closed animation:
- Uses GSAP **`Flip`** to morph the visual between full-bleed (closed) and thumbnail (open) layouts. The "from" state is captured in `handleToggle` *before* the parent toggles, then animated in a `useLayoutEffect`.
- `project.type` is `"full"` (full-bleed, sharp corners) or `"contained"` (padded, 7:5 aspect). This drives the `visualClass` branching.
- **Bunny Stream videos** (src contains `/play/`) are detected and rewritten to `/embed/` iframes. Their `src` is only set after the card enters the viewport (via `IntersectionObserver`), because horizontal off-screen items don't benefit from native `loading="lazy"`. Once loaded the iframe is never unloaded. Plain `<video>` is used otherwise and play/pause follows intersection.

**`components/Nav.tsx`** runs a `requestAnimationFrame` text-scramble reveal on the heading lines, then fades in `#nav-contact` and `#slider-section` (both start at `opacity-0` in markup and are revealed by GSAP — so the slider section's initial hidden state is intentional, not a bug).

## Conventions

- **Data shape:** all content is in `data/projects.json`; the `Project` interface lives inline in `SliderItem.tsx`. Keep them in sync when adding fields. Optional fields (`collaborator`, `features`, `visuals`) are guarded before render.
- **Path alias:** `@/*` maps to repo root (e.g. `@/components/Nav`).
- **Styling:** Tailwind v4 via `@import "tailwindcss"` in `app/globals.css` (no `tailwind.config`); theme tokens defined with `@theme inline`. Dark mode is `prefers-color-scheme` based (`dark:` variants), not class-toggled.
- **Font:** single local font `FTKunstGrotesk-Bold` loaded via `next/font/local`, exposed as `--font-ftkunst`.
- **Analytics:** Plausible (inline `<Script>` in `app/layout.tsx`) plus `@vercel/analytics` / `@vercel/speed-insights`. External video CDN (`vz-*.b-cdn.net`) is preconnected in the layout `<head>`.
- `next.config.ts` enables `experimental.optimizeCss` (uses `critters` for critical CSS).
