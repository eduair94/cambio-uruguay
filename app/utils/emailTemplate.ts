// The one HTML email template of cambio-uruguay.com. Every email the site sends (newsletter,
// confirmations, rate/rental/discount/topic alerts, the ad-free receipt, the feedback inbox, the
// competitor monitor and the monthly SMTP check) is drawn by `renderEmail`, so a reader sees the same
// layout whichever list wrote to them, and a fix to the frame reaches every email at once.
//
// What "standard" means here, and why each piece is written the way it is:
//   - Table layout, `role="presentation"` on every layout table. Outlook for Windows renders with
//     Word: no flexbox, no max-width on divs, no margins on many elements. Data tables (the daily
//     rates, the feedback facts) keep their table semantics: a screen reader should read them.
//   - A fluid container capped at 600 px (`max-width` plus an MSO-only fixed table for Outlook), so
//     a phone gets 100 % width with no horizontal scroll; `@media (max-width:600px)` tightens the
//     gutters, stacks the key/value rows and turns the call to action into a full-width button.
//   - Critical styles inline (Gmail drops <style> for some accounts) and the responsive/dark
//     overrides in <style> with `!important` (they must win over the inline ones).
//   - `color-scheme`/`supported-color-schemes` light dark + a `prefers-color-scheme: dark` palette
//     (Apple Mail, iOS) and the `[data-ogsc]` hooks of Outlook.com: the DESIGN.md dark canvas
//     (Midnight Canvas / Navy Surface / Link Sky) instead of letting a client invert colours blind.
//   - Hidden preheader followed by invisible spacers, so the inbox preview shows the sentence we
//     chose and not the first words of the body.
//   - Bulletproof call to action: a link inside a coloured table cell, 48 px tall (≥ 44 px touch
//     target), with `mso-padding-alt` so Outlook keeps its padding.
//   - System font stack, 16 px body at 1.5 line-height, no external images or fonts required.
//   - Every string is escaped here; only a `html` block is trusted (its caller escapes, as the
//     newsletter's Markdown renderer does), and its plain-text twin travels with it.
//   - A plain-text alternative built from the same blocks.
//
// Pure: no Nuxt, no Node APIs. `classes/email/template.ts` is a verbatim copy for the backend jobs
// (the root package cannot import app/); `tests/unit/emailTemplateParity.test.ts` keeps them equal.

export type EmailInline = string | { text: string; href?: string; strong?: boolean }
export type EmailRich = EmailInline | EmailInline[]

export interface EmailLink {
  href: string
  label: string
}

export type EmailBlock =
  | { type: 'heading'; text: string }
  | {
      type: 'paragraph'
      content: EmailRich
      /** `muted`: small secondary text; `callout`: a tinted box (a recommendation, a note). */
      tone?: 'default' | 'muted' | 'callout'
      /** Keep the author's line breaks (a message typed by a person). */
      preserveLines?: boolean
    }
  | { type: 'list'; items: EmailRich[]; ordered?: boolean }
  | {
      type: 'table'
      head: string[]
      rows: string[][]
      align?: Array<'left' | 'right'>
    }
  | { type: 'facts'; rows: Array<[string, string]> }
  | {
      type: 'cards'
      items: Array<{ title: string; lines?: string[]; link?: EmailLink }>
    }
  | { type: 'button'; href: string; label: string }
  | { type: 'divider' }
  /** Trusted markup (already escaped by the caller) and its plain-text version. */
  | { type: 'html'; html: string; text: string }

export interface EmailInput {
  /** `lang` attribute of the document: the language the email is written in. */
  lang?: string
  /** The sentence the inbox shows next to the subject. */
  preheader: string
  /** The visible heading (usually the subject, or close to it). */
  title: string
  /** One line under the wordmark, e.g. what the list is about. */
  tagline?: string
  intro?: EmailRich
  blocks?: EmailBlock[]
  /** The main action, drawn as a button after the blocks. */
  cta?: EmailLink
  footer: {
    /** Why this person got this email. */
    reason: EmailRich
    /** A link to manage the subscription or the account (alerts, contributions). */
    manage?: EmailLink
    /** The one-click way out. Must be the same URL as the List-Unsubscribe header. */
    unsubscribe?: EmailLink
  }
}

export interface RenderedEmail {
  html: string
  text: string
}

