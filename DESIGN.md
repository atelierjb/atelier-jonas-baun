# Atelier Jonas Baun — Design System

> One object, seen at three sizes: a card, a thumbnail, a whole site made miniature.

**Theme:** both (follows `prefers-color-scheme`; there is no in-page toggle)

The canvas is monochrome and almost empty. There is no accent colour anywhere — hierarchy is carried entirely by a nine-step neutral ramp and by scale, so the only saturated pixels on the page are the project videos themselves and the blue text selection. Type is a single bold grotesk (FT Kunst Grotesk) at four sizes, with the workhorse being 14px at 1.3; the 9px tracked micro-caps that title every block are the system's signature and its main texture. Surfaces are flat to within a hair: one 1px-blur shadow marks a visual as liftable, and nothing else is elevated. The page rhythm is a 20px gutter (`p-5`) repeated at every level — the header, the card padding, the card grid gaps and the info panel all sit on it, which is why the miniature can be a true scale model of the whole viewport rather than an approximation.

## Tokens — Primitive

This system has no bespoke palette. The primitive tier *is* Tailwind's `neutral` ramp, referenced as `var(--color-neutral-*)` inside `app/globals.css`. That is a deliberate choice for a monochrome site — a hand-rolled nine-step grey would be the same colours with worse names.

**Nothing outside `globals.css` may reference a numbered step.** The semantic tier below is the public API; `bg-neutral-200` in a component is a bug.

## Tokens — Semantic

What components consume. Defined in `:root`, flipped in a `prefers-color-scheme: dark` block, exposed as utilities through `@theme inline`.

| Token | Light | Dark | Use for |
|---|---|---|---|
| `bg-page` | `#ffffff` | `#0a0a0a` | The shell — the colour that scales with the site. Only AppShell sets it |
| `bg-surface` | neutral-100 | neutral-900 | Project cards and the info backdrop |
| `bg-chip` | neutral-200 | neutral-700 | Tag fills |
| `bg-chip-hover` | neutral-300 | neutral-600 | Tag fills, link variant only |
| `text-foreground` | neutral-900 | neutral-200 | Body copy, headings, toggle glyphs |
| `text-muted` | neutral-600 | neutral-400 | The 9px labels, and nothing else |
| `text-chip-foreground` | neutral-800 | neutral-200 | Tag copy |
| `text-hover` | neutral-500 | neutral-400 | Every link's hover state |
| `text-on-media` | `#ffffff` | `#ffffff` | The + glyph where it sits over playing video |

`surface` is darker than `page` in light mode and lighter in dark, which is why it is not called `raised` — it marks *a different object*, not a different height.

`on-media` is scheme-independent on purpose. A closed full-bleed card puts the toggle over video, where following the colour scheme would make it invisible half the time. It replaced a `mix-blend-difference` that Safari re-resolved on every compositor promotion, flickering the icon on card hover.

## Tokens — Typography

**Family:** one. `--font-ftkunst` (FT Kunst Grotesk Bold, 700, local woff2 via `next/font/local`). There is no second family and no second weight — if something needs emphasis, it gets size or colour, not a bolder cut.

Tracking rides on the size token, so the two cannot drift apart.

| Token | Size | Line height | Tracking | Use for |
|---|---|---|---|---|
| `text-label` | 9px | *inherited* | 0.1em | Micro-caps block titles. Always with `uppercase` — that lives in `Label` |
| `text-body` | 14px | 1.3 | -0.01em | The default. Info panel copy and all card details |
| `text-heading` | 16px | 1.3 | -0.01em | The site header only |
| `text-lead` | 18px | 1.2 | *inherited* | The info panel's opening paragraphs |

`text-label` deliberately carries **no** line-height. The labels always sit inside a `text-body` parent and inherit its unitless 1.3, so a 9px label occupies 11.7px. Pinning a ratio on the token would re-space every label stack for no design reason.

