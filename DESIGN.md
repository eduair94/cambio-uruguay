---
name: Cambio Uruguay
description: A light-first, evidence-led interface for comparing Uruguay's public market information.
colors:
  midnight-canvas: '#0a0e1a'
  navy-surface: '#121a2e'
  paper-canvas: '#f6f7f9'
  paper-surface: '#ffffff'
  white: '#ffffff'
  ink-black: '#000000'
  action-blue: '#1976d2'
  link-sky: '#64b5f6'
  ink-blue: '#1565c0'
  accent-blue: '#448aff'
  amber-signal: '#ff8f00'
  amber-deep: '#ff6f00'
  teal-context: '#26a69a'
  teal-deep: '#00796b'
  success-green: '#00e676'
  light-success: '#2e7d32'
  warning-amber: '#ffc107'
  error-orange: '#dd2c00'
  light-error: '#bf360c'
  sentiment-positive: '#35d07f'
  sentiment-neutral: '#7d8aa3'
  sentiment-negative: '#ff655d'
  map-shade-1: '#d6e6f5'
  map-shade-2: '#a8cae8'
  map-shade-3: '#75a9d7'
  map-shade-4: '#3d80ba'
  map-shade-5: '#15517e'
  map-no-data: '#d4d9df'
  map-ink: '#102c4c'
typography:
  display:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: 'clamp(1.55rem, 4.4vw, 2.5rem)'
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: '-0.02em'
  content-title:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: 'clamp(1.5rem, 3vw, 2.125rem)'
    fontWeight: 300
    lineHeight: 1.14
    letterSpacing: '-0.02em'
  headline:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: 'clamp(1.35rem, 3vw, 1.75rem)'
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: '-0.01em'
  title:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 500
    lineHeight: 1.6
    letterSpacing: '0.0125em'
  lead:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '1.075rem'
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: '0.03125em'
  body:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: '0.03125em'
  secondary-body:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '0.95rem'
    fontWeight: 400
    lineHeight: 1.5
  list-text:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.45
  meta:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '0.8rem'
    fontWeight: 400
    lineHeight: 1.35
  stat:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 700
    lineHeight: 1.2
  label:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: '0.0333em'
  eyebrow:
    fontFamily: 'Open Sans, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: '0.18em'
rounded:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  pill: '999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '24px'
  xl: '40px'
components:
  button-primary:
    backgroundColor: '{colors.action-blue}'
    textColor: '{colors.white}'
    typography: '{typography.label}'
    rounded: '{rounded.xs}'
    padding: '0 20px'
    height: '40px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.link-sky}'
    typography: '{typography.label}'
    rounded: '{rounded.xs}'
    padding: '0 16px'
    height: '40px'
  card:
    backgroundColor: '{colors.navy-surface}'
    textColor: '{colors.white}'
    rounded: '{rounded.lg}'
    padding: '24px'
  card-compact:
    backgroundColor: '{colors.navy-surface}'
    textColor: '{colors.white}'
    rounded: '{rounded.md}'
    padding: '16px'
  input:
    backgroundColor: '{colors.navy-surface}'
    textColor: '{colors.white}'
    rounded: '{rounded.xs}'
    padding: '0 16px'
    height: '48px'
  chip:
    backgroundColor: '{colors.action-blue}'
    textColor: '{colors.white}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '0 12px'
    height: '32px'
  eyebrow:
    backgroundColor: 'transparent'
    textColor: '{colors.link-sky}'
    typography: '{typography.eyebrow}'
---

# Design System: Cambio Uruguay

## Overview

**Creative North Star: "La Mesa de Mercado"**

Cambio Uruguay feels like a well-run market desk after dark: many live signals, one calm frame, and
no ambiguity about what is actionable. Deep navy surfaces establish continuity while blue, amber,
teal, green, and orange communicate roles rather than decorate.

The system is information-dense but never cramped. Familiar Material controls, generous container
spacing, short transitions, and visible provenance make complex financial content easy to scan on a
phone moments before a decision.

The implementation is Vuetify 4 running a restored Material 2 look: the v3 type ramp, elevation
scale, and uppercase button/overline casing are pinned back in `app/assets/variables.scss` and
`app/assets/css/legacy-vuetify.css`. The site's Vuetify look lives in one blueprint,
`app/utils/vuetifyBlueprint.ts`: the two themes and their tokens, the component defaults, the v3
display thresholds and the icon set. `app/plugins/vuetify.ts` passes it as `blueprint` and keeps
only what depends on the request (locale) or the bundle (registered components). Light is the SSR
default and `useThemeMode` swaps to the persisted or system preference after hydration.

**Key Characteristics:**

- Light on a first visit, including when the operating system is dark. Preserve an explicitly saved dark or system preference; both palettes remain fully usable. This default follows the mobile property-search feedback of September 2026.
- Evidence and freshness stay close to every comparison or recommendation.
- Color carries meaning; hierarchy comes from type, spacing, and tonal layering.
- Responsive layouts recompose instead of merely shrinking.
- Motion acknowledges state changes without delaying access to content; one authored moment (the
  rate board) and soft, scripted arrivals everywhere else.
- The only ornament is an engraving in the manner of a banknote vignette, printed in the theme's
  link ink: never an aurora, a glass panel or a gradient headline.
- Every token has a light-theme counterpart chosen for contrast, not for symmetry.

## Colors

The palette combines a midnight financial canvas with cool blue actions and semantically reserved
signal colors. Each semantic role is defined twice — the light theme deepens the hue rather than
reusing the dark one, because the same swatch cannot clear 4.5:1 on both `#0a0e1a` and `#ffffff`.

The values below are a copy for reading. The code holds the real ones: the theme colors in
`app/utils/vuetifyBlueprint.ts`, most of them as Vuetify's Material names (`colors.blue.darken2`
is `#1976d2`, so a search for the hex finds nothing), and the `--cu-*` tokens in
`app/assets/css/tokens.css`. A color changes there first and then here.
`app/tests/unit/designPalette.test.ts` checks that every color below is in the file where it
lives, and that the copy in `.impeccable/design.json` equals this list. `impeccable doctor` reads
that copy, since it only searches the CSS files named here.

### Primary

- **Action Blue** (`#1976d2`): The main action, active navigation, selected state, focus ring, and
  the skip link. Identical in both themes.
- **Link Sky** (`#64b5f6`): Anchors, small blue labels, and kickers on dark surfaces.
- **Ink Blue** (`#1565c0`): The light theme's `link` token. Small bold blue text (12–14px kickers,
  channel labels, "from" prices) must use the link token, not Action Blue — Action Blue measures
  ~4.2:1 at 12px on tinted panels.
- **Accent Blue** (`#448aff`): The light theme's `accent`; reserved for rare emphasis, not actions.

### Secondary

- **Amber Signal** (`#ff8f00`) / **Amber Deep** (`#ff6f00`): Rankings, attention markers, ruler
  ticks, and secondary emphasis. Amber Deep is the light-theme `secondary`.
- **Teal Context** (`#26a69a`) / **Teal Deep** (`#00796b`): Supporting information and contextual
  data that is neither success nor warning. Teal Deep is the light-theme `info`.

### Tertiary

- **Success Green** (`#00e676`) / **Light Success** (`#2e7d32`), **Warning Amber** (`#ffc107`),
  **Error Orange** (`#dd2c00`) / **Light Error** (`#bf360c`): Status colors, always with a label or
  icon. The light variants exist because `deepOrange darken-1` (3.47:1) and `green darken-2`
  (4.11:1) both failed on the `/estado` status chips.
- **Sentiment Positive / Neutral / Negative** (`#35d07f`, `#7d8aa3`, `#ff655d`): the three-way
  opinion split on Reddit-mined pages. These are **fill** colors for distribution bars and dots. As
  text they must be mixed toward the surface ink — `color-mix(in srgb, var(--tone) 45%,
rgb(var(--v-theme-on-surface)))` — because the raw hues measure 2.0–2.9:1 on white.

### Neutral

- **Midnight Canvas** (`#0a0e1a`): The dark application background.
- **Navy Surface** (`#121a2e`): Cards, menus, fields, and elevated dark surfaces.
- **Paper Canvas** (`#f6f7f9`) and **Paper Surface** (`#ffffff`): The light theme's background and
  content surfaces.
- **White** (`#ffffff`): Primary dark-theme text and text on strong filled actions.
- **Ink Black** (`#000000`): **never solid.** It exists only as the light theme's ink at reduced
  alpha, mirroring Vuetify's emphasis levels: `0.76` for a lead paragraph, `0.74` for muted
  text, hints and field labels (`--v-medium-emphasis-opacity`, never a percentage by hand), `0.12`–`0.1` for hairlines, `0.02` for a card's tonal fill. The dark theme's
  counterpart is White at `0.82` / `0.14` / `0.03`. Both are surface ink, not palette colors: a
  solid black or a solid white fill is drift.
- Muted dark text is drawn from the canvas ramps (`#b3bdcc`, `#b5bdc9`, `#818da0`), not from grey.

### Map Data

Choropleth maps (rental zones, rental analysis) paint values, not surfaces, so their colors are a
sequential ramp rather than theme tokens — the fill has to stay readable against OpenStreetMap
tiles, which are neither of our canvases.

- **Map Shade 1–5** (`#d6e6f5`, `#a8cae8`, `#75a9d7`, `#3d80ba`, `#15517e`): the five quantile bins
  of the active metric, light to dark. Always fills at `0.78` opacity over the tile layer, always
  accompanied by a legend that repeats each bin's numeric range: color alone never carries the
  value.
- **Map No Data** (`#d4d9df`): a zone with no measurement. Deliberately outside the blue ramp — it
  is not "the lowest value", and the legend labels it as its own class.
- **Map Ink** (`#102c4c`): the stroke of the selected polygon and of `:focus-visible`, over the
  white `#ffffff` stroke every other polygon carries. It is the only place this value is used, and
  never as a fill or as text.

### Named Rules

**The Signal Has a Job Rule.** Saturated colors must communicate action, selection, tier, or status;
large decorative color fields are reserved for authored feature surfaces.

**The Paired Contrast Rule.** Every colored surface must be checked in both themes; permanent dark
slabs use the shared `.on-dark` treatment.

**The Link Token Rule.** Blue text below 16px uses `rgb(var(--v-theme-link))`. Inside a tonal alert the
token is mixed 18% toward the surface ink (`critical.css`): on a tinted fill the bare token measured
4.47:1. `--v-theme-primary`
is for fills, strokes, and focus rings — as small text on a tinted panel it fails AA.
When blue LETTERS are wanted (a step number on a tint, a badge, a rank) a page writes
`color: var(--cu-primary-ink)`: Action Blue mixed toward the surface's own ink by a ratio set on
each theme element (`--cu-ink-primary`, `critical.css`). `.text-primary` uses the same token, and
`.text-error` its sibling ratio. Raw, they measured 3.76:1 and 3.65:1 on the navy surface (axe,
2026-11-30); 231 page rules painted text with the raw token until that day, and
`app/tests/unit/primaryInkToken.test.ts` keeps a new one out. `.text-disabled` is quiet text here, not a
disabled control, and sits at 60 % of the ink.

**The Status Ink Rule.** Amber, orange, teal, green and red as small TEXT (a badge, a verdict, a warning line
at 12–13px) are `var(--cu-warning-ink)`, `var(--cu-secondary-ink)`, `var(--cu-info-ink)`, `var(--cu-success-ink)` and
`var(--cu-error-ink)` (`app/assets/css/tokens.css`): the theme hue in dark, a darker tone in light, where `#ff8f00`
measured 2.28:1 and `#00897b` 4.31:1 on white. The token switches with the theme, so a page never
writes a `.v-theme--light X { color: #8a4f00 }` mirror again; five did until 2026-12-05. Fills,
strokes and dots keep `rgb(var(--v-theme-warning))`. `color="secondary"`, `"success"`, `"warning"`, `"info"`,
`"error"` and any palette hue (`color="teal"`) on a chip or a button already take a readable ink from
`critical.css`: never lighten or darken a chip by hand. Muted text is
`var(--v-medium-emphasis-opacity)`, 74 % of the ink in the light theme (60 % passed the norm and was still hard to
read on a phone, 2026-12-27); `.text-disabled` takes the same ink, and never by `opacity` on a box that also holds a coloured chip or a link.

**The Map Ramp Is Data Rule.** The map shades, Map No Data and Map Ink are the only literals allowed
outside the theme tokens, and only inside a map layer: they answer to the tile background, not to
the light/dark surfaces. They never become text, chips, borders or panel fills, and a map that uses
them always ships the legend that decodes them. The ramp lives twice today —
`app/components/rentals/zones/Explorer.vue` and `app/utils/rentalAnalysisMap.ts` — and the two must stay
identical; a third map imports one of them instead of pasting new hexes.