// DESIGN.md tokens. Ink Black is never solid on the site; in email a solid hex is the only colour
// every client honours, so the ink is its 0.87/0.6 alpha flattened on the white surface.
export const EMAIL_COLORS = {
  canvas: '#f6f7f9',
  surface: '#ffffff',
  ink: '#1f2328',
  muted: '#5b6472',
  link: '#1565c0',
  action: '#1976d2',
  rule: '#e3e7ee',
  tint: '#eef4fc',
  midnight: '#0a0e1a',
  navy: '#121a2e',
  darkInk: '#e8ecf3',
  darkMuted: '#b3bdcc',
  darkLink: '#64b5f6',
  darkRule: '#2a3550',
  darkTint: '#1a2540',
} as const

const C = EMAIL_COLORS
const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Open Sans','Helvetica Neue',Arial,sans-serif"

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** Escape text for an HTML body or a double-quoted attribute. */
export function escapeEmailHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, char => ENTITIES[char]!)
}

const esc = escapeEmailHtml

function inlines(rich: EmailRich | undefined): EmailInline[] {
  if (rich === undefined) return []
  return Array.isArray(rich) ? rich : [rich]
}

// No underline, like every link on the site (DESIGN.md, 7/12/2026): weight 600 is what tells a
// link from the text around it (WCAG 1.4.1), and the colour carries the rest.
function linkHtml(href: string, label: string, extraStyle = ''): string {
  return `<a href="${esc(href)}" class="cu-link" style="color:${C.link};text-decoration:none;font-weight:600;${extraStyle}">${esc(label)}</a>`
}

function richHtml(rich: EmailRich | undefined, preserveLines = false): string {
  return inlines(rich)
    .map(part => {
      if (typeof part === 'string') return esc(part)
      const body = part.href ? linkHtml(part.href, part.text) : esc(part.text)
      return part.strong ? `<strong>${body}</strong>` : body
    })
    .join('')
    .replace(/\r?\n/g, preserveLines ? '<br>' : ' ')
}

function richText(rich: EmailRich | undefined): string {
  return inlines(rich)
    .map(part => {
      if (typeof part === 'string') return part
      if (!part.href || part.href === part.text) return part.text
      return `${part.text} (${part.href})`
    })
    .join('')
}

const P = `margin:16px 0 0;font-family:${FONT};font-size:16px;line-height:1.5;color:${C.ink};`

function buttonHtml(href: string, label: string, top = 24): string {
  return `<table role="presentation" class="cu-btn" cellpadding="0" cellspacing="0" border="0" style="margin:${top}px 0 0;border-collapse:separate;">
<tr><td align="center" bgcolor="${C.action}" style="border-radius:4px;background:${C.action};mso-padding-alt:14px 28px;">
<a href="${esc(href)}" class="cu-btn-a" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:4px;">${esc(label)}</a>
</td></tr></table>`
}

