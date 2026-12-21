// The face every page writes its text in, and the two things that keep its late arrival from
// moving the page.
//
// Open Sans is a web font with `font-display: swap`: the first paint uses the system sans, and when
// the file lands every line is measured again. Measured on production on 2026-12-21 (390 px,
// /descuentos-con-tarjeta-uruguay, first visit): the font arrived ~270 ms after the first paint,
// a caption that fitted one line in Arial needed two in Open Sans, and what was below it jumped
// 20 px. The same happens wherever a line sits at the edge of its box, on every page.
//
// 1. A stand-in with Open Sans's widths (assets/css/critical.css, `Open Sans Fallback`): the system
//    Arial scaled so the same text wraps at the same words before and after the swap. Text widths
//    were measured in the browser on three pages of the site (6.000 characters each): Open Sans is
//    2,3–3,4 % wider than Arial at 400 and 2,5–3,2 % wider at 700, and as wide as Arial Bold at 600.
//    Where Arial does not exist (Android) the face is skipped and the stack falls through to
//    `sans-serif`, exactly as before.
// 2. The Latin file is preloaded (nuxt.config.ts, `build:manifest`), so it is requested with the
//    HTML and not after the CSS has been parsed. One file: it is a variable font and serves the
//    three weights the site uses. This is the half that reaches Android.

/** The family name of the metric-matched stand-in declared in critical.css. */
export const TEXT_FONT_FALLBACK = 'Open Sans Fallback'

/** The stack every text rule of the site uses (assets/variables.scss, critical.css). */
export const TEXT_FONT_STACK = `'Open Sans', '${TEXT_FONT_FALLBACK}', sans-serif`

// `Open_Sans-normal-400-latin.<hash>.woff2`, never `latin-ext` nor the other scripts: preloading a
// file the page does not use costs the visitor a download and Chrome warns about it.
const LATIN_TEXT_FONT = /(?:^|\/)Open_Sans-normal-400-latin\.[\w-]+\.woff2$/

/** True for the one font file that paints the text above the fold. */
export function isLatinTextFont(file: string | undefined): boolean {
  return !!file && LATIN_TEXT_FONT.test(file)
}

/**
 * Marks that file `preload` in the client manifest (vue-bundle-renderer then writes
 * `<link rel="preload" as="font" crossorigin>` in every server HTML). Returns how many entries it
 * marked: 0 means the font module renamed its files and the preload is gone.
 */
export function preloadLatinTextFont(
  manifest: Record<string, { file?: string; preload?: boolean }>
): number {
  let marked = 0
  for (const entry of Object.values(manifest)) {
    if (!isLatinTextFont(entry.file)) continue
    entry.preload = true
    marked++
  }
  return marked
}
