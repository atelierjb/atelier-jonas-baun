# Component contracts

The site is one route, so there is no block library and no page builder — see
[Scope](#scope) at the bottom for why, and for the trigger that would change it.
What follows is the contract for every component that exists, in the three layers
they belong to.

`DESIGN.md` owns the token layer and the styling rules. This file owns
*structure*: what each component is for, what it holds, and what may vary.

| Layer | Where | Knows about | May be composed freely |
|---|---|---|---|
| Primitives | `components/ui/` | tokens only | yes |
| Features | `components/` | content shape + primitives | yes |
| Shell | `AppShell`, `Nav`, `InfoToggle` | app state | no — one instance each |

---

## Primitives

Token-aware, content-agnostic. None of them knows what a project is.

### `Label`
**Role:** titles a block of information — "Project", "Deliverables", "Contact".

| Prop | Type | Notes |
|---|---|---|
| `children` | ReactNode | the label text |

No variants, no `className`. Always rendered by `Field` in practice.

### `Field`
**Role:** a `Label` with its content beneath it. The unit every information block
on the site is built from — 8 in the info panel, 6 in a project card.

| Prop | Values | Default |
|---|---|---|
| `label` | string | required |
| `density` | `default` (6px gap) · `compact` (4px gap) | `default` |
| `className` | string | position only |

`compact` is the project card, which packs more rows into a fixed aspect ratio.
The set is closed at two: a third value would mean the layout is being nudged
rather than chosen.

`className` is the one escape hatch in the system, and only for *position*
(`hidden sm:flex`, `col-start-2 h-full justify-end`). Restyling is not available:
`cn()` concatenates, so a class fighting one the primitive already sets loses.

### `Tag`
**Role:** a small filled chip — a role, a technology, a publication.

| Prop | Values | Default |
|---|---|---|
| `children` | ReactNode | required |
| `href` | string | omitted |

`href` **is** the variant switch: with one, the chip gains a hover fill and a
10px outbound icon and renders inside an anchor. There is deliberately no
`variant` prop to get out of sync with it.

### `TagList`
**Role:** the wrapping row Tags live in. Takes `children`, not an items array —
the three call sites map over different shapes, and an API swallowing all three
would explain more than the map it replaced.

### `TextLink`
**Role:** an inline link that fades toward `hover`.

| Prop | Values | Default |
|---|---|---|
| `href` | string | required |
| `external` | boolean | `true` |

`external={false}` for `mailto:`, which should not get `target="_blank"`.

### `RichText`
**Role:** info-panel prose from Sanity. Takes `value` (Portable Text) and nothing
else. Renders paragraphs as bare `<p>` and links through `TextLink`, choosing
`external` from the `mailto:` prefix. No styling of its own — the wrapper sets
type and indent, which is why the same blocks work at `text-lead` and `text-body`.

### `PlusIcon` / `ExternalLinkIcon`
**Role:** the two glyphs used in more than one place.

`PlusIcon` takes `size`: `18` (info toggle, project cards) or `9` (accordion
rows). The two entries carry hand-picked stroke widths so the glyph does not get
lighter as it gets smaller. A third size means re-tuning the stroke — a design
decision, so it lives in the icon file rather than at a call site.

---

## Features

These know the content shape. `Project` is defined in
`components/SliderItem/types.ts` and is what `PROJECTS_QUERY` in
`sanity/lib/queries.ts` projects the `project` documents onto; `Info` is in
`sanity/lib/fetch.ts`. The schema in `sanity/schemaTypes/` is the editor's side of
the same contract.

### `Slider` — `components/Slider/`
**Role:** browse the work. The site's main view.

`index.tsx` is composition only. `useMarquee.ts` owns the mechanism — one
infinite GSAP tween that drag, wheel, auto-play and the mobile snap all scrub
through `tl.totalTime()`. `scrub.ts` holds that as pure functions.

It is one hook rather than four because the four inputs are not four behaviours;
they all convert a pixel delta to a time delta and write the same playhead.
Splitting them would mean handing three mutable refs across a boundary.

### `SliderItem` — `components/SliderItem/`
**Role:** one project, closed (full-bleed visual) or open (thumbnail + details).

| Prop | Type |
|---|---|
| `project` | `Project` |
| `isOpen` | boolean |
| `onToggle` | () => void |

Four files, by what owns what:

- `index.tsx` — the refs, and therefore the Flip morph and press feedback.
- `ProjectVisual.tsx` — the Flip target. `project.type` (`full` / `contained`) ×
  open state picks one of four box classes. **Its inner markup is identical
  across states on purpose:** restructuring the DOM mid-Flip makes the visual
  jump.
- `ProjectDetails.tsx` — the text half. Pure `ui/` composition; every section is
  optional and guarded, because the JSON carries different fields per project.
- `useProjectMedia.ts` — what may load and play. An observer is needed at all
  because the marquee scrolls *horizontally*, which native lazy-loading and
  autoplay heuristics don't consider. Two disjoint bands (warm, then play) give
  hysteresis and a buffering runway, and **playback never touches React state**:
  the array is tripled, so routing 33 cards' threshold crossings through
  `setState` re-rendered every card several times a second. Sources come from
  `lib/bunny.ts`; the `poster` is what removes the flicker.

### `ServicesAccordion` — `components/ServicesAccordion.tsx`
**Role:** the services list, as an accordion whose items open independently, so
two descriptions can be read against each other. Content is `info.services`
from Sanity, passed in as a prop; each item's array `_key` is its id.

### `InfoPanel` — `components/InfoPanel.tsx`
**Role:** who the practice is. Composed almost entirely of `Field`s, with the
prose sections rendered through `RichText`. Takes the `info` document as a prop
from the layout; a section with no content is omitted, label and all.

Stays mounted and in flow when closed — it simply lands off-screen past the
viewport-sized frame, which is what lets its fade-out actually run.

---

## Shell

One instance each, mounted in `app/layout.tsx`. Not composable, and not intended
to be reused.

- **`AppShell`** — scales the whole site into a miniature when the info view
  opens. Deliberately one file; the reasoning is in `CLAUDE.md`.
- **`Nav`** — the header, with the scramble reveal that also unhides
  `#slider-section` and `#info-toggle`.
- **`InfoToggle`** — the + / ×. Lives *outside* `AppShell` because a transform
  makes an element the containing block for fixed descendants, so inside it the
  button would shrink with the miniature and become unclickable.
- **`InfoContext`** — shared open state plus `registerCapture`, which lets
  `AppShell` and `InfoPanel` both measure their geometry before a toggle commits.

---

## Composition rules

**Free:** which primitives appear, their order, which variant of each, content
length.

**Locked:** everything else. No inline styles, no arbitrary values, no layout
overrides beyond `Field`'s positional `className`, no raw palette steps.

Needing something the variants don't cover means the system has a gap. Add the
variant deliberately, here and in the component — never patch at the call site.

---

## Scope

**No block library, on purpose.** A pattern library needs roughly 8+ content
routes with sections recurring across them. This site has one route. Below that
there is no second page to share patterns with, and a block layer is indirection
with nothing behind it.

What *does* apply at this size is everything else: closed variant sets,
decomposed components, no open styling APIs, names that survive a redesign.

**Revisit the full track when any of these happens:**

- a second content route appears (a case study page, a journal, an index);
- a third `*Card` or `*Panel` shows up;
- a second editor, or a need for page-level layout control in the Studio.

**The CMS is in, the page builder is not.** Content moved to Sanity so it can
be published without a deploy, but the schema mirrors these contracts rather
than offering blocks: a case is one fixed shape, the info panel is one fixed
document, and its prose allows paragraphs and links only. Editors change words,
order and covers — never layout.

**Known naming caveat.** `Slider` / `SliderItem` / `SliderClient` are named for
the mechanism rather than the content. They pass the redesign test as a
consistent set and are load-bearing in `CLAUDE.md`, so they stand — but if the
marquee is ever replaced, `ProjectMarquee` / `ProjectCard` are the names that
would survive it.