**The Ramp Not Grey Rule.** Secondary text on a colored surface is tinted from that surface's own
hue ramp. A grey (`#9e9e9e`, `#757575`) on either canvas fails AA and is remapped away globally in
`critical.css`.

## Typography

**Display Font:** Open Sans (sans-serif fallback)
**Body Font:** Open Sans (sans-serif fallback)

**Character:** A single workhorse family keeps rates, labels, tools, and long-form explanations in
the same practical voice. Hierarchy relies on weight, scale, measure, and rhythm — not decorative
font switching.

### Hierarchy

- **Display** (800, `clamp(1.55rem, 4.4vw, 2.5rem)`, 1.1, -0.02em, `text-wrap: balance`): the page
  thesis. This is the `.hero-title` idiom shared by the landing heroes; the tracking tightens as the
  size grows.
- **Content Title** (300, `clamp(1.5rem, 3vw, 2.125rem)`, 1.14, -0.02em, `text-wrap: balance`): a
  heading whose text is _content_ rather than a written label — a product name, a full sentence, a
  question. It is capped below Display because its length is not ours to control: the same rule at
  Display size turned a 62-character section heading into four lines and a quarter of the viewport.
  Pair it with a measure of 24–28ch so it breaks at two lines, never four. Class: `cu-content-title`.
- **Headline** (700, `clamp(1.35rem, 3vw, 1.75rem)`, 1.2): major section openings inside a page.
- **Title** (500, 1.25rem, 1.6): card, tool, and dialog titles. Matches Vuetify `text-h6`.
- **Lead** (400, 1.075rem, 1.65): the paragraph that answers the page's question
  before any section does — the `.lead` under an `h1`. It is a _documented role, not drift_: the
  same declaration appears verbatim on 18 pages, and it is deliberately the smallest step that
  still separates the opening paragraph from body copy. Flattening it to Body would erase that
  separation on all 18 at once, which is why the ramp records it instead. One per page.
- **Body** (400, 1rem, 1.5): reading text; it fills the page's column (The Text Fills The Column Rule).
- **Label** (700, 0.75rem, 0.0333em): metadata, compact controls, status labels, table meta.
- **Eyebrow** (700, 0.75rem, 0.18em, uppercase): the small colored kicker above a display heading or
  a section title. One per section at most.

Vuetify's Material 2 ramp (`text-h1` 6rem … `text-overline` 0.75rem) remains available for stock
components; authored page surfaces use the roles above.

### Named Rules

**The Number Breathes Rule.** Important rates and scores get surrounding quiet and tabular
alignment (`font-variant-numeric: tabular-nums`); they are not crowded with competing labels.

**The Four Steps Rule.** Dense data surfaces get four micro sizes and no more: 0.75rem (label),
0.8rem (meta), 0.875rem (list text), 0.95rem (secondary body). Nothing renders below 0.75rem. A
page that grows a fifth step is drifting, not designing. The four are now in the front-matter ramp
as `label` / `meta` / `list-text` / `secondary-body`, so the detector can tell a documented step
from a page-local invention — before, the rule lived in this prose only, and every one of the four
read as drift.

**The One Scale Rule.** A new page or component picks its sizes, it does not write them. The H1 is
`<PageHead>` or `cu-page-title` (`cu-section-title` on a listing sheet, a dense tool or a "not
found" state; `cu-content-title` when it is a product's name), a section's H2 is `cu-section-title`,
a block's H2 is `cu-block-title`, an H2 that only labels a column or a group (the footer, the search
results) is `cu-eyebrow`, and any other `font-size` is a `--cu-font-*` token. Never `text-h4
text-md-h3` on a title, nor a font property in a page's own `h2` rule: that is how titles of the same
rank came to four sizes, and the site to 180 `font-size` values (measured 2026-12-22, and all brought
to the scale that day). `app/tests/unit/typeScale.test.ts` fails any page, component, layout or shared
sheet that breaks it, with no list of exceptions; `pt` is allowed for `@media print`.

**The Stat Step.** A headline figure in a stat or metric card is `stat` (700, 1.5rem, tabular
nums) — the one size above Title that is not a heading. It exists because The Number Breathes Rule
needs a size to breathe at, and because 14 files had already converged on it.

**A Glyph Is Not Type.** A single decorative glyph — an emoji, a medal, a tier letter — is sized
like an icon, not off the ramp; `2rem` on `.cv-emoji`, `.podium-medal` and `.tier-letter` is
deliberate and stays. The distinction is whether the character is _read as text_: a number in a
card is, a 🥇 is not. Anything that is read as text uses a documented step.

**The One Eyebrow Rule.** A kicker marks a section that earns one. An eyebrow above every block is
grammar nobody chose.

## Layout

Content sits in a single centred column: `.container_custom` caps the page at **1280px** with 12px of
its own gutter (each page's `<VContainer>` adds the other 16px), and full-bleed routes (home, `/mapa`, `/sucursales`, `/avanzado`) opt out by route class
rather than by page-local CSS. The app bar is fixed; `VMain` reserves 64px at every width.
**The Bar Steps Aside Rule (2026-12-23).** Below 960px the app bar hides while the reader scrolls
down and comes back after 12px of scrolling up, from anywhere (`app/composables/useSiteHeader.ts`):
with the filters bar of a directory it covered 117px of a phone, and only the filters are used while
going through listings. It stays when a menu or the drawer is open, when the keyboard is on it, and
across a jump (an anchor, «Atrás»). A bar that sticks under it writes
`top: var(--cu-header-offset)` with `transition: top var(--cu-header-motion)`, never `64px`, so the
two move as one.

**The Page Fills Its Column Rule.** One width for every page, and the layout is the only one that sets
it (`app/layouts/default.vue`, «Reading column»): 1224px of content, or ~900 beside the desktop ad
rail. The page's `<VContainer>` fills the frame, and so does a page's single centred column (`<VRow
justify="center"><VCol md="10" lg="9">`), with or without the rail, so its edges always meet the
blocks the layout appends after it. **A page root never declares a width**, neither in a scoped rule
nor in a `style`: until 2026-12-21, 125 did, with twenty values between 720 and 1440, and /novedades
was 860px of page over a 1224px tail. A page that is one short
form and nothing else puts `cu-form-column` on its row and its name in the test's list.
`app/tests/unit/pageWidth.test.ts` fails on a new one; `npm run audit:column` measures every template.

**The Text Fills The Column Rule.** Paragraphs, lists, steps and leads use the same width as the
tables and cards around them. Until 2026-12-27 all of them stopped at 72ch: a note drew its table at
942px and the bullets under it at 620, so every section ended in a different place and the page looked
cut short on the right; the owner asked for it to be fixed for the whole site. So left-aligned text
never carries a `max-width` in `ch`, `px` or `rem`. What keeps a cap: centred text (the gap is even on
both sides), form fields and search boxes, charts and photos with their own proportion, and the text
inside a table cell. A line that reads too long is a sign the paragraph is too long: shorten it, or put
its content in a list, a table or two columns. `app/tests/unit/textWidth.test.ts` fails on a new cap.

**The Home Is One Column Rule.** The home is full-bleed only for its tinted bands: every section's
content sits on the site's own 1224px column and starts at its left edge, with one H2 size
(`cu-section-title`, through `<HomeSectionHeading>`). Only the hero is centred. Until 2026-12-22 it
had six H2 sizes (18 to 35px; on a phone, 34px under a 32px H1) and five left edges at 1920px,
because sections capped themselves at a 10/8 column or centred their head. A section that looks
empty at 1224px gets a second column (`WhereToChange.vue`: the question at the left, the ranking at
the right), never a narrower box. `app/tests/unit/homeSections.test.ts` keeps it.

Breakpoints are pinned to the Vuetify 3 thresholds in **both** `useDisplay()` and
`$grid-breakpoints` — xs 0, sm 600px, md 960px, lg 1280px, xl 1920px, xxl 2560px — so JS reflow and
CSS reflow happen at the same width. Vuetify 4's narrower defaults (md 840, lg 1145) are explicitly
overridden; keep the two lists in sync.

Spacing runs on a 4/8/16/24/40px rhythm, and a control group reads by the **contrast** between its
intervals, not by their size: **8px inside a group, 24px between groups**, roughly three to one. A
panel that uses one value for both — the filter rail shipped 20px everywhere — flattens into a
single evenly-spaced list no matter how correct each label is.

Desktop can support side rails, sticky markers, wide
comparison regions, and dense controls; mobile reorders the same evidence into one readable column
with 44px-or-larger interactive targets. No table ever scrolls sideways on a phone — an owner rule
since 2026-11-30, guarded by `app/tests/unit/tablesMobileContract.test.ts`: a table that slides hides
columns and reads as broken. Wide tables use, in order of preference, `<DataTableTools>` (records: each row
stacks into a record below 960px, and the server already renders it stacked) or the `cu-mobile-cards`
contract (small or explanatory tables, CSS only): put the class on the table, give every `<td>` a
`data-label`, and below 600px each row stacks into the same record. A table whose cells run past one line adds
`cu-roomy` alongside it, which owns the ≥600px rhythm the card mode never covered.

### Named Rules

**The Page Brings Its Container Rule.** The layout's 12px is not the gutter; it is the half the
layout can promise. Every page root is a `<VContainer>` (or a wrapper whose first child is one),
which adds the other 16px and the shared width cap, so content starts 28px from the edge on a phone
and sits in the same column on every route. A bare `<div>` or a `<v-row>` at the root gets only
the 12px — and Vuetify 4's grid no longer hides that behind the v3 negative row margins — which is
how 57 of 214 templates measured 12px on 2026-09-12 while the rest measured 28. Use `fluid` where
width is information (charts, wide tables, the branches directory) so the 1200px cap does not crop
them; the full-bleed exceptions stay on the route class, never on the page. Directories are the
one exception a page declares, and only as a flag the layout reads (The Directory Frame Rule).
`app/tests/unit/pageContainer.test.ts` reads the source; `npm run audit:gutters` reads the rendered
result.

**The Layout Owns The Top Rule.** The same 28px holds above the page: the layout's 12px plus a
16px first container, so content starts the same distance from the app bar as from the edge. The
page's own `py-*` no longer reaches the top — each page had chosen 16, 24, 32, 40 or 48 (56 pages
shipped `py-6 py-md-10`, 43 shipped `py-8 py-md-12`) and a breadcrumb added Vuetify's 16 on top,
so on 2026-09-22 the crumbs of `/celulares-uruguay` sat 67px under the bar and the H1 at 115: the
breadcrumb was farther from the bar than from the title it belongs to. A breadcrumb that opens the
page is the layout's on both sides: no top padding, 8px below it, the `<ul>`'s browser margin
zeroed and the next block's `margin-top` zeroed, with or without the family bar. Measured the same
day across the 47 pages that open with one, the crumb-to-title gap was 20, 24, 31, 32 or 40px:
`VBreadcrumbs` renders a `<ul>` that kept its 16px `margin-bottom` (before The Spacing Is Declared
Rule), a direct `<h1>` adds 22.8 that collapse with it, and two headers brought 16–20 of
their own. The one thing the rule cannot reach is a margin that collapses _through_ the next
block — equipar's eyebrow carried 12px from `.equipar p` and surfaced above its `<header>` — and
that is the page's to zero.
The rule lives in `app/layouts/default.vue` next to `.container_custom` and is the sibling of the one
`FamiliaNav.vue` applies after the family bar: when the bar renders it is the first child and owns
the gap; when it does not, the layout does. `app/tests/unit/layoutTop.test.ts` reads the source.