function blockHtml(block: EmailBlock): string {
  switch (block.type) {
    case 'heading':
      return `<h2 class="cu-text" style="margin:28px 0 0;font-family:${FONT};font-size:20px;line-height:1.3;font-weight:700;color:${C.ink};">${esc(block.text)}</h2>`
    case 'paragraph': {
      const body = richHtml(block.content, block.preserveLines)
      if (block.tone === 'callout')
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:20px 0 0;border-collapse:separate;">
<tr><td class="cu-tint cu-text" bgcolor="${C.tint}" style="padding:12px 16px;background:${C.tint};border-radius:8px;font-family:${FONT};font-size:15px;line-height:1.5;color:${C.ink};">${body}</td></tr></table>`
      if (block.tone === 'muted')
        return `<p class="cu-muted" style="margin:16px 0 0;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.muted};">${body}</p>`
      return `<p class="cu-text" style="${P}">${body}</p>`
    }
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul'
      return `<${tag} style="margin:16px 0 0;padding:0 0 0 22px;">${block.items
        .map(
          item =>
            `<li class="cu-text" style="margin:0 0 8px;font-family:${FONT};font-size:16px;line-height:1.5;color:${C.ink};">${richHtml(item)}</li>`
        )
        .join('')}</${tag}>`
    }
    case 'table': {
      const align = (i: number) => block.align?.[i] ?? 'left'
      const head = block.head
        .map(
          (cell, i) =>
            `<th scope="col" class="cu-th" style="padding:8px 10px;background:${C.tint};font-family:${FONT};font-size:13px;line-height:1.35;font-weight:700;color:${C.muted};text-align:${align(i)};">${esc(cell)}</th>`
        )
        .join('')
      const rows = block.rows
        .map(
          row =>
            `<tr>${row
              .map(
                (cell, i) =>
                  `<td class="cu-text cu-rule" style="padding:10px;border-bottom:1px solid ${C.rule};font-family:${FONT};font-size:15px;line-height:1.4;color:${C.ink};text-align:${align(i)};${i === 0 ? 'font-weight:700;' : ''}">${esc(cell)}</td>`
              )
              .join('')}</tr>`
        )
        .join('')
      return `<table class="cu-data" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:16px 0 0;border-collapse:collapse;"><tr>${head}</tr>${rows}</table>`
    }
    case 'facts':
      return `<table class="cu-facts" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:16px 0 0;border-collapse:collapse;">${block.rows
        .map(
          ([key, value]) =>
            `<tr><th scope="row" class="cu-muted" style="width:36%;padding:6px 12px 6px 0;vertical-align:top;text-align:left;font-family:${FONT};font-size:14px;line-height:1.45;font-weight:400;color:${C.muted};">${esc(key)}</th><td class="cu-text" style="padding:6px 0;vertical-align:top;font-family:${FONT};font-size:14px;line-height:1.45;color:${C.ink};word-break:break-word;">${esc(value)}</td></tr>`
        )
        .join('')}</table>`
    case 'cards':
      return block.items
        .map(
          item =>
            `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="cu-card-item" style="width:100%;margin:16px 0 0;border-collapse:separate;">
<tr><td class="cu-rule" style="padding:16px;border:1px solid ${C.rule};border-radius:8px;">
<p class="cu-text" style="margin:0;font-family:${FONT};font-size:16px;line-height:1.4;font-weight:700;color:${C.ink};">${esc(item.title)}</p>${(
              item.lines ?? []
            )
              .filter(Boolean)
              .map(
                line =>
                  `<p class="cu-muted" style="margin:6px 0 0;font-family:${FONT};font-size:15px;line-height:1.45;color:${C.muted};">${esc(line)}</p>`
              )
              .join('')}${
              item.link
                ? `<p style="margin:10px 0 0;font-family:${FONT};font-size:15px;line-height:1.45;">${linkHtml(item.link.href, item.link.label, 'font-weight:700;')}</p>`
                : ''
            }
</td></tr></table>`
        )
        .join('')
    case 'button':
      return buttonHtml(block.href, block.label)
    case 'divider':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:24px 0 0;"><tr><td class="cu-rule" style="border-top:1px solid ${C.rule};font-size:0;line-height:0;">&nbsp;</td></tr></table>`
    case 'html':
      return `<div class="cu-text" style="${P}">${block.html}</div>`
  }
}

function blockText(block: EmailBlock): string {
  switch (block.type) {
    case 'heading':
      return block.text.toUpperCase()
    case 'paragraph':
      return richText(block.content)
    case 'list':
      return block.items
        .map((item, i) => `${block.ordered ? `${i + 1}.` : '-'} ${richText(item)}`)
        .join('\n')
    case 'table':
      return block.rows
        .map(row =>
          row
            .map((cell, i) => (i === 0 || !block.head[i] ? cell : `${block.head[i]}: ${cell}`))
            .join(' · ')
        )
        .join('\n')
    case 'facts':
      return block.rows.map(([key, value]) => `${key}: ${value}`).join('\n')
    case 'cards':
      return block.items
        .map(item =>
          [item.title, ...(item.lines ?? []).filter(Boolean), item.link?.href ?? '']
            .filter(Boolean)
            .join('\n')
        )
        .join('\n\n')
    case 'button':
      return `${block.label}: ${block.href}`
    case 'divider':
      return '---'
    case 'html':
      return block.text
  }
}

