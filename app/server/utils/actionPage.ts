// The small HTML page behind a link in an email: «confirmá tu alerta», «dejar de recibir estos
// correos». It is served by an API route, outside Nuxt, so it cannot use the site's layout; this is
// the one frame all of them share, so a reader who taps the link lands on something that looks like
// the site that wrote to them (DESIGN.md palette, the same colours as utils/emailTemplate.ts, light
// and dark) instead of a bare page.
//
// The contract every caller keeps: the GET shows a question and only the POST acts. Mail scanners
// follow links, and a link that acted by itself would unsubscribe (or confirm) whoever a scanner
// read. No scripts: the address carries a token.
import { EMAIL_COLORS as C, escapeEmailHtml as esc } from '../../utils/emailTemplate'

export interface ActionPage {
  lang: string
  title: string
  body: string
  /** The one button that acts, posted to `action` (already carrying its token). */
  form?: { action: string; label: string } | null
  /** Where to go from here: the home, the account, the page the list belongs to. */
  link: { href: string; label: string }
}

const STYLE = [
  `html{color-scheme:light dark;font-family:'Open Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:${C.canvas};color:${C.ink}}`,
  'body{margin:0;padding:24px 16px}',
  `main{max-width:560px;margin:8vh auto;background:${C.surface};border:1px solid ${C.rule};border-radius:12px;padding:28px 24px}`,
  `.brand{display:inline-block;margin-bottom:20px;font-weight:800;font-size:1rem;letter-spacing:-.01em;color:${C.ink};text-decoration:none}`,
  'h1{font-size:1.5rem;line-height:1.25;margin:0 0 12px;font-weight:800;letter-spacing:-.01em}',
  `p{line-height:1.6;margin:0;color:${C.muted}}`,
  'form{margin:24px 0 8px}',
  `button{min-height:48px;padding:12px 22px;border:0;border-radius:8px;cursor:pointer;font:inherit;font-weight:700;background:${C.action};color:#fff}`,
  `button:focus-visible,a:focus-visible{outline:3px solid ${C.link};outline-offset:2px}`,
  `.next{display:inline-flex;align-items:center;min-height:44px;margin-top:16px;color:${C.link};font-weight:600;text-decoration:none}`,
  '@media (prefers-color-scheme:dark){',
  `html{background:${C.midnight};color:${C.darkInk}}`,
  `main{background:${C.navy};border-color:${C.darkRule}}`,
  `.brand{color:${C.darkInk}}p{color:${C.darkMuted}}.next{color:${C.darkLink}}`,
  '}',
].join('')

export function actionPageHtml(page: ActionPage): string {
  const lang = /^[a-z]{2}$/.test(page.lang) ? page.lang : 'es'
  const home = lang === 'es' ? '/' : `/${lang}`
  const form = page.form
    ? `<form method="post" action="${esc(page.form.action)}"><button type="submit">${esc(page.form.label)}</button></form>`
    : ''
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light dark"><title>${esc(page.title)} · Cambio Uruguay</title><style>${STYLE}</style></head><body><main><a class="brand" href="${home}">Cambio Uruguay</a><h1>${esc(page.title)}</h1><p>${esc(page.body)}</p>${form}<a class="next" href="${esc(page.link.href)}">${esc(page.link.label)}</a></main></body></html>`
}