**The One Gap Rule.** The air between the blocks of a page is two values and one owner each.
`--cu-section-gap` (32px on a phone, 40 from 960px) separates two sections: `.cu-gap-below` or
`.cu-gap-above` in a template, the token in scoped CSS. `--cu-block-gap` (24 and 32) is the head to
the page, each side of a hairline, and the distance between the blocks of the page's foot. Never
both kinds in one gap, and never `mb-10` or `mb-12`, which are 40 and 48px on a phone too. The layout
also owns the page's bottom: the root container's bottom padding and its last block's margin are
zeroed, and `.layout-tail` is a grid whose gap is the only space between what it adds, so its blocks
carry no vertical margin. Reserved ad height is not blank space and is never cut. Measured on
2026-12-22 over 46 pages at 390px: 136 blank bands of 48px or more, nearly all of them two or three
owners adding up (share row's padding + its margin + the ad's; page padding + last margin + the
tail's 40). A fixed bottom bar carries `cu-bottom-bar`, and the footer, not the middle of the page,
makes room for it. Cards are closer than blocks: a `<VRow>` whose columns hold only cards takes
`--cu-card-gap` (12px on a phone, 16 from 600, 24 from 960) by itself, never a gutter written on the
page. `app/tests/unit/verticalRhythm.test.ts` reads the source.

**The Eyebrow Belongs To Its Title Rule.** The centred head that opens an index page — a chip, the
`h1`, a lead — is one group, and on a phone it spends its height on content. Measured at 390px on
`/contacto` (2026-11-30) the head took 250px for 147 of chip, title and lead: 39px separated the
chip from the title it announces (its own 16 plus the 0.67em a browser gives an `h1`, which cannot
collapse against an inline chip), and the lead's browser margin added 16 under the header's 24.
`.cu-page-head` on that `<header>` zeroed the browser's margins below 960px and left the desktop
alone, and on 2026-12-17 the desktop was the complaint: /buscar at 1287px spent 272px on a chip, a
title and a form (40 above the chip, 48 from chip to title, 40 below). Those heads are now one
component, `<PageHead>`: nothing above the chip on a phone and 16px from 960px (the layout's 28 is
the top), 12px from chip to title, 12 to the lead, 16 to whatever follows, 24 (32 from 960px) to
the page. Elsewhere a chip directly over an `h1`/`h2` has its own `mb-*` as the only gap, at every
width (The Spacing Is Declared Rule).

**The Rail Is Not The Column Rule.** A desktop ad rail comes out of the 1280px cap; it never
widens it. At lg the reading column already fills the cap edge to edge — there is no free gutter
until ~1928px — so the only honest place for a 300px rail from 1280 is inside the cap:
`.container_custom--rail` turns the container into a two-column grid (reading column, 24px gap,
300px), and `max-width`, `padding` and `.layout-tail` do not change, so the top and side
arithmetic (12 + 16 = 28) holds and the tail keeps its own column inside column 1. Everything
that is not the rail is pinned to column 1 — the page root, the family bar, the tail, the
content-end unit and whatever Auto Ads inserts (`.google-auto-placed`) — because a grid child
with no explicit column auto-places into the first free cell, and that cell can be the rail's
(the cars directory had exactly this bug with a `VRow`). The rule is unscoped on purpose: half of
the container's children carry no layout scope attribute (the page root is rendered by
`NuxtPage`, Google's div by Google), so a scoped rule compiles dead without an error. The grid
exists only while the rail renders — `useAds().canRender('sidebar')`: publisher id, slot id,
`normal` density — and only from 1280px; without it the route is byte-for-byte what it was,
including the margin collapsing between the container's children, which a grid stops. The rail
sticks at 80px (the 64px bar plus the 16px the page keeps under it), and that is acceptable only
because it covers nothing: it lives in its own column. A rail whose unit goes unfilled leaves its
column empty rather than reflowing the text to full width — a wider column mid-read is the
layout shift the reserved box exists to prevent. `app/tests/unit/adRail.test.ts` reads the source.

**The Directory Frame Rule.** A directory — filters beside a grid of results — is the one page where
width is the content: inside the 1280px cap with a rail, a 2048px monitor showed two cards per row
and 376px of empty screen on each side (`/autos-usados-uruguay`, 2026-11-22). Such a page declares
`definePageMeta({ wide: true })` and the layout swaps the cap for a **frame**: 2200px, centred, with
the page AND the rail inside it. So spare width always lands evenly on both sides; never the page
flush left with the ad flush right. Its margin grows with the screen, as on any full-width listing
(Airbnb steps 24, 40, 80): `clamp(28px, 5vw, 80px)` from the edge to the content — 28 on a phone,
the site's usual, 55 at 1100, 72 at 1440, 80 from 1600. A fixed 28 left the grid flush against both
edges of a 2048 screen. With the rail, the right side adds the page container's 16 too, so the rail
sits exactly as far from the edge as the content does on the left. Inside the frame there is one
left edge for everything. What uses the width is what the page marks `cu-listing` (the filter grid,
the results, a sticky list bar), and the mark only counts on a direct child of the page's container:
a component that renders the whole directory has several roots, or carries the mark on its own.
Every other block is reading: it stays at 1224px (the tail's inner
width) and is **left-aligned**, not centred in a wide column. A loose paragraph in it keeps the
56rem it had in the 900px column. The tail aligns left with them. A child route that is reading (a
listing's own page) sets `wide: false`, which wins over its parent's meta. Text pages never take
the flag: a guide's measure is its design, and an editorial hub with a directory embedded halfway
down stays capped. `app/tests/unit/wideDirectories.test.ts` reads the source.

**The Min-Width Zero Rule.** Any grid or flex item that can contain an image, a long thread title,
or a URL carries `min-width: 0`. Without it the item's min-content floor silently widens the whole
row past the viewport — the single most common responsive defect in this codebase.

**The Capped Minimum Rule.** The minimum of an `auto-fit`/`auto-fill` column is a floor the browser
never lowers: `minmax(330px, 1fr)` in a 360px phone, where the container leaves 304, drew every card
26px past the margin. Always write `minmax(min(100%, 330px), 1fr)`; it is identical wherever the column
fits. `tests/unit/gridMinimum.test.ts` refuses the bare one.

**The Stack Reads From The Left Rule.** Right alignment belongs to a value that shares its line
with a label, and to nothing else. The moment the second piece of a row drops below the first — a
note under a card title, a value under its label, a date under a headline — it starts where the
first piece starts. The defect is never authored: a row is written side by side
(`justify-space-between`, `ml-auto`, `text-right`) and the phone wraps it, so the alignment that
was right beside the title is wrong beneath it and no test sees the difference. Measured on
2026-11-30, the card mode of `cu-mobile-cards` printed a chip on the left and its own note on the
right inside one cell, because the cell carried `text-align: right` for the case where the value
fits. Three tools, in this order: let `space-between` (not `text-align`) put the value on the
right, so a wrapped value falls back to the start by itself; close a wrapping row with `.cu-trail`
instead of `ml-auto`, which pushes the trailing piece only while it shares the line; and where a
column really stacks at a breakpoint, use the responsive utility (`text-sm-right`), never the bare
one. `npm run audit:stacked` reads the rendered page at 390px and exits 1 on any
sub-text that sits under its title and still hugs the right edge.

**The Long Table Has Tools Rule.** A table of comparable records that runs past a screen gets a
way to find a row and to put the rows in the reader's order. On a phone each row stacks into a
card of four or five lines, so eight rows are already two screens of scrolling to find the
cheapest. `<DataTableTools>` is Vuetify's `VDataTable` with that bar on top: a search field, a
filter with counts for each text column whose few values repeat (a menu on desktop, one bottom sheet
on a phone), and sorting — a click on the header or, while the table is stacked (below 960px), the
«Ordenar» button. The page
hands it `headers` and `items` and draws each cell in the usual `#item.<key>` slot.
Searching, filtering and sorting read what a cell SAYS, not the raw datum, so a column whose text
on screen is not the bare value (a formatted price, a name built from two fields) states it with
`text`, and one whose text does not say its value («instante») gives the number with
`sortValue`. A value that is missing goes last whichever way the column is sorted: the reader
sorts to see the cheapest or the dearest first, not what is absent.

Until 2026-12-01 this was `<TableTools>`, a wrapper that read the rendered cells of a table
written by hand. All 22 tables that used it were already a `v-for` over data, which is what let
the library's own table take over: its header, its sort arrows and its stacked row are Vuetify's,
styled once in the global layer, instead of a second implementation of each. It is for records,
not for explanations: a table that walks through steps, a scale already in its order, or four rows
gains nothing from a search box and stays a `<VTable>`.

**The Table Row Is Not One Line Rule.** Vuetify's table densities are calibrated for a cell holding
one line, and every comparison surface here holds two or three: a value plus its caption. At
`comfortable` the 8px of vertical padding that separates two one-line rows has to separate two
three-line rows, and the table renders as a grey slab — the arrangements comparativa shipped that
way and read as compressed even though every individual value was right. `cu-roomy` (in
`app/assets/css/responsive-tables.css`) is the shared fix: 14px above and below each cell, a 4px lead-in
between a value and its caption, and `vertical-align: top` so rows of unequal height still start on
one baseline. Two things it deliberately does not do — flip a short caption's alignment away from
the number it belongs to (that stays inherited; `cu-cell-prose` is the opt-in for text that actually
wraps), and touch anything below 600px, where the card mode already owns the width.

**The Repeated Constant Is Not A Column Rule.** Before styling a dense table, check what actually
varies down each column. The same comparativa carried `salud $ 900` and `limpieza $ 2.100` identical
in every row and the boleto in all but one, inside the widest caption on the page: roughly half the
ink was spent restating constants, which no amount of padding fixes because the problem is the
content, not the rhythm. A value that does not change from row to row leaves the table and is stated
once beneath it. Decompression is usually a data edit before it is a CSS edit.

**The Legend Is Not A Flex Item Rule.** A rendered `<legend>` is the fieldset's legend box, so a
`display: flex` or `display: grid` fieldset never applies its `gap` to it. The label sits flush on
its own controls at 0px and the CSS looks correct while the spacing is absent. Give the legend an
explicit `margin-bottom`; never let a fieldset's `gap` be the only thing separating a label from
what it labels. The same holds for any element excluded from its parent's layout box — check the
computed gap, not the declared one.

**The Two Intervals Rule.** Anything that stacks labelled groups — a facet rail, a settings list, a
form — declares exactly two vertical intervals and keeps them at least three times apart: the tight
one inside a group, the generous one between groups. If a spacing value has to serve both roles,
the grouping is being carried by labels alone, and the reader has to do the work the layout was
supposed to.

**The Spacing Is Declared Rule** (until 2026-12-17, "The Text Block Owns Its Top Margin Rule"). The
browser's stylesheet decides no spacing here. `app/assets/css/reset.css` loads `modern-normalize`
and our own base into Vuetify's lowest layer, `vuetify-core`: every `<p>`, heading, list, quote,
`pre` and figure starts at `margin: 0`; a text block then leaves room **below** itself (1em after
text, 0.5em after a heading, so a title sits closer to what it names than to what came before;
1rem after a figure set in display type) and the last child of any box leaves nothing. Nothing
pushes from above by default. Every rule there scores zero in the lowest layer, so a Vuetify
component, an `mt-*`/`mb-*`/`ga-*` utility or a page rule always wins — the gap you write is the gap
you get.
Why it is built this way: Vuetify 4 does not reset text margins, and for months the browser's
`margin-block: 1em` produced the same defect in a new position each time — a title 16px under its
own icon (first child of a padded box), more air at a card's foot than at its head (last child), a
`<h3 class="mb-1">` whose 4px nobody saw because the next paragraph's 16 won the collapse, a chip
48px above its `<h1>`, gaps doubled inside flex and grid boxes. Each was patched by position in
`critical.css` and the next position broke. Measured on production before shipping (2026-12-17,
31 routes at 390 and 1280px): restating the browser's margins and trimming only the edges moved
one element per page; pushing headings from above moved title rows out of line with their icons;
bottom-only spacing removed 100–880px of unrequested air per page and left 66 elements touching
their neighbour, all in four patterns fixed where they live.
How to space: put the gap on the block that owns it — `mb-*` under a title, `mt-*` on a block that
opens a new group, `ga-*` in a flex or grid box. A block that needs air from something that is not
a text block above it (a card after an image, a caption under a `div`) declares it; nothing
inherits it.
One pair is covered by the base: text that follows a **framed block** (`VTable`, `DataTableTools`,
`VCard`, `VAlert`, expansion panels, a `VRow` of cards) starts 1rem below its border (owner,
2026-12-22: «debe haber espaciado siempre»). It is a sibling rule, so it does not reach text whose
own class zeroes `margin-top` (`margin: 0 0 16px`) nor a frame wrapped in a `<div>` of its own:
there, write the gap. In a flex or grid box, whose `gap` already spaces them, the text takes `mt-0`
(margins do not collapse there and the two would add up). `npm run audit:margins` still sweeps for
any element spaced by the browser and should report nothing.

**The Four-Pixel Grid Rule.** Vuetify's own spacing scale is multiples of four — `pa-1` is 4px,
`pa-2` is 8px, `ga-3` is 12px — so every gap, padding and margin we author by hand must land on that
same grid, and preferably on the named steps (4/8/16/24/40). Anything in between reads as a mistake
next to a Vuetify control that is exactly on it. The values that slip in are always the ones typed to
make one thing look right in isolation: a card body shipped `12px 14px 14px`, a chip row `gap: 6px`
with `margin: 10px 0 4px`, a toolbar `padding: 6px 0` and a count badge `margin-left: 5px`. None is
visible on its own; together they are why a dense grid looks hand-placed. The exceptions are values
that are not spacing at all — a 44px touch target, a 1px border, an optical nudge on an icon — and
those state their arithmetic in a comment instead of hiding a 13 in an `inset`.

**The Neighbour Owns The Gap Rule.** Exactly one element declares the space between two siblings,
and it is the one that is always present. A conditional element cannot own it: the filter chips
render only when a filter is set, so when they owned their top margin the results heading sat 12px
below the sticky bar with chips and flush against its border without them — and each of the three
autos pages had patched around it with a different utility class (`mt-2` on one, `mt-3` on the other
two). Give the permanent element — here the sticky toolbar — a `margin-bottom`, and everything that
can follow it inherits the same rhythm for free. Two neighbours that both declare the gap are worse
than neither: the larger silently wins and the smaller becomes a lie in the stylesheet.

**The Columns Share A First Line Rule.** In a two-column layout the reader's eye sets a horizontal
baseline from whatever ink appears first on each side, so the filter rail's first field and the
results column's first element must share a `top`. They drift apart for reasons that look unrelated
to alignment: a chip row's own `margin-top` pushed the right column 10px down while the left column
started at the container edge. Measure both columns' first child, not the grid cells — the cells
were already aligned in the case that shipped.

## Elevation & Depth

Depth is a hybrid of tonal layering and restrained Material 2 elevation. Most surfaces separate
through navy-on-midnight or white-on-paper contrast; shadows identify menus, dialogs, interactive
hover states, and transient layers rather than decorating every card. The full `.elevation-0`…`-24`
scale is restored in `legacy-vuetify.css`, so stock Vuetify components keep their MD2 shadows.

### Shadow Vocabulary

- **Quiet Lift** (`0 6px 16px rgba(0, 0, 0, 0.35)` dark / `0 6px 16px rgba(0, 0, 0, 0.15)` light):
  interactive cards and compact menus. The shadow answers the pointer; the card does not move.
- **Overlay Depth** (`0 16px 40px rgba(0, 0, 0, 0.32)`): dark menus and dialogs; light mode uses a
  softer `rgba(20, 25, 40, 0.14)`.
- **Feature Cast** (`16px 24px 48px rgba(0, 0, 0, 0.28)`): the offset cast under an authored feature
  panel that sits on a dark slab.

### Named Rules

**The Flat Until Needed Rule.** Content cards are tonal at rest. Depth arrives when a surface can be
opened, moved, selected, or hovered.

**The Still Card Rule.** Nothing moves under the pointer: a hovered card, row, chip or button never
changes position or size (owner, 2026-12-21: the jump "looks horrible"). A surface that opens
something answers with its border, tint or shadow; one that is not a link answers with nothing. A
detail inside it may move (an arrow, the zoom of a photo in its frame).
`app/tests/unit/noHoverLift.test.ts` enforces it.

**The Offset And Blur Rule.** Every shadow carries both an offset and a blur. A zero-offset colored
halo is decoration, not depth.

## Shapes

Gently curved rectangular surfaces on a five-step scale: **4px** for stock Vuetify controls, **8px**
for compact records and list rows, **12px** for cards and inner panels (the most-used radius in the
codebase), **16px** for feature surfaces, hero slabs, and dialogs. Pills (`999px`) are reserved for
chips, filters, tier badges, and status dots; circles (`50%`) for icon-only actions and dots.

The scale is now literal: on 2026-08-11 the 111 declarations that still sat on the old midpoints
were snapped to it — 10px and 14px (both card and panel surfaces) to **12px**, 18px and 20px to
**16px**. Before that sweep 14px alone accounted for 80 declarations across 49 files, which made
"legacy midpoint" a description of the documentation rather than of the code. A new radius outside
these four steps is drift; round to the nearest one instead of adding a fifth. Prose alone did not
hold it: by 2026-12-02 there were 62 off-scale declarations again (14px on 36, 10px on 14). They
were snapped a second time and `app/tests/unit/radiusScale.test.ts` now fails on a new one. A
pill is written `999px`, never half the element's height, and a radius under 4px is a mark (a bar
segment, a legend swatch), not a surface. Borders are
one-pixel, quiet, and theme-aware (`rgba(var(--v-border-color), var(--v-border-opacity))`), never a
thick colored edge.

### Named Rules

**The No Side Tab Rule.** A card, list item, or callout never carries a colored border above 1px on
one side. State goes in a labelled chip, not in a stripe.

The rule was prose only until 2026-12-01, when the stripe sat in 93 declarations across 63 files —
17 section titles shared the same blue bar, so a page that dropped it alone looked like the odd one.
They went together, and `app/tests/unit/noSideTab.test.ts` now fails on a new one in any of its
three shapes (a one-sided border of 2px or more, the same as `border-<side>-width`, or drawn as
`box-shadow: inset 3px 0 0`), and on the library's own version of it, `<VAlert border="start">`:
21 alerts carried that 8px bar and no stylesheet census could see them, because it is a prop. They
turned up when the published pages were measured after the first sweep. A tonal alert already says
what it is with its fill, its icon and its text. It does not see a bar drawn with `::before`; the one there was, on the
tool pages' headings, went the same day. What takes the stripe's place depends on what it was
saying:

- **State** (fits / doubtful / excluded, yes / no, positive / negative): the word itself, in a
  small tonal `VChip` with the semantic color. A reader who cannot tell red from green, or who
  hears the page, got nothing from the stripe.
- **A note or callout:** a full one-pixel border in the theme's border token, or nothing if the
  box already has a fill. Never a radius squared on one side to seat a stripe.
- **A quotation, a timeline spine, an indent marker:** the one-pixel hairline,
  `rgba(var(--v-border-color), var(--v-border-opacity))`. A quote is recognised by its indent and
  its line, not by the color of the line.
- **A section title:** type only. Hierarchy comes from size and weight (Headline, Title).
- **A hovered or selected row:** its tonal fill, which was already there under the stripe.

## Engravings

The site's one illustrative register: fine-line intaglio drawings of Montevideo and of the trade
itself, in the manner of the vignette on a banknote. They replace the aurora glows, glass panels and
icon tiles the home had accumulated, all of which this document already banned.

- **The set** (`app/public/img/grabados/`): `rambla.webp` (the Rambla with the Palacio Salvo, 1534 × 400) and `rambla-800.webp` for phones; four step vignettes `paso-monedas`, `paso-monto`,
  `paso-pizarra`, `paso-casa`; `plano-ciudad-vieja.webp` (the peninsula's grid with a compass rose);
  `farol.webp` (a lamp of the Ciudad Vieja and a lost coin, on the error page); `balanza.webp` (a
  balance scale on an exchange counter, coins in both pans, beside the home's "¿Cuánto ahorrás
  comparando?" card, as a mask at 0.7); `archivo.webp` (a
  library card-catalogue with one drawer of blank cards open and an hourglass on top, beside the
  heading of `/acerca#trayectoria`); and the round trip of `/conviene-pasar-dolares-a-pesos-uruguay`,
  one per station: `ida-vender.webp` (folded notes and a bell on an exchange counter),
  `ida-rinde.webp` (a sapling growing from coins beside an hourglass) and `ida-volver.webp` (a
  wallet with the notes tucked back in), printed as masks at 0.8 light / 0.55 dark like the home's
  step vignettes, because they stand alone above their labels rather than behind text.
- **`/mcp-ine-uruguay`** adds `ine-tabuladora.webp` (a nineteenth-century census tabulating
  machine, the hero, a mask at 0.85 light / 0.7 dark beside the title), five step vignettes
  `ine-paso-1`…`ine-paso-5` (catalogue tray and magnifier, open ledger, card drawer, balance scale,
  quill drawing a curve; lazy `<img>` above their labels) and `guilloche.webp`, a banknote guilloche
  rosette used only as a watermark: behind a drawing or cut by a panel's corner, never behind a
  line of text, at 0.1–0.14 opacity.
- **Empty results** (2026-12-03): five vignettes, one per kind of listing, printed by
  `app/components/EmptyResults.vue` (the site's one "nothing matched" state) as a mask at 0.8 light /
  0.55 dark: `vacio-autos.webp` (an empty parking space on a Ciudad Vieja street, a plane tree and a
  lamp), `vacio-motos.webp` (a helmet alone on the Rambla's wall), `vacio-computadoras.webp` (a bare
  desk under a lit lamp), `vacio-casa.webp` (an unfurnished room with light across the floor) and
  `vacio-busqueda.webp` (a spyglass on a sill looking at an empty river horizon), the default.
  The drawing says "nothing here"; the component's buttons say what to do about it: one per
  filter in place, with how many results come back without it (`useRelaxCounts`).
- **The car sheet** (`/autos-usados-uruguay/<key>`, 2026-12-22): four vignettes at the right of a
  section's title, printed by `<EngravedHead>` as a lazy `<img>` (96 × 64 on phones, 144 × 96 from
  600 px): `ficha-precio.webp` (a key with a blank price tag beside a compact car),
  `ficha-senar.webp` (a magnifying glass over the logbook), `ficha-costos.webp` (jerrycan, spanner,
  spark plug and coins; also in the cost breakdown of the appraisers) and `ficha-valor.webp` (an
  hourglass beside the car). They mark the sections a reader jumps to; the data under them is drawn
  with `RangeScale`, `OfTen`, `LevelMeter` and `cars/ValueColumns`, never with an illustration.
- **The one engraving that moves** (`app/public/videos/grabado-casas-de-cambio.mp4`, 6.25 s, no
  audio, with its first frame as a lazy `.webp` poster): a street of the Ciudad Vieja with five
  exchange houses, animated from a still made the same way. It is not ink-only, it keeps its paper
  (`#f9ebdd`), so it is framed as a printed plate (a double Map Ink hairline at 4px radius) and, in
  dark, printed in negative (`invert(1) hue-rotate(180deg)`). It plays once when it scrolls into
  view and rests on its last frame, three people each at a different house; never a loop. A clip
  only ships if no figure merges, appears or vanishes and no detail dissolves: the camera is locked
  off because a moving one made the model invent what it uncovered
  (`docs/superpowers/specs/2026-11-29-home-video-grabado-design.md`).
- **Evidence is never drawn.** Where a page proves something with an image — the captures of the
  site's archived copies in `/acerca#trayectoria` (`public/img/trayectoria/`) — the image is a
  capture and only a capture, framed by a hairline. The engraving next to it is the ornament; no
  generated or retouched picture stands in for the evidence.
- **Ink only.** Every file is navy line work on full transparency (alpha = how dark the line is),
  produced from a generated drawing by stripping its paper. They carry no text, digits, currency
  signs, flags, portraits or denominations: an engraving that looks like a real banknote is a
  liability, one that looks like the city is not.
- **Two ways to print one.** Above the fold, as a CSS `mask-image` over `--engraving-ink` (Ink Blue
  in light, Link Sky in dark) so one file serves both themes and nothing competes for the LCP; below
  the fold, as a lazy `<img>`, navy on paper in light and `filter: brightness(0) invert(1)` at about
  half opacity in dark.
- **Never behind a line of text.** The hero's Rambla is cleared in the middle by a second, radial
  mask; the plan in the nearby-finder card fades out toward the copy. Opacity stays between 0.14
  and 0.3: the drawing is felt before it is looked at.
- **Box in px.** An engraving is its own element whose top and height are pixels, never a share of
  a section whose height depends on content (`app/tests/unit/homeHeroStability.test.ts`).

**The Engraving Is The Ornament Rule.** A surface that wants character gets an engraving from this
set, or a new one made the same way (same style sentence, ink extracted, under 100 KB). It does not
get a gradient, a glow, a blurred panel, or an icon blown up to 48px.

## Motion

Motion runs on Motion (motion.dev): `animate` from `motion/mini`, which drives the browser's Web
Animations API (compositor-run, interruptible, released when it ends). It is never in the entry
chunk: the scroll triggers are the browser's own `IntersectionObserver`, and `motion/mini` is
imported on demand (when something is primed, or once the app is idle for the page arrival). The vocabulary lives in `app/utils/motionPresets.ts`: two curves (`EASE_ARRIVE`
`cubic-bezier(0.16, 1, 0.3, 1)` for arrivals, `EASE_FEEDBACK` `cubic-bezier(0.2, 0, 0, 1)` for
feedback) and four durations (0.14 s feedback, 0.24 s state, 0.56 s arrival, 0.9 s the board).

- **The focal moment, "la pizarra".** When today's dollar lands in the home's hero, its digits roll
  into place right to left like the board of an exchange house (`app/utils/pizarraRoll.ts`). It runs
  once, over the real text (painted transparent for under a second, never replaced), so what is
  read, copied and announced is always the figure itself.
- **Arrivals (`v-reveal`).** A block the reader scrolls down to settles 14px and fades in;
  `v-reveal.children` does the same to a list, one item after another, the whole stagger capped at
  0.4s. Nothing is hidden by CSS: an element on screen at mount, the server HTML, a failed script
  and reduced motion all render as written (`app/plugins/reveal.ts`).
- **Page arrival.** After a client-side navigation the page column goes from 35% to full opacity in
  0.24s (`app/plugins/page-arrive.client.ts`). Opacity only: a transform would re-parent every
  `position: fixed` child, and a leave animation or a View Transition would hold the old page while
  slow directories resolve.
- **Feedback.** A pressed button gives to `scale: 0.97` (its own property, so it composes with any
  transform a page animates); interactive cards use Quiet Lift; a link's line is inked in
  (Components → Links). All three live in `critical.css`.
- **Reduced motion** skips every scripted movement and flattens CSS durations; the press feedback
  is removed too. Nothing on the site needs to move to be understood.

- **The 404** (`app/components/NotFoundView.vue`) spends its one board on the code itself: the 404 rolls
  into place, and when the page is drawn on the client the street lamp's plate prints in from the
  bottom (`clip-path`, 0.9 s, `EASE_ARRIVE`). Server-rendered, the plate is simply there.

**The One Board Rule.** The rolling digits are the site's signature and appear once per page, on
the figure the page exists to answer. A second board on the same screen turns a signature into a
slot machine.

## Writing Styles

How this system is written down in code lives in `docs/app/ESTILOS.md`: values are tokens in
`app/assets/css/tokens.css` (`--cu-radius-*`, `--cu-space-*`, `--cu-font-*`, and the theme-aware
`--cu-ink-soft`, `--cu-panel-fill`, `--cu-panel-stroke`), and every piece the pages used to copy is one
class in `app/assets/css/primitives.css` (`cu-panel`, `cu-lead`, `cu-callout`, `cu-eyebrow`…).

### Named Rules

**The Token Changes With The Theme Rule.** A colour that has a token is written once; a page never
adds a `.v-theme--light X` mirror for it. The mirrors were where the two themes drifted apart: a light
mirror with more specificity than the page's own accent rule hid the warning and highlight borders of
a dozen guides in the light theme, and panels with no mirror at all drew white on white.

## Components

### Find it before you write it

**The Find It First Rule.** A recurring element is built once. Before writing CSS for a piece of a
page, look it up in this index; if it is there, use it and add only the difference, under the page's
own class, in its scoped style (one (0,2,0) rule beats the shared (0,1,0) one). If it is not there,
follow the order in `docs/app/ESTILOS.md`: a Vuetify prop, a Vuetify utility, a `cu-*` primitive, a
component, and only then scoped CSS. The same piece in a third file becomes shared in the same
commit (a primitive in `app/assets/css/primitives.css` or a component), its copies migrate with it,
and it gets a line here. Copies drift: on 2026-12-05 four directories carried the same listing card
and one had already lost the rule that kept its source line at the foot.

| The page needs                                                          | Use                                                                                                                                                                                                  | Kept by                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| A whole editorial page (frame, SEO, FAQ, sources)                       | `<ContentPage :page>`; recipe and its slots for your own components: `docs/app/PAGINAS_DE_CONTENIDO.md`                                                                                              | `contentPages.test.ts`                  |
| The SEO of a page with its own layout                                   | `usePageSeo()` (meta, canonical, card, JSON-LD)                                                                                                                                                      | `pageSeo.test.ts`                       |
| A titled section of a page                                              | `<PageSection>` (title, intro, `#note`; it owns the space between blocks; `free` for a component with its own layout)                                                                                | `contentPages.test.ts`                  |
| The gap between two sections of a page                                  | `.cu-gap-below` or `.cu-gap-above`; the token `--cu-section-gap` in CSS                                                                                                                              | `verticalRhythm.test.ts`                |
| What the reader must not miss                                           | `<KeyNote>` (`label` or `title`; `tone`)                                                                                                                                                             | `pageKit.test.ts`                       |
| Options to pick from, each with its photo                               | `<PhotoTiles>`: two per row on a phone, four from 600 px; the table after                                                                                                                            | `contentPages.test.ts`                  |
| Two to four figures in a row                                            | `<StatRow>` of `<StatTile>`                                                                                                                                                                          | —                                       |
| What a norm says, quoted                                                | `<NormCard>`                                                                                                                                                                                         | —                                       |
| A short table of facts                                                  | `<FactTable>` (same `headers` / `items` as `DataTableTools`)                                                                                                                                         | `tablesMobileContract.test.ts`          |
| The head that opens a page (chip, H1, lead)                             | `<PageHead>` (`align="start"` for tools and results)                                                                                                                                                 | `seoContract.test.ts`                   |
| An editorial H1 / H2                                                    | `.cu-page-title` / `.cu-section-title`                                                                                                                                                               | `stylePrimitives.test.ts`               |
| A title that is content (a product, a business)                         | `.cu-content-title`                                                                                                                                                                                  | `stylePrimitives.test.ts`               |
| The title + subtitle that open a home section                           | `<HomeSectionHeading>` (left edge, one size; no `centered`)                                                                                                                                          | `homeSections.test.ts`                  |
| A block's H2 in a listing sheet or a tool                               | `.cu-block-title`                                                                                                                                                                                    | `stylePrimitives.test.ts`               |
| A listing sheet's top row: crumbs, share at the right                   | `listing/Topbar` with `<ShareButtons compact variant="tonal" color="link">`; under it, the H1 with `.cu-listing-title`                                                                               | `carEconomyUnitSwitch.test.ts`          |
| What a listing asks, the sheet's one big figure                         | `.cu-listing-price`                                                                                                                                                                                  | `carEconomyUnitSwitch.test.ts`          |
| A kicker over a title                                                   | `.cu-eyebrow`                                                                                                                                                                                        | `stylePrimitives.test.ts`               |
| An opening paragraph                                                    | `.cu-lead` (with `.cu-ink-soft` in guides)                                                                                                                                                           | `stylePrimitives.test.ts`               |
| A quiet bordered box                                                    | `.cu-panel`; on a card, `variant="flat"`, never `tonal` without a colour                                                                                                                             | `noGreySlab.test.ts`                    |
| A tonal authored card                                                   | `<SurfaceCard>`; a plain card on the surface, `.cu-surface`                                                                                                                                          | `styleDebt.test.ts`                     |
| A pointer to a related tool or page                                     | `.cu-callout`                                                                                                                                                                                        | `stylePrimitives.test.ts`               |
| A way into a lead desk (live counts, filtered)                          | `<LeadsCta>`; a plain link to a desk, `leadDeskLink()`                                                                                                                                               | `leadExport.test.ts`                    |
| A listing's phone, revealed with one click                              | `<ContactReveal>` (wrappers `cars/SellerPhone`, `property/PhoneReveal`, `directory/AdvertPhone`)                                                                                                     | `rowLists.test.ts`                      |
| The phone of a business with a Google Maps page                         | `directory/GooglePhone` (asked live to Google on tap, never stored)                                                                                                                                  | —                                       |
| A large figure with its label and note                                  | `<StatTile>`                                                                                                                                                                                         | —                                       |
| Where one amount falls in a range (price, offer)                        | `<RangeScale>` (band, median, one mark per known price)                                                                                                                                              | `carSheetPieces.test.ts`                |
| «7 de cada 10»                                                          | `<OfTen>`: ten marks, the sentence beside it                                                                                                                                                         | `carSheetPieces.test.ts`                |
| A level in three steps (slow / normal / fast)                           | `<LevelMeter>` beside its word, 1 is the worst for the reader                                                                                                                                        | `carSheetPieces.test.ts`                |
| A block's head with an engraving                                        | `<EngravedHead art>` (below the fold; the file in `public/img/grabados/`)                                                                                                                            | `carSheetPieces.test.ts`                |
| Numbers in a table or breakdown                                         | `.cu-num`                                                                                                                                                                                            | `styleDebt.test.ts`                     |
| Sources at the foot                                                     | `<PageSources>`; chips that name the origin inside a block, `<SourceChips>`                                                                                                                          | `pageKit.test.ts`                       |
| The questions of a page                                                 | `Faq/FaqSection`; under a heading of its own, `Faq/FaqPanels`                                                                                                                                        | `faqPanels.test.ts`                     |
| The pages to read next, chosen by hand                                  | `<PageNextSteps>`                                                                                                                                                                                    | `contentPages.test.ts`                  |
| Steps the reader follows                                                | `<StepList>` / `<StepListItem>`                                                                                                                                                                      | `stepListVuetify.test.ts`               |
| A bulleted list of text                                                 | `<BulletList>` (`:items` with **bold** and links, or its `<li>`)                                                                                                                                     | `bulletList.test.ts`                    |
| A long text stored as data (FAQ answer, note)                           | `<ProseText :text>`: a line is a paragraph, `- ` lines are a list                                                                                                                                    | `prose.test.ts`, `proseDensity.test.ts` |
| Something that folds (method notes, detail)                             | `<CollapsibleSection>` / one `VExpansionPanels`                                                                                                                                                      | `collapsiblesVuetify.test.ts`           |
| A table of records                                                      | `<DataTableTools>`; a short one, `<FactTable>`                                                                                                                                                       | `nativeControls.test.ts`                |
| Two to four things side by side                                         | `<CompareTable>`                                                                                                                                                                                     | —                                       |
| Three or more links in a row                                            | `<RowList>` + `<RowItem>`                                                                                                                                                                            | `rowLists.test.ts`                      |
| Links the layout draws under every page                                 | `<LinkRows>` in a `.cu-tail-block` (plain anchors, the rest folds inside)                                                                                                                            | `rowLists.test.ts`                      |
| A record the reader owns; an on/off state                               | `<RecordCard>`; `<StateSwitch>`                                                                                                                                                                      | `rowLists.test.ts`                      |
| Something done before, to go back to (search, chat)                     | `<HistoryRow>`: the text opens it, its own controls close the line                                                                                                                                   | —                                       |
| Removing something                                                      | `<RemoveBtn>`, `useUndo()` + `<UndoSnackbar>`, `<ConfirmRemoveDialog>`                                                                                                                               | `rowLists.test.ts`                      |
| A call to action whose label may wrap                                   | `.cu-cta-btn`                                                                                                                                                                                        | —                                       |
| Several buttons together; a choice of options                           | `cu-actions`; `VBtnToggle` + `cu-btn-grid`                                                                                                                                                           | —                                       |
| Views of one thing (tabs)                                               | `VTabs`; on a phone it wraps by itself, `.cu-tabs-scroll` keeps one line                                                                                                                             | `tabsMobile.test.ts`                    |
| A popup, drawer or sheet                                                | `<DialogHeader>`, `useOverlayHistory(open)` when modal, `useReturnFocus(open)`                                                                                                                       | `dialogHeader.test.ts`                  |
| A directory's filters                                                   | `directory/FilterPanel` on `useFilterDrawer`; desktop applies with `useLiveFilters`                                                                                                                  | `filterDrawer.test.ts`                  |
| A range in a filter (year, price, cc)                                   | `directory/RangeFields` (one title, «Desde» / «Hasta»)                                                                                                                                               | `filterColumnUx.test.ts`                |
| A filter that takes several values                                      | `directory/ManySelect` with `app/utils/multiFilter.ts` (one comma-joined URL value)                                                                                                                  | `multiFilter.test.ts`                   |
| What a filter means                                                     | `directory/FieldHelp` in the field's `#append-inner`, never a fixed hint                                                                                                                             | `filterColumnUx.test.ts`                |
| A box that scrolls on its own (a filter column)                         | `.cu-scroll-stable` (the scrollbar never narrows its fields)                                                                                                                                         | `stableMenusAndPanels.test.ts`          |
| A number field with decimals (US$, %, rate, kg)                         | `<DecimalField>` (`thousands` on amounts: «1.000» is a thousand), never `type="number" step="any"`                                                                                                   | `decimalInput.test.ts`                  |
| A listing in a directory (autos, PCs, products)                         | `.cu-listing-card`, with `--product` for products (The Listing Card)                                                                                                                                 | `listingCards.test.ts`                  |
| A property listing                                                      | `property/Card` (The Property Card)                                                                                                                                                                  | —                                       |
| One listing over its list                                               | `directory/QuickView`                                                                                                                                                                                | —                                       |
| A listing's photos (thumbnails, full screen)                            | `directory/Gallery` (`framed` on a page); zoom: `directory/PhotoViewer`                                                                                                                              | `polishTargets.test.ts`                 |
| The list of a directory with photo cards                                | `.cu-listing-grid` (210 px; `--homes` 280, `--rows` 520)                                                                                                                                             | `listingCards.test.ts`                  |
| The image of a listing card                                             | `directory/CardImage` (`whole`, `eager`) inside `directory/CardPhoto`                                                                                                                                | `listingCards.test.ts`                  |
| Telling compared models apart (up to three)                             | `.cu-compare-keys` on the page root (`--cmp-a/b/c`)                                                                                                                                                  | `stylePrimitives.test.ts`               |
| A row that scrolls sideways                                             | `.cu-edge-fade` + `useScrollEdges(track)` (arrows only when it overflows)                                                                                                                            | `stylePrimitives.test.ts`               |
| A card link that opens the Quick View                                   | `directory/QuickLink` (title); `directory/CardPhoto` (photo)                                                                                                                                         | `directoryCardPhoto.test.ts`            |
| Changing a fuel figure between km/L and L/100 km                        | `cars/EconomyUnitSwitch` beside the figure; text through `formatEconomy()`                                                                                                                           | `carConsumption.test.ts`                |
| Label / value facts in two columns, one box                             | `<FactsGrid>` (the Quick View facts; the WhatsApp popup of the lead desks)                                                                                                                           | —                                       |
| A listing sheet's key facts under its title                             | `listing/KeyFacts` (icon + word, wraps)                                                                                                                                                              | `carDetailHead.test.ts`                 |
| «On this page» index that sticks under the bar                          | `listing/SectionNav` + `listingSections()` (row on desktop, bar + sheet on phones; items carry an answer). For a sheet of 7+ phone screens and 5+ sections; not for one long list, nor a short sheet | `sectionNavPages.test.ts`               |
| Landing on an anchor under the fixed bars                               | Nothing per page: `--cu-anchor-offset` in `tokens.css` (136 px when the index is there); a jump from code, `holdScrollAt()`; a page opened on `#ancla` with late blocks, `holdLandingAt()`           | `anchorOffset.test.ts`                  |
| An anchor to a FAQ block                                                | `<FaqSection heading-id="…">` (the section itself starts with an ad)                                                                                                                                 | `sectionNavPages.test.ts`               |
| Previous / next result from a listing sheet                             | `listing/SequenceNav` + `useListingNeighbors` (`bar` top, `cards` at end)                                                                                                                            | `listingSequence.test.ts`               |
| A listing sheet's price + action bar on a phone                         | `listing/MobileBar` (below 960 px; leaves its own spacer)                                                                                                                                            | `fixedBarsBelowDrawer.test.ts`          |
| A car's alternatives (same model, same money)                           | `cars/InsightPicks` (sheet: «Alternativas»; tasador: under its verdict)                                                                                                                              | —                                       |
| Same model and year, cheaper or with fewer km                           | `cars/Rivals` with `app/utils/carRivals.ts` (and the button to all of them)                                                                                                                          | `carRivals.test.ts`                     |
| A saved listing no longer for sale                                      | `directory/FacebookStateChip`; the notice, `directory/UnavailableNotice`                                                                                                                             | `facebookAvailability.test.ts`          |
| Following one advert until it sells                                     | `directory/WatchSaleButton` (opens the alert dialog; kind `listing-watch`)                                                                                                                           | `watchSaleButton.test.ts`               |
| Where a directory’s listings come from                                  | `directory/CoverageLink` + `directory/CoverageDialog` (popup, never a jump)                                                                                                                          | `coveragePopup.test.ts`                 |
| The bar of a full-screen map                                            | `directory/MapBar` (filters, count, chips, way to the list)                                                                                                                                          | `rentalsMap.test.ts`                    |
| The filters applied to a list, with their crosses                       | `directory/FilterChips` (one line of text on a phone; a tap opens the chips)                                                                                                                         | `rentals.spec.ts` (e2e)                 |
| «Ask the AI» on a directory                                             | `<AssistantCta>` in the list; `assistant` in the phone bar (`Toolbar`)                                                                                                                               | `assistantPrompt.test.ts`               |
| A block inside a list of adverts                                        | `.cu-feed-aside`, with `.cu-feed-lead` on the first card                                                                                                                                             | `assistantPrompt.test.ts`               |
| A directory’s lead and its links                                        | `directory/Lead` (two lines and «Leer más» on a phone)                                                                                                                                               | —                                       |
| The panel of a map’s selected point                                     | `map/DetailPanel` (side panel; a sheet on a phone; or docked)                                                                                                                                        | —                                       |
| How a full-screen map is controlled                                     | `map/ControlsLegend` (gestures at the bottom; the «tap to place» prompt)                                                                                                                             | `mapControlsLegend.test.ts`             |
| A menu of the site (topics, key pages)                                  | `<NavMoreMenu>` / `<MobileNavList>` over `app/utils/sectionPicks.ts`                                                                                                                                 | `sectionPicks.test.ts`                  |
| A short note where a list would be                                      | `.cu-note`                                                                                                                                                                                           | `stylePrimitives.test.ts`               |
| A formula line (terms and operators)                                    | `.cu-formula` + `.cu-term` (`.cu-term-law`, `.cu-term-result`)                                                                                                                                       | `stylePrimitives.test.ts`               |
| Price bands by variant (new / used)                                     | `equipar/VariantBands`                                                                                                                                                                               | —                                       |
| A price-catalog page (header, sections, guide)                          | `app/components/equipar/catalogPage.css` + `app/components/movilidad/hubPage.css`, as scoped src                                                                                                     | `catalogPageShell.test.ts`              |
| No results; still loading; the load failed                              | `<EmptyResults>`; `<LoadingState>`; `<LoadError @retry>`                                                                                                                                             | —                                       |
| A directory's results while a search loads                              | `directory/ResultsLoading`; first load, `directory/ListingSkeleton`                                                                                                                                  | `resultsLoading.test.ts`                |
| A list that goes back to its first result when it is filtered or sorted | `useInfiniteFeed` does it; a list without the feed calls `useScrollToResults`                                                                                                                        | `useScrollToResults.test.ts`            |
| A calculator or tool page                                               | `<ToolShell>`                                                                                                                                                                                        | —                                       |
| The share button of a page's head                                       | `<ShareButtons corner>`, or the `share` slot of the head component                                                                                                                                   | `shareCorner.test.ts`                   |
| The site's own short video of a page (the hook)                         | `<OwnVideoHook>` + its row in `app/utils/ownVideos.ts`                                                                                                                                               | `ownVideos.test.ts`                     |
| The same video on a tool or search page                                 | `<OwnVideoLink>` (a link and a popup; the card would push the tool down)                                                                                                                             | `ownVideos.test.ts`                     |
| A quiet link with an icon that opens a popup                            | `<PopupLink>`                                                                                                                                                                                        | —                                       |
| A link with no line; a link that covers its card                        | `.cu-link` / `.cu-links`; `.cu-stretched-link`                                                                                                                                                       | `stylePrimitives.test.ts`               |
| A control that stands alone (24 px floor)                               | `.cu-target`                                                                                                                                                                                         | `stylePrimitives.test.ts`               |
| A coloured band with light text (a tool head)                           | `--cu-band-fill`                                                                                                                                                                                     | —                                       |
| Small coloured text                                                     | `--cu-primary-ink`, `--cu-warning-ink`, `--cu-secondary-ink`, `--cu-info-ink`, `--cu-success-ink`, `--cu-error-ink`                                                                                  | `primaryInkToken.test.ts`               |
| A price that has not moved in days                                      | `<StaleRateChip>` in a row, `<StaleRateNotice>` on a casa page                                                                                                                                       | `staleRateNotice.test.ts`               |
| Two official sources that disagree on a fact                            | `<SourceDiscrepancyAlert>` + a `SourceDiscrepancy` beside the data                                                                                                                                   | `sourceDiscrepancy.test.ts`             |
| A chart the reader zooms or picks points on                             | `useChartZoom`; clicks snap with `nearestMarkedIndex`                                                                                                                                                | `chartMoveMarkers.test.ts`              |
| A guided tour over a tool's controls                                    | `useGuidedTour().startTour(trigger, steps)` (driver.js on the first tap)                                                                                                                             | —                                       |

Paths: components under `app/components/`, primitives in `app/assets/css/primitives.css`, tokens in
`app/assets/css/tokens.css`, tests under `app/tests/unit/`.

### Buttons

- **Letter size of the phone:** An in-app browser (X, Instagram, Facebook) applies the phone's letter
  size to the glyphs and not to boxes in `em`. Look at a header or a button row at 130% too: phone
  view in Chrome plus `html { text-size-adjust: 130% }`. An icon keeps Vuetify's flex box, which
  centres what spills (`tests/unit/iconBox.test.ts`).
- **Shape:** Compact Vuetify controls (4px radius) with at least a 40px visual height.
- **Primary:** Action Blue, white text, a clear verb, uppercase (`.v-btn` casing is restored) at
  weight 600.
- **Hover / Focus:** 150–200ms tonal response; `:focus-visible` always shows the 2px Action
  Blue outline with a 2px offset from `critical.css`.
- **Ghost:** Transparent, using the theme's accessible link blue.
- **Padding:** a button keeps Vuetify's own inline padding for its size (8/12/16/20/24px). The
  hover and focus box is the button's border box, so `px-0` or `padding-inline: 0` leaves the
  label — and a prepend icon, which sits in a negative margin — on the edge, and the control reads
  as cut off. A label that has to align with the paragraph above it uses `cu-btn-flush`
  (`legacy-vuetify.css`): the padding stays and a negative start margin moves the box.
  `tests/unit/btnPadding.test.ts` fails on a text button with less than 8px (labels centred in equal
  columns are listed there, with the reason); `app/scripts/btn-overflow-audit.mjs` measures it on a
  live page as `FLUSH`.
- **Box:** aligning the label is half of it; the box has to be right too, and a text button only shows
  it when touched. A button that opens or closes something is a box of the column: full width, always
  visible (`--cu-panel-fill`, `--cu-panel-stroke`), the arrow at the end, so the tap changes neither
  its width nor its place, whatever it says inside (`directory/FilterChips`). `cu-btn-flush` is for a
  lone short label. Between framed blocks, an action is framed too («Avisarme si se vende»). On a
  touch screen the hover box is off (`legacy-vuetify.css`): it stayed painted after the tap. Checked by
  `tests/unit/controlBox.test.ts` and, on the page, `expectSteadyToggle`
  (`tests/e2e/support/controlBox.ts`): neighbours and before/after the tap, never the label alone.
- **Disabled:** a filled button that is off is neutral (12% ink fill, 60% ink label), never a pale
  Action Blue. One that is loading keeps its colour. Defined once in `legacy-vuetify.css`.
- **Options (segmented control):** `<VBtnToggle color="primary" class="cu-btn-grid">`: one 1px frame at
  8px radius, equal cells divided by a hairline, 44px tall, sentence case, the chosen one filled
  (22% Action Blue) with link ink darkened to 4.5:1. It takes as many rows as it needs. A compact strip in a toolbar stays
  a plain `VBtnToggle`, which wraps on its own; never add `flex-wrap` or a height to one by hand.

- **A few actions together** (`cu-actions`, `app/assets/css/records.css`): on a phone every line of buttons
  fills the width, so two stacked actions are the same size; wider, a plain wrapping row.

### Deleting

Red means losing something and nothing else: delete, revoke, unlink, empty. Closing a popup and
taking off a filter stay neutral, so the red still warns. Owner's approval of the comp: 2026-12-03.

- **The pair:** `danger` (`#d32f2f`, white text 4.98:1) fills; `danger-ink` (`#c62828` light, `#ef8a8a`
  dark) is the word and the trash can. The orange `error` is for errors, never for a delete button.
- **In a card:** the last cell of the foot, icon and word, `color="danger-ink"` (`RecordCard`).
- **In a row or a card's corner:** `<RemoveBtn :label>`, the 44px trash can alone.
- **What can come back is not asked about:** `useUndo()` + `<UndoSnackbar>`: it leaves the screen at
  once, «Deshacer» for six seconds, and the server deletes when the notice closes. If it fails, the
  item returns and says so.
- **What cannot come back is:** `<ConfirmRemoveDialog>`, the only solid red. Never `window.confirm`.
- `app/tests/unit/rowLists.test.ts` holds all of it.

### Rows and record cards

- **Three or more links in a row are a `<RowList>` of `<RowItem>`**, not stacked buttons of different
  widths: one 1px frame at 12px, 48px rows, semibold ink and a chevron; in columns on a wide screen
  with the last line always full (four go two and two). Never inside a card: two frames. Categories
  and filters stay buttons: they are chosen, not read.
- **The foot of every page is the same rows** (`<LinkRows>`, since 2026-12-21): where the data comes
  from, the topic, what to read next. One look for all of them: a `cu-block-title`, one frame, ink
  labels, and past the sixth link a last row that opens the rest inside the frame. Two topics sit side
  by side from 960px. Blue is left for the glossary terms and the way to the whole topic.
- **Rows with their own controls** (a switch, a trash can) take `stack`: one per line at any width.
- **`<RecordCard>`** is one record the reader owns: icon, name, status line, a switch at the end, the
  facts, and a foot of equal 48px cells. Pausing is the switch, never a button. Two per line when they
  fit (`record-grid`).

### Chips

- **Style:** Pill-shaped, concise, and semantic; filled for selected states, quiet tonal treatments
  for metadata. Weight 600.
- **State:** Never use hue alone — retain text, icon, or tier letter.
- **Never clipped:** a chip keeps its width in a flex row and the text beside it wraps instead,
  and a chip wider than its whole row wraps onto a second line (`legacy-vuetify.css`).
  `npm run audit:chips` sweeps every template for a cut-off label.
- **A wrapped chip still has room:** `padding-block: 0.25em` (inside every size's own height, so a
  one-line chip is unchanged), corners at half the chip's own height (a pill on one line, a rounded
  rectangle on two, never an oval) and a balanced split. Inside `text-no-wrap` it does not wrap.

### Tabs

A few views of one thing are a `VTabs` bar (`app/assets/css/tabs.css`). Owner, 2026-12-06: on a phone
the scrolling bar was «sumamente incómodo» (five stages of /alquilar-en-uruguay, one visible between
two arrows).

- **Below 600px nothing is hidden:** a horizontal bar, and a `VChipGroup` without `column`, wraps
  into rows instead of scrolling, and Vuetify's arrows never show. The tabs share each row; each one
  carries a hairline so a bar of two or more rows still reads as one set, and the selected tab keeps
  the slider. A bar that fits one line only gains the shared width.
- **A bar that must stay on one line** on a phone (a long list nobody reads whole) takes
  `cu-tabs-scroll`, and then needs `show-arrows` or another way to show there is more.
- **Never a custom tab look per page:** the rules are `:where()`, so a page can adjust spacing, but
  the wrap is the site's.

### Tables

One skin and one geometry for every table (`app/assets/css/responsive-tables.css`); every distance is a
`--cu-table-*` token on the 4px grid. Owner's approval of the comp: 2026-12-03.

- **One frame, drawn once:** 1px hairline, 12px radius, 16px gutter. `DataTableTools` and a standalone
  `VTable` bring their own; a table edge to edge in an unpadded card uses the card's. A page never
  adds a second border: two frames 0 to 4px apart read as a double line.
- **The record table is `<DataTableTools>`** (`:tools="false"` when it is short): toolbar, rows and foot
  share the gutter. A bare `VDataTable` is for a page with its own pagination or controls.
- **The stacked record:** the name is the heading, the key figure sits beside it, short facts go two
  by two with the label above, a sentence takes the whole width. Roles come from `stackRoles`; a
  column overrules them with `stack`.
- **A value is 24px, whatever it holds:** text is a 20px line with 2px above and below, a chip is
  24px. Both start 4px under their label, so a chip never makes its row taller nor hangs lower than
  the text beside it.
- **Phones open with 10 rows** when there are more than 12; the rest is in the HTML and «Ver las N»
  in the foot shows it. The foot has the count and a real button.
- **Every cell has air above and below:** 12 / 12 / 8px by density with the 20px line, so one-line
  rows are 44 / 44 / 36px and a cell that wraps never touches the dividers. `cu-roomy` adds the
  generous rhythm for comparison tables.
- **A figure nobody published is muted, not bold:** «No la publica» is not a rate.
- **A column of sentences is not a table:** when most cells of a row are prose, each row is a
  record card (name, then a label/value list) instead — /tarjetas-sin-recibo-de-sueldo-uruguay.

### Ratings

- **Stars are a figure, not a control:** a read-only rating is `<StarGlyphs>` inside a
  `role="img"` wrapper whose `aria-label` says the number. `<VRating readonly>` renders a focusable
  button per star inside that image (axe `nested-interactive`).

### Links

- **No underline, anywhere** (since 2026-12-07). A link is the theme's link ink (The Link Token
  Rule) and nothing else: no line at rest, none under the pointer. `critical.css` drops the
  browser's own underline in the lowest cascade layer, so an anchor no rule dressed (a card title,
  a source in a cell, a link in injected HTML) is clean too.
