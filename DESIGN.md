# Design system

> One object, seen at three sizes: a card, a thumbnail, a whole site made miniature.

The canvas is monochrome and almost empty. Hierarchy comes from greys and size, so the colour on the page is the project videos. The one accent, pure RGB blue, appears only in passing: on selected text, and on the scroll bar over the wordmark while a visitor scrolls the marquee. One typeface, FT Kunst Grotesk Bold, at three sizes: 18px (16px on phones) for the wordmark and the info view, 14px for the cards, 9px for the cards' labels and tags. The cards title each block with a 9px uppercase label; the info view sets its titles like the rest of its text, in a column of their own (on phones, above the text and in the labels' grey). Surfaces are flat apart from one subtle shadow on project visuals. Spacing is a 20px gutter (`p-5`) at every level, which is what lets the miniature read as a true scale model of the site.

Light and dark mode follow the operating system (`prefers-color-scheme`); there is no toggle.

**Where it lives:** the tokens are in [`app/(site)/globals.css`](app/(site)/globals.css); the building blocks are in [`components/ui.tsx`](components/ui.tsx).

## Colours

Each colour is a Tailwind class. The values come from Tailwind's `neutral` grey ramp and switch automatically in dark mode. **Components use these names only**: a `neutral-*`, `zinc-*` or hex value outside `globals.css` is a bug.

| Class | Light | Dark | Use for |
|---|---|---|---|
| `bg-page` | `#ffffff` | `#0a0a0a` | The page itself (it scales with the site in the info view) |
| `bg-surface` | neutral-100 | neutral-900 | Project cards and the info view's backdrop |
| `bg-chip` | neutral-200 | neutral-700 | Tag fills |
| `bg-chip-hover` | neutral-300 | neutral-600 | Tag fills on hover (linked tags only) |
| `text-foreground` | neutral-900 | neutral-200 | Body text, headings, icons |
| `text-muted` | neutral-500 | neutral-400 | Titles: the cards' 9px labels and, on phones, the info view's section titles; nothing else |
| `text-chip-foreground` | neutral-800 | neutral-200 | Tag text |
| `text-hover` | neutral-500 | neutral-400 | Links on hover |
| `text-on-media` | `#ffffff` | `#ffffff` | The + over a playing video (white in both modes, or it would vanish on dark footage) |
| `bg-accent` | `#0000ff` | `#0000ff` | The text selection and the header's scroll bar, nothing else |

`surface` is darker than `page` in light mode and lighter in dark mode: it marks a different *object*, not a higher layer.

## Type

One family, one weight: FT Kunst Grotesk Bold (700), loaded locally with `next/font` as `--font-ftkunst`. Emphasis comes from size or colour, never a second weight.

| Class | Size | Line height | Tracking | Use for |
|---|---|---|---|---|
| `text-label` | 9px | inherited | 0.1em | Block titles on the cards and tag text, always uppercase (`Field` and `Tag` do this) |
| `text-body` | 14px | 1.3 | -0.01em | Card details |
| `text-heading` | 18px, 16px on phones | 1.3 | -0.015em | The header wordmark |
| `text-lead` | 18px, 16px on phones | 1.2 | -0.008em | All text in the info view, titles included |

`text-label` has no line-height on purpose: labels sit inside `text-body` and inherit its 1.3. `text-heading` and `text-lead` are the same size but are separate roles, so the header can change on its own.

## Space, shape, shadow

Spacing is Tailwind's default 4px scale. `p-5` (20px) is the gutter everywhere.

| Token | Value | Use for |
|---|---|---|
| `--radius-card` | 8px, drawn as a squircle | Project visuals, the open thumbnail, the miniature (see *Corners* below). Also `RADIUS` in `InfoShell.tsx` and the `@property` initial value in `globals.css`: change all three |
| `rounded-chip` | 2px | Tags |
| `aspect-thumb` | 7 / 5 | Any presented project visual |
| `shadow-card` | Tailwind's `shadow-sm` shape, our tint | Contained visuals and the miniature |
| `shadow-card-hover` | Tailwind's `shadow-md` shape, our tint | The same, hovered |

### Corners