const STYLE = `
:root{color-scheme:light dark;supported-color-schemes:light dark;}
body{margin:0;padding:0;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
table,td{mso-table-lspace:0pt;mso-table-rspace:0pt;}
img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}
.cu-btn-a:hover{background:${C.link}!important;}
@media (max-width:600px){
.cu-outer{padding:0!important;}
.cu-container{width:100%!important;max-width:100%!important;}
.cu-pad{padding-left:20px!important;padding-right:20px!important;}
.cu-head{border-radius:0!important;}
.cu-body{border-radius:0!important;padding-top:24px!important;padding-bottom:28px!important;}
.cu-h1{font-size:22px!important;}
.cu-btn{width:100%!important;}
.cu-btn-a{display:block!important;}
.cu-data th,.cu-data td{padding:8px 6px!important;font-size:14px!important;}
.cu-facts th,.cu-facts td{display:block!important;width:100%!important;}
.cu-facts th{padding:10px 0 0!important;}
.cu-facts td{padding:2px 0 0!important;}
}
@media (prefers-color-scheme:dark){
.cu-bg{background:${C.midnight}!important;}
.cu-body{background:${C.navy}!important;}
.cu-head{background:${C.navy}!important;border-bottom:1px solid ${C.darkRule}!important;}
.cu-text{color:${C.darkInk}!important;}
.cu-muted{color:${C.darkMuted}!important;}
.cu-link{color:${C.darkLink}!important;}
.cu-rule{border-color:${C.darkRule}!important;}
.cu-tint,.cu-th{background:${C.darkTint}!important;}
}
[data-ogsc] .cu-text{color:${C.darkInk}!important;}
[data-ogsc] .cu-muted{color:${C.darkMuted}!important;}
[data-ogsc] .cu-link{color:${C.darkLink}!important;}
[data-ogsb] .cu-bg{background:${C.midnight}!important;}
[data-ogsb] .cu-body,[data-ogsb] .cu-head{background:${C.navy}!important;}
[data-ogsb] .cu-tint,[data-ogsb] .cu-th{background:${C.darkTint}!important;}
`

// Zero-width spacers after the preheader: some clients fill the preview with whatever follows.
const PREHEADER_SPACER = '&#847;&zwnj;&nbsp;'.repeat(60)

/** Render the site's standard email: responsive HTML plus its plain-text alternative. */
export function renderEmail(input: EmailInput): RenderedEmail {
  const lang = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(input.lang ?? '') ? input.lang! : 'es'
  const blocks: EmailBlock[] = [
    ...(input.blocks ?? []),
    ...(input.cta ? [{ type: 'button' as const, ...input.cta }] : []),
  ]
  const { footer } = input
  const footerLinks = [footer.manage, footer.unsubscribe].filter((link): link is EmailLink =>
    Boolean(link?.href)
  )

  const html = `<!doctype html>
<html lang="${esc(lang)}" dir="ltr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(input.title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>${STYLE}</style>
</head>
<body class="cu-bg" style="margin:0;padding:0;width:100%;background:${C.canvas};">
<div class="cu-preheader" style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.canvas};">${esc(input.preheader)}${PREHEADER_SPACER}</div>
<table role="presentation" class="cu-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:${C.canvas};">
<tr><td align="center" class="cu-outer" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="cu-container" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;margin:0 auto;border-collapse:separate;">
<tr><td class="cu-head cu-pad" bgcolor="${C.midnight}" style="padding:20px 32px;background:${C.midnight};border-radius:12px 12px 0 0;">
<p style="margin:0;font-family:${FONT};font-size:20px;line-height:1.2;font-weight:800;letter-spacing:-0.01em;color:#ffffff;">Cambio Uruguay</p>${
    input.tagline
      ? `
<p style="margin:4px 0 0;font-family:${FONT};font-size:13px;line-height:1.4;color:${C.darkMuted};">${esc(input.tagline)}</p>`
      : ''
  }
</td></tr>
<tr><td class="cu-body cu-pad" bgcolor="${C.surface}" style="padding:32px 32px 36px;background:${C.surface};border-radius:0 0 12px 12px;">
<h1 class="cu-h1 cu-text" style="margin:0;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:700;color:${C.ink};">${esc(input.title)}</h1>${
    input.intro !== undefined
      ? `
<p class="cu-text" style="margin:12px 0 0;font-family:${FONT};font-size:16px;line-height:1.5;color:${C.ink};">${richHtml(input.intro)}</p>`
      : ''
  }
${blocks.map(blockHtml).join('\n')}
</td></tr>
<tr><td class="cu-pad" align="center" style="padding:24px 32px 8px;text-align:center;">
<p class="cu-muted" style="margin:0;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.muted};">${richHtml(footer.reason)}</p>${
    footerLinks.length
      ? `
<p class="cu-muted" style="margin:10px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${C.muted};">${footerLinks
          .map(link => linkHtml(link.href, link.label, 'display:inline-block;padding:4px 0;'))
          .join(' &middot; ')}</p>`
      : ''
  }
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`

  const text = [
    input.title,
    input.intro !== undefined ? `\n${richText(input.intro)}` : '',
    ...blocks.map(block => `\n${blockText(block)}`),
    '\n--',
    richText(footer.reason),
    ...footerLinks.map(link => `${link.label}: ${link.href}`),
  ]
    .filter(line => line !== '')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')

  return { html, text }
}