`text-body` and `text-heading` share 1.3/-0.01em. That is not a duplicate to be merged — they are two roles that currently agree, and folding them together would stop the header from ever diverging from body copy.

## Tokens — Space and shape

**Base unit:** 4px (Tailwind's default `--spacing`). No enumerated scale — every multiple is generated. `p-5` (20px) is the page gutter and appears at every nesting level.

| Token | Value | Use for |
|---|---|---|
| `--radius-card` | 4px | Project visual, open thumbnail, and the info miniature |
| `--radius-chip` | 2px | Tags |
| `--aspect-thumb` | 7 / 5 | Any presented project visual |
| `--shadow-card` | 1px blur, tinted | The lift on a contained visual and on the miniature |
| `--shadow-card-hover` | 4px blur, tinted | Same, hovered |
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | CSS press feedback |
| `--ease-out-quad` | `cubic-bezier(0.333, 0.667, 0.667, 1)` | The on-load reveal; GSAP's `power2.out` exactly |
| `--animate-reveal` | `reveal` 1s, 0.25s lead-in | The on-load fade of the cards and the info toggle, via `reveal-on-load` |
| `--shadow-tint` | neutral-900 @ 5% / black @ 50% | Consumed only by the two shadow tokens |

`--radius-card` is the one value duplicated outside CSS: `AppShell.tsx` holds `RADIUS = 4` because it divides the radius by the live scale to compensate the miniature's transform, which no class can express. **Change one, change both.**

## Primitives

`components/ui/`. Each has a closed variant set; composition is free.

### `Label`
The 9px micro-caps. Takes `children` and nothing else. Prefer `Field`, which includes one.

### `Field`
A `Label` with content beneath it — the unit every info block and card row is built from.

| Prop | Values | Default |
|---|---|---|
| `density` | `default` (gap 6px) · `compact` (gap 4px) | `default` |

`compact` is the project card, which packs more rows into a fixed aspect ratio. Two values, closed — a third would mean the layout is being nudged rather than chosen.

### `Tag`
The small filled chip: 8px/4px padding, 2px radius, `text-label uppercase`.

| Prop | Values | Default |
|---|---|---|
| `href` | any URL, or omitted | omitted |

Passing `href` *is* the variant switch: the chip gains a hover fill and a 10px outbound icon, and renders inside an anchor. There is no `variant` prop to get wrong.

### `TagList`
The wrapping row Tags live in. Takes children, not an items array — the three call sites map over different shapes, and an API swallowing all three would explain more than the map it replaced.

### `TextLink`
An inline link fading to `text-hover`. Always `w-fit`, so the hit area matches the glyphs rather than the column. `external` defaults to `true`; pass `false` for `mailto:`.

### `PlusIcon` / `ExternalLinkIcon`
`PlusIcon` takes `size`: `18` (toggle, cards) or `9` (accordion rows). The two entries carry hand-picked stroke widths — 1.5 at 18px paints 1.93px, 2.75 at 9px paints 1.77px — so the glyph does not get lighter as it gets smaller. A third size means re-tuning the stroke, which is a design decision and belongs in the icon file.

## Composition rules

**Free:** which primitives appear, their order, which variant of each, and content length.

**Locked:** everything else. No raw palette steps, no arbitrary colour or type values, no `className` that restyles a primitive's own appearance.

**Only `Field` accepts `className`**, and only for position — it is a block in a grid, so where it sits genuinely is the caller's business (`hidden sm:flex`, `col-start-2 h-full justify-end`). `Label`, `Tag`, `TagList` and `TextLink` take none: each is placed by its parent, so there is nothing legitimate to override. An escape hatch nothing uses is an invitation to the drift the closed variant sets exist to prevent; reopening one is a one-line change when a call site earns it.

Where the hatch does exist it is narrow by construction, not by convention. `cn()` concatenates rather than merging (no `tailwind-merge`), so a `className` duplicating a utility the primitive already sets **loses** — source order decides. Overrides that add properties work; overrides that fight the primitive silently don't. If you need one, the system has a gap: add the variant here and in the component.

## Do / Don't

### Do
- Reach for `Field` before writing a label and a stack by hand
- Use `text-body` for anything that is prose — it is the spine of the panel and the card alike
- Let `bg-surface` and `bg-page` carry the light/dark flip; components should need almost no `dark:` classes
- Keep the 20px gutter at every level — the miniature is only convincing because the rhythm is self-similar
- Put optical corrections (`mb-[1px]` on an icon) in the component that owns the glyph, with a comment saying they are optical

### Don't
- Don't write `neutral-*`, `zinc-*` or a hex outside `globals.css`
- Don't add a colour. There is no accent; the videos are the colour
- Don't add a second font or a second weight
- Don't add elevation — one shadow token pair exists and it means "this visual lifts", not "this is above that"
- Don't pin a line-height on `text-label`
- Don't reach for `@apply`. A repeated string is a component

## Motion

GSAP owns all motion; CSS transitions are limited to press feedback and colour fades. The one exception is the on-load reveal of the cards and the info toggle (`reveal-on-load`): it is a CSS animation so it starts at first paint rather than at hydration, which is what the page's LCP waits on. It uses `--ease-out-quad`, the same curve as the `power2.out` that reveals use everywhere else. This is not a token layer — the vocabulary is GSAP ease *names*, kept consistent by convention:

| Ease | Used for |
|---|---|
| `expo.inOut` | Anything that opens or closes — the shell scale, the card Flip, glyph rotation |
| `expo.out` | Fades and pins that need to arrive fast and settle |
| `power2.out` | Reveals on load, and the slider's release |
| `power1.out` | Accordion body height |

Durations cluster at 0.15/0.25/0.4/0.6. The one CSS ease, `--ease-out-expo`, is the same curve as `expo.out` so a pressed button matches a GSAP-driven one.

Two constraints worth knowing before touching a transform:
- GSAP writes `translate/rotate/scale: none` inline on anything it transforms, so a Tailwind `scale-*` on the same element can never win. Put the class on an untouched wrapper, or drive it through GSAP.
- A transform makes an element the containing block for `fixed` descendants. `InfoToggle` lives outside `AppShell` for exactly this reason — inside, it would shrink with the miniature and become unclickable.

## Agent prompt guide

- page `#ffffff` / `#0a0a0a` · surface `#f5f5f5` / `#171717` · chip `#e5e5e5` / `#404040`
- text `#171717` / `#e5e5e5` · muted `#525252` / `#a3a3a3` · hover `#737373` / `#a3a3a3`
- one font, bold only · body 14px/1.3/-0.01em · labels 9px uppercase, 0.1em tracking, muted
- radius 4px visuals, 2px chips · visuals are 7:5 · 20px gutters · no accent, no second weight

**Example — an info block:** `<Field label="Services">` renders "SERVICES" in 9px muted caps, 6px above its content. Body copy in 14px foreground, first line indented 20px (`indent-5`).

**Example — a tag row:** `<TagList>` of `<Tag>` chips, 8×4px padding, 2px radius, chip fill, 9px uppercase tracked caps. Add `href` and it gains a hover fill and a 10px outbound arrow.

## Quick start

The authoritative token set is `app/globals.css` — read it rather than this excerpt.

```css
@import "tailwindcss";

:root {                                   /* primitive → semantic */
  --surface: var(--color-neutral-100);
  --foreground: var(--color-neutral-900);
}
@media (prefers-color-scheme: dark) { :root { /* … flipped … */ } }

@theme inline {                           /* `inline` is required, or the flip never lands */
  --color-surface: var(--surface);
  --color-foreground: var(--foreground);
}

@theme {
  --text-body: 0.875rem;
  --text-body--line-height: 1.3;
  --text-body--letter-spacing: -0.01em;
  --radius-card: 4px;
}
```