The visuals use **squircle** corners: iOS-style continuous corners, where the curve eases into the straight edge instead of meeting it at a point (Figma's corner smoothing at 60%; the same as the jonasbaun-portfolio project). They are a CSS mask, the `squircle` class in `globals.css`, so they work in every browser and also clip playing video.

- A mask clips its element's own shadow, so a shadowed visual is two boxes: the outer one draws `shadow-card` (`rounded-card` only shapes that shadow), the inner one has `squircle`.
- The radius is `--squircle-radius` (default 8px). The "full" card animates it from 0 to 8px as it opens; the info miniature sets it from GSAP and only carries the mask while open.
- Tags keep plain `rounded-chip` (2px): a squircle that small is invisible.

The shadow tint (`--shadow-tint`) is a barely-there grey in light mode and near-black in dark mode, where a light shadow would look like a glow.

## Building blocks (`components/ui.tsx`)

Small components the info panel and the cards are built from. Each has a fixed set of looks: you choose a variant, you don't restyle it. If you need a new look, add a variant here rather than overriding it where it's used.

| Component | What it is | Props |
|---|---|---|
| `Field` | A 9px label with content beneath it; every card row is one | `label`; `className` for position only (e.g. `col-start-2`) |
| `InfoRow` | A section of the info view: its title in the first column, its content across the rest (3 columns, 4 from `xl`); on phones the title sits above, and Links and Office share a row | `label` |
| `Tag` | A small filled chip (a role, a technology, a mention) | `href` makes it a link, with a hover fill and an ↗ icon |
| `TagList` | The wrapping row that tags sit in | — |
| `TextLink` | An inline link that fades on hover; opens in a new tab | `external={false}` for `mailto:` links |
| `RichText` | Paragraphs and links from Sanity (the info text) | `value`; unstyled, the wrapper sets size and indent |
| `PlusIcon` | The + that rotates to × | `size`: `18` (toggle, cards) or `9` (accordion); each size has a tuned stroke width |
| `ExternalLinkIcon` | The ↗ for outbound links | `size`: `10` or `12` |

`Field` is the only one that takes a `className`, and only for placement. The class helper appends rather than merges, so a class that fights the component's own styles loses.

## Motion

GSAP does almost all animation. CSS is used only for small transitions (button presses, hovers, colour fades), for the corners of a "full" card as it opens (see *Corners*), and for the **load fade** of the + and, from `md`, the marquee (`reveal-on-load`), which is CSS so it can start before JavaScript loads. On phones the marquee has no load fade: its first cover is the page's largest paint.

Eases are GSAP names, used consistently:

| Ease | Used for |
|---|---|
| `expo.inOut` | The big changes that open or close: the info view, the card Flip and their + rotating; the accordion closing |
| `expo.out` | Fades and presses that should arrive fast and settle; the accordion opening |
| `power2.out` | Load reveals, auto-play easing to a stop, and the marquee centring a card after a drag without a throw (a throw glides to a card on its own momentum) |
| `power1.out` | The text of an opening card or info view, row by row; the accordion's text |

When a card or the info view opens, its text rises in row by row, each row just after the one above (`stagger`: 0.03 seconds on the cards, 0.02 in the info view, which has more rows), so it still reads as one movement. A row is anything marked `data-reveal`; `Field` and `InfoRow` already are. Both use `power1.out`: on a faster ease the rows visibly pull apart. Closing is one fade, with no stagger.

Durations cluster at 0.15 / 0.25 / 0.4 / 0.6 seconds. The two CSS eases match GSAP curves exactly: `--ease-out-expo` is `expo.out` (button presses) and `--ease-out-quad` is `power2.out` (the load fade, and the cards' hover and press).

The wordmark scrambles on load and on hover. From `md`, the load scrambles the whole name and settles it left to right; on phones, where the name is readable from the first paint, a wave passes through it instead. On hover, the letters around the cursor scramble, tapering off with distance. All three run on the same code: letters dim slightly, slow down and ease back as they settle (the `SCRAMBLE` values in `Header.tsx`). Each letter keeps its own width, so nothing around it moves; spaces never scramble.

Two things to know before animating a transform:
- GSAP writes `scale/rotate/translate: none` inline on anything it animates, so a Tailwind `scale-*` class on the same element never wins. Put the class on a wrapper.
- A transformed element becomes the positioning box for its `fixed` children. That's why the + button lives outside the scaled site (`InfoShell`).

## Do / don't

**Do**
- Use `Field` (cards) or `InfoRow` (info view) instead of hand-building a title and its content.
- Use `text-lead` for text in the info view and `text-body` for text on the cards.
- Let the colour tokens handle dark mode; components should need no `dark:` classes.
- Keep the 20px gutter at every level.

**Don't**
- Write `neutral-*`, `zinc-*` or a hex outside `globals.css`.
- Add a colour (the videos are the colour), use `accent` for anything permanently visible, or add a second font or weight.
- Add elevation beyond the one card shadow.
- Use `@apply`. A repeated class string should become a component.

## Scope

This is a one-page site, so there is deliberately no block library or page builder: editors change words, order and covers in Sanity, never layout. Revisit that if a second kind of page appears (a case-study page, a journal), a third card- or panel-like component shows up, or editors need layout control.