- **Inside a sentence:** colour alone does not set a link apart from body text (1.7:1 in dark,
  2.7:1 in light; WCAG 1.4.1 wants 3:1 or a second cue). The second cue is weight, never a line: a
  link that is a direct child of running text (`p`, `dd`, `blockquote`, `figcaption`) is semibold,
  from one zero-specificity rule. A link inside a sentence that keeps the text's own colour
  (`color: inherit`) declares `font-weight: 600` itself, or it is not a link to the eye.
- **Standing on its own** (a card title, a source, a "see all", a whole row of "Seguí leyendo"):
  its position says "link". A row tints and its arrow steps forward.
- **Touch:** the press answers with the browser's tap highlight, tinted Action Blue.
- **Keyboard:** the global 2px focus ring.

**The Ink Line Rule.** No link draws a line (the owner called it horrible three times: sliding in
on hover until 2026-11-30, still on hover until 2026-12-01, and at rest on the card titles of
`/directorios-uruguay` until 2026-12-07). Pages still write the two tokens,
`text-decoration: var(--cu-link-hover, underline)` on hover and `text-decoration: var(--cu-link-line)`
at rest, and both are `none`, so the decision lives once in `critical.css`.
`app/tests/unit/linkHoverToken.test.ts` and `app/tests/unit/linkRestToken.test.ts` fail on a bare
`underline` in any page rule, on a token that draws a line again, and on an animated link line.

### Cards / Containers

- **Corner Style:** 16px for feature surfaces, 12px for cards and inner panels, 8px for compact
  records. A `VCard` is 12px without writing it (16px inside a dialog): the radius lives in
  `@layer vuetify-overrides.cu-cards` in `critical.css` since 2026-12-03, because Vuetify's own
  scale has no 12px step and a card that forgot to declare one kept the factory 4px (536 of
  2,184 cards measured). A page writes a radius only when its card is NOT 12px.
- **Background:** Navy Surface in dark mode, Paper Surface in light mode.
- **Shadow Strategy:** Tonal by default, Quiet Lift for interactive cards.
- **Border:** One-pixel low-contrast border when adjacent surfaces would otherwise merge.
- **Internal Padding:** 16px compact, 24px standard, 32–40px for feature surfaces.

**The Property Card** (`app/components/property/Card.vue`, owner's approval 2026-12-03) is the one
card of rentals, sales and property opportunities. Below 960px it is a row of about 250px (photo 112 ×
152, then place, price, title and facts; marks below; a foot with the source, the reading date and
44px icons), except with `photo-first` (rentals since 2026-12-04, the lists of homes for sale and
of property opportunities since 2026-12-22; the map keeps the row): from 360 to 959px the photo
spans the card at 4:3, edge to edge, and the text follows inside the same bordered box (the box
came back on 2026-12-27: without it nobody could tell where one advert ended). The title's link covers the card and
opens the ficha, the arrow opens the original advert, secondary actions live in the three-dots
menu. In rentals the photo opens the quick view instead of a photo viewer, and the foot starts
with a «Vista rápida» text button (`#actions`: link ink, sentence case, 44px tall) in place of
the old «Ver ficha, contacto y servicios» row: the card itself is already that link. Save sits on the photo, top right (`#photo-action`): a 44px solid surface circle with a
hairline, the heart in `link`, outline when unsaved and filled when saved; without a photo it
keeps that place on the "no photo" box. The price is written once. A warning that prevents a
misreading (inferred currency, possible nightly price, winter rent, not an appraisal) is never
folded. Colored marks are only what no portal can write (a price drop, the gap between portals);
what the advert declares, how many portals carry it and how long it has been listed are soft text
on the features line (`featureNotes`). Card text is set with no-break spaces where a line must not
split (`rentalTight`): «$ 541/m²» breaks only between facts.

**The Listing Card** (`app/assets/css/listing-cards.css`, 2026-12-05) is the card of every listing
directory: autos, motos, used computers, lawn mowers, equipar la casa, scooters and e-bikes. A
directory's list is always `cu-listing-grid`, and there, from 360 to 599px, **the photo leads**
(owner, 2026-12-22, like InfoCasas): 4:3, edge to edge at the top of a bordered 12px box, 16px between
boxes (owner, 2026-12-27: without a box nobody could tell where one advert ended and the next began).
Below it the text uses the whole width: short facts as pills (`directory/CardFacts`, one "·" line
everywhere else), labelled facts in two columns (`__specs`), and a foot over a hairline (`__foot`)
with the place and source on one side and the action on the other. Those wrappers are
`display: contents` outside that range, so the row and the desktop card do not change. Outside that grid (similar adverts on a sheet) and under 360px it is a compact row
(photo on the left, facts on the right); from 600px a card
with the photo on top and the body growing to the card's height, so the source line (`__source`)
sits at the foot of every card in a grid row. Pieces: `__photo`, `__nophoto`, `__body`, `__badges`,
`__tag` (an outlined signal about the price: `--drop` teal ink, `--flag` amber ink, `--plain`; fixed
8px radius, not a pill, because a long flag wraps onto three lines), `__pill` (filled, what the
listing IS: `--new` blue, `--used` amber tint, `--plain`), `__title` (two lines), `__price` (1.25rem,
700), `__move` (its own price since our first reading) and `__meta` (one muted line). **Two
shapes:** vehicles use the base (a 116px 4:3 photo in the row, 3:2 in the card, regular title);
products add `--product` on the article and on the photo, title and facts (a 104px square photo in
the row, 4:3 in the card, because stores shoot a product on a square; a semibold title that names
the product; facts that wrap). A directory adds only what sets it apart under its own class: autos'
`car-card--row`, the computer's tabular price, equipar's list button. No other stylesheet writes a
`.cu-listing-card` rule (`app/tests/unit/listingCards.test.ts`).

### Inputs / Fields

- **Style:** Outlined Vuetify fields with explicit labels, 48px tall. That is the default
  (`variant: 'outlined'`, `density: 'comfortable'` in `app/utils/vuetifyDefaults.ts`), so a field
  declares neither; the few filled ones say so.
- **Focus:** Primary-color stroke plus the global focus-visible outline.
- **Error / Disabled:** Semantic color plus readable copy; light-theme labels, hints, and messages
  are forced to `rgba(0, 0, 0, 0.74)` at full opacity so Vuetify's emphasis multiplier cannot wash
  them below AA.

### Collapsibles

- **Always Vuetify:** everything that folds is a `VExpansionPanel`. A single block is
  `<CollapsibleSection>` (`app/components/CollapsibleSection.vue`: `title`/`#title`, `icon`,
  `v-model:open`); a list (FAQ, method notes, several optional sections) is one `VExpansionPanels`
  with a panel per item, `multiple` when several may stay open. No hand-made `<details>`: the only
  ones left are three dropdown menus (`app/tests/unit/collapsiblesVuetify.test.ts`, `KEEP`).
- **Look (global, `app/assets/css/collapsibles.css`):** thin low-contrast border,
  12px corners, no shadow; semibold title at line-height 1.5, 52px tall open and closed; 20px side
  padding (16px on phones). The accordion is one bordered box with dividers; separated variants
  border each card. Pages do not restyle panels.
- **Motion:** Vuetify's expand transition for the height and one chevron (`collapseIcon: '$expand'`)
  that turns 180° in 250ms; none under `prefers-reduced-motion`.
- **Content in the HTML:** `eager` (the `CollapsibleSection` default) so a closed panel's text still
  ships in the server render. Accepted cost against `<details>`: no opening before hydration, and
  the browser's find-in-page does not expand a closed panel.

### Dialogs

- **The header is its own surface:** a popup's header never shares the body's background (owner,
  2026-12-03). Every dialog, drawer and sheet opens with `<DialogHeader>`
  (`app/components/DialogHeader.vue`: `title`, `title-id`, `icon`, `close-label`, `back-label`); a
  panel that lays out its own header takes `.cu-dialog-tone`. The tone is the surface mixed with
  Action Blue, 22% in dark and 12% in light (`app/assets/css/dialogs.css`), quieter than the primary
  button of the same dialog. `app/tests/unit/dialogHeader.test.ts` lists the few without one.
- **One vertical:** title, text, rows and fields start at the same 20px on both sides; a trailing
  switch, cross or chevron ends on it. 24px between sections, 8px from a heading to its content.
- **One control per decision:** a channel is a row with its switch, not a checkbox plus a button; a
  state that needs an action (blocked permission, unverified e-mail) shows it inside that row only.
- **One job per view:** a panel that lists, picks and compares does it in steps (`Guardados`): the
  checkboxes appear after «Comparar», and the comparison is its own step with a way back.
- **Back closes the popup:** the browser's Back button or the phone's back gesture closes the
  popup on top, never the page (2026-12-04; Baymard). A modal or full-screen popup (filter drawer,
  saved items, alert, photo viewer, a sheet over the map) calls `useOverlayHistory(open)`
  (`app/composables/useOverlayHistory.ts`) and sets `:close-on-back="false"`, so Vuetify's own
  handler does not act twice. Closing it with the cross, Esc or by applying consumes its history
  entry; a popup inside another one (zones inside filters, «Comparar» inside saved items) is one
  more Back. Small anchored menus (VMenu, VSelect, ⋮, recent searches) do not use it.
  `app/tests/unit/overlayHistoryAdoption.test.ts` keeps the list.
- **Filters: a column on desktop, an end-side drawer on a tablet, full screen on a phone.** From
  960px the filters are the directory's column. From 600 to 959px they open as a 420px drawer
  from the end of the line (the right; the left in the right-to-left languages). Under 600px they
  take the whole screen (Vuetify `fullscreen`, height of the visual viewport so the soft keyboard
  never hides «Aplicar») and rise from the bottom in 240ms on the site's ease-out curve, with no
  motion under `prefers-reduced-motion`. Measured on 4/12/2026 at 390px: 0 of 15 portals (Airbnb,
  Booking, Zillow, Redfin, Idealista, ImmoScout24, QuintoAndar, ZonaProp, Argenprop, InfoCasas,
  Mercado Libre…) use a side drawer on a phone; 13 use full screen or a sheet from the bottom. One
  implementation: `app/composables/useFilterDrawer.ts` (shape, transition, visual viewport) and
  `.cu-filter-drawer` in `app/assets/css/dialogs.css`; `app/tests/unit/filterDrawer.test.ts` keeps
  every filter panel on it (rentals, the shared directory panel, sales, property opportunities and
  the rental budget), so none can grow its own copy again.
- **The desktop filter column applies by itself; the drawer confirms.** In the column every change
  searches 700ms after the last one (`app/composables/useLiveFilters.ts`): typing «2015» is one
  search, picking in a select is almost instant, and the column's foot keeps only «Limpiar
  filtros». The drawer keeps «Ver N avisos», because it covers the results. A range is one title
  over «Desde» / «Hasta» (`directory/RangeFields`), and what a filter means sits behind an «i» in
  the field (`directory/FieldHelp`), not in a fixed note under it (2026-12-20: «Año m…» cut in half
  columns; five notes added ~150px to the car column). The rental and sale panels still confirm
  with a button: a rental search is a heavy query, so it is not run on every change.
- **A full-screen map is still the search.** Whatever the page floats over a map (its bar, the
  panel of the selected point) lives INSIDE the map's frame, through the `overlay` slot of
  `app/components/map/LocationsMap.vue`, so it travels with the frame to full screen; a panel kept
  beside the map stays under the full-screen layer (rentals until 2026-12-05: a point could be
  tapped in full screen and nothing showed, and changing a filter meant leaving the map). In full
  screen the map carries one bar, top-left, clear of the exit button: Filters (the page's own
  panel, opened over the map at any width), how many listings are drawn, the applied filters as
  removable chips, and the way to the list. It is a site surface with Quiet Lift, not a border: a
  1px border is lost against the streets. Applying a filter keeps the visitor in full screen; Esc
  and Back close what is on top first (the filters, then the point's panel, then full screen).
- **A map never searches behind the visitor's back.** A search with more located listings than
  the map draws says so above the map, and once the visitor moves the camera it offers one button,
  bottom-centre: «Buscar en esta zona» (`saleMapOffersSearch` in
  `app/utils/propertySalesMap.ts`). One request per press; panning alone asks for nothing, and the
  chosen area is a removable chip in the bar. With every located listing already drawn the button
  never appears.
- **Full screen on a desktop is a map and its list.** From 1100px the frame gives a column to the
  listings on screen (the `aside` slot of `LocationsMap`, which moves the map's controls and
  framing out from under it), in the order of the search; pointing at a card marks its marker and
  the other way round, and the selected listing opens in that same column with a way back to the
  list. On a phone the selected listing is a sheet over the map (`map/DetailPanel`), with the
  photo beside the facts so the card fits without hiding the map.
- **A marker says its number.** On a map of things with a price the marker is a pill with the
  price (`label` on the marker), in theme surface and ink over the light tiles, Action Blue when
  selected and muted once opened; a mute dot makes the visitor tap every point to read it. Groups
  are one tone with their count (`cluster-tone="brand"`), 44px or more: the library's
  green/yellow/orange ramp paints the size of a group with a colour nothing decodes.

**The Quick View** (`app/components/directory/QuickView.vue`, shared by cars and rentals) shows
one listing over its list: full screen with a fixed foot on a phone, a two-column dialog of
1280 × 880px, or what the window leaves, from 960px up (photos on a permanently dark column, which
therefore carries its own inks; from 1280px the photo column is the wider one). That size is fixed,
never the content's, and the thumbnail strip keeps its row from the first frame (`reserve-strip`):
photos that arrive after opening move nothing. On a desktop its bar carries «Pantalla
completa» (key F, remembered in `useReviewPreferences`): the whole screen, with worded Anterior /
Siguiente in the bar. A tap anywhere on a card opens it (`directory/QuickLink` on the title,
`directory/CardPhoto` on the photo), and the full page is reached from its foot; the card's href
stays for Ctrl/Cmd-click and crawlers. It has
no URL of its own; Back closes it (`useOverlayHistory`) and focus returns to the card. Order is
fixed: title, the price (the one large figure, tabular), what prevents a misreading, one
comparison, the facts grid, then whatever the directory adds. On a phone the price is on screen
without scrolling: the photo is 4:3 only while it leaves 184px for title and price
(`--gallery-height`, in `cqh` of the scroll area), there is no thumbnail strip, and nothing that
arrives after opening may render above the price. It opens in one frame there, with no scrim or
fade over the list; a dialog without a scrim is `persistent`, or Vuetify closes it with any tap in a
popup opened over it. Its blocks share one text scale: 14px for block titles and text (set by
`cars/FigureBlock`, never inherited from the page), 12.8px notes, 12px labels, 16px a highlighted
fact, 20px the block's figure (`carBlocksType.test.ts`). Groups are separated by space, the
facts grid is the only box, and the step to the full page is always visible in the foot. A
directory adds content through the slot, never a second scroll or a card inside the dialog.
Its photos are `directory/Gallery`, the same piece the full pages of a car, a motorbike and a
computer show in a frame (`framed`): the whole photo on Midnight Canvas, never cropped, «Foto n
de N», «Ampliar» to the viewer, and a thumbnail strip with no browser scrollbar that fades on the
side with more photos, shows its arrows only to a mouse when it overflows, and keeps the current
thumbnail in view.

### Bulleted lists

- **`<ProseText>`** (`app/components/ProseText.vue`) for a text that lives in a catalogue as one
  string. Write it for a phone: the answer first, then one idea per line, and parallel points as
  `- Label: text`. The same string is what JSON-LD, search and the assistant read. Never print such a
  field with `{{ }}`: `tests/e2e/prose.spec.ts` reads every page and fails on a raw `- `. `label` is a
  bold start (`label="Ojo:"`); `html` only for text of this repo that already carries tags.
- **`<BulletList>`** (`app/components/BulletList.vue`) for reasons, conditions, notes: data form
  `:items="[…]"`, or its own `<li>` in the slot. A page passes margins and `text-body-2`, never an
  indent, a gap or a line height.
- **Look:** 20px indent, 8px between lines, line height 1.6, the dot in `--cu-primary-ink`.
- **On `VSheet`, not `VList`:** Vuetify's list is a menu, with a tab stop and arrow keys on every one.
- **Not a bulleted list:** steps (`<StepList>`), links in a row (`<RowList>`), a layout of cards or
  chips (`.cu-list-reset`), the sources at the foot (`<PageSources>`).

### Step lists

- **Always Vuetify:** a sequence the reader follows (how to apply, how to claim, what happens
  next) is `<StepList>` on `VTimeline` (`app/components/StepList.vue`): data form
  `:steps="[string | { title, text }]"`, or template form with `<StepListItem :n="1" title="…">`
  for rich steps. No hand-made `<ol>` numbering, counters or number badges.
- **Look:** a 24px Action Blue dot carrying the step number (0.8rem, 700, tabular), a 1px line in
  the border token joining the dots, 12px from dot to text, 16px between steps, line height
  1.5. A step title is 700 at body size; `title-tag="h3"` keeps it in the heading outline without
  changing its size. `dot-color="warning"` only beside text that says why.
- **Still a list:** `role="list"` / `listitem`, and the number is text inside the dot.
- **Not a step list:** rankings, sources, legends, live logs, rules without order and terms stay
  `<ol>`, each named in `app/tests/unit/stepListVuetify.test.ts` (`KEEP`) with its reason.

### Navigation

Medium-weight Open Sans, rounded active regions, short tonal transitions. Desktop exposes broad
wayfinding in the app bar and the «Más» panel; mobile consolidates the same source of truth into a
drawer built from `app/utils/siteNav.ts`, so a route can never exist in one and be missing from the
other. A skip link is the first focusable element on every page.

**Topics, not the map.** A menu never lists the whole site. `siteNav.ts` groups the pages into
topics (17 in three groups since 2026-12-08, none above 40 pages), and every menu shows a topic's key
pages from `app/utils/sectionPicks.ts` plus a «Ver las N páginas» link to its part of
`/mapa-del-sitio`. The «Más» panel (`NavMoreMenu.vue`) is two panes: a rail of topics (vertical
tabs: hover after 120 ms, click, arrow keys) and the chosen topic's 6 key pages, up to 8 more in small
type, and that link. The drawer (`MobileNavList.vue`) shows the same picks under collapsible topics.
Both open on the reader's own topic, and the current page is always visible in it.

### Permanently Dark Slab (`.on-dark`)

Used on 27 pages. A hero or feature slab whose dark/colored background does **not** flip with the
theme is tagged `.on-dark` on its root; a global block in `critical.css` then keeps its descendant
text light in the light theme, overriding the grey/`text-white` remaps that would otherwise darken
text onto a dark surface. Marking the slab is the contract — nothing else is needed.

### Evidence Card

Evidence cards bind a result to sample size, date, provenance, and a direct source link. The score
may lead visually, but its method and uncertainty remain one gesture away. Sentiment is carried by a
labelled tone tag (dot + word), never by hue alone.

### Share Row

`ShareButtons` never takes a line of its own (owner, 2026-12-22): 70 pages gave it a row under the
lead, about 60px of blank for one button. In a page's head it goes in the corner,
`<ShareButtons corner>` as the first child of the text block, before the title: it floats to the
right edge, the title wraps beside it, and a phone shows only the icon. `PageHead` and
`RentalsFamilyHeader` take it in their `share` slot. The block that holds it is not flex or grid (a
float is ignored there). A listing sheet's title is long and shares its column with the photos, so
there the button goes in the row of the crumbs, at the right (`<ListingTopbar>`, owner, 2026-12-25):
inside `.cu-keep-together`, a flex, it had been drawn alone above the title, at the left. Any other
page that opens with crumbs (every directory) writes them with `<PageCrumbs>`, which puts the button
at the right end of that row (owner, 2026-12-26: 270 pages had it only in the footer). Anywhere
else it joins a row that already exists (chips, actions). The end of every page already invites to
share (`ReaderFollowUp`), so a page does not close with a second one.
Guarded by `shareCorner.test.ts`, and `shareablePages.test.ts` fails a public page without it.

## Do's and Don'ts

### Do:

- **Do** keep source, freshness, and uncertainty adjacent to consequential rankings.
- **Do** compose a distinct mobile reading order rather than scale down a desktop grid.
- **Do** use shared Vuetify semantics and the existing theme tokens for controls and states.
- **Do** let Vuetify carry the site's look: the defaults in `app/utils/vuetifyDefaults.ts` make a
  bare `<VTextField>`, `<VCard>`, `<VAlert>`, `<VTable>` or `<VDataTable>` the site's own. A page
  writes only the prop that sets it apart, and a hand-built `<select>`, `<input>`, `<button>` or
  `<table>` is debt counted by `app/tests/unit/nativeControls.test.ts`.
- **Do** preserve readable content and meaning when reduced motion is requested — the global
  `prefers-reduced-motion` block already flattens durations; do not fight it.
- **Do** put `min-width: 0` on grid and flex items that can hold media or long unbroken strings.
- **Do** write text so it can be translated whole (the site is served in 39 languages): a value that is
  not a number goes in its own element, never glued into the sentence. A repeated one-word button is
  a vue-i18n key. See `AGENTS.md`, «Traducir siempre».
- **Do** register every new route in `app/utils/siteNav.ts` so nav, sitemap, search, and the command
  palette stay in agreement.

### Don't:

- **Don't** add a second generic stylesheet or import `vuetify/styles`.
- **Don't** use glass, glow, gradients, or icon tiles as substitutes for authored information.
  When a surface needs character, it gets an engraving (see Engravings).
- **Don't** hide server-rendered content with CSS to animate it in; scripted arrivals only prime
  what is still below the fold.
- **Don't** make permanently dark sections depend on dark-theme inheritance.
- **Don't** hide a ranking's sample size or present AI prose as the underlying measurement.
- **Don't** use `--v-theme-primary` for small blue text, or a raw sentiment hue for any text.
- **Don't** invent a sixth radius step or a fifth micro type size for one surface.
- **Don't** author a spacing value off the 4px grid (no 6px, 10px, 14px), and don't let two
  neighbouring elements each declare the gap between them.
- **Don't** copy a shared piece's CSS into a page or component, or restyle it from a scoped rule
  with its own `cu-*` name. Add a class of your own with only the difference (The Find It First
  Rule).
