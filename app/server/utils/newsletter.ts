// Newsletter domain logic. Pure helpers (email validation, tokens, HTML email
// builder) are unit-tested; `buildDigestData` fetches live data (not unit-tested).
import { randomBytes } from 'node:crypto'
import { fetchNews } from './news'
import { sanitizeAi } from './ai'
import { aiMarkdownToEmailHtml, cleanAiCommentary } from '../../utils/newsletterIssue'
import { escapeEmailHtml, renderEmail, type EmailBlock } from '../../utils/emailTemplate'
import { rentalSurveyUrl } from '../../utils/rentalFeedback'
import { isExtraLocale } from '../../utils/locales'
import { offMarketSide } from '../../utils/marketOutlier'
import { newsletterRecommendation } from './newsletterRecommendation'
import { AD_FREE_MONTHS, AD_FREE_PLAN_MIN, formatAdFreeAmount } from '../../utils/adFree'

export type NewsletterLang = 'es' | 'en' | 'pt'

export function normalizeEmail(raw: string): string {
  return (raw || '').trim().toLowerCase()
}

// Pragmatic email check: one @, a dotted domain, no whitespace. Not RFC-perfect
// (deliberately) — real validation is the double opt-in.
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/.test(email)
}

export function newToken(): string {
  return randomBytes(24).toString('hex') // 48 hex chars
}

export function normalizeNewsletterLang(x?: string): NewsletterLang {
  const base = (x || '').slice(0, 2).toLowerCase()
  if (base === 'en' || base === 'pt') return base
  // The issue is written in es/en/pt; a reader who subscribed from /fr or /ja gets English.
  return isExtraLocale(base) || isExtraLocale((x || '').toLowerCase()) ? 'en' : 'es'
}

// ---- Digest data ------------------------------------------------------------

export interface DigestCurrency {
  code: string
  bestSellRate: number
  changePct: number // day-over-day, best sell side
  bestBuyHouse: string
}
export interface DigestNews {
  title: string
  link: string
  source: string
}
export interface DigestData {
  date: string
  currencies: DigestCurrency[]
  news: DigestNews[]
  ai: string
}

// Telegram (Markdown) rendering of the daily digest — same content as the email,
// for users who opted into Telegram delivery. Deterministic comma decimals (es).
const TG_HEAD: Record<NewsletterLang, string> = {
  es: '📊 *Resumen del dólar* — ',
  en: '📊 *Daily dollar digest* — ',
  pt: '📊 *Resumo do dólar* — ',
}
const TG_NEWS: Record<NewsletterLang, string> = {
  es: '📰 *Noticias*',
  en: '📰 *News*',
  pt: '📰 *Notícias*',
}

function fmtRate(n: number): string {
  return n.toFixed(2).replace('.', ',')
}

export function buildDailyTelegram(data: DigestData, lang: NewsletterLang): string {
  const lines: string[] = [TG_HEAD[lang] + data.date, '']
  for (const c of data.currencies) {
    const arrow = c.changePct > 0 ? '🔺' : c.changePct < 0 ? '🔻' : '▪️'
    const pct = `${c.changePct >= 0 ? '+' : ''}${c.changePct.toFixed(2)}%`
    lines.push(`${arrow} *${c.code}* $ ${fmtRate(c.bestSellRate)} (${pct}) · ${c.bestBuyHouse}`)
  }
  if (data.ai) lines.push('', data.ai)
  if (data.news?.length) {
    lines.push('', TG_NEWS[lang])
    for (const n of data.news.slice(0, 3)) lines.push(`• [${n.title}](${n.link}) — _${n.source}_`)
  }
  const rec = newsletterRecommendation(data.date, lang)
  if (rec) lines.push('', `${rec.label}: [${rec.name}](${rec.url}), ${rec.text}`)
  lines.push('', 'https://cambio-uruguay.com/newsletter')
  return lines.join('\n')
}

const REPORT_CURRENCIES = ['USD', 'EUR', 'ARS', 'BRL']

interface RateRow {
  code: string
  type?: string
  origin: string
  buy: number
  sell: number
  date?: string
}

/**
 * The day's best sell (lowest) and best buy (highest) among one currency's retail boards, without
 * the prices the rest of the site refuses to crown (`utils/marketOutlier.ts`: one side at a time,
 * with the band of each currency — the same rule as /cotizacion, /pizarra and /casas-de-cambio).
 *
 * Without it a board frozen since July at $39,55 — the backend's staleness check marks it
 * `extreme: "min-sell"` — was "la mejor venta" of 84 of the 87 archived issues (2026-08-15 to
 * 2026-11-07, measured 2026-11-09): their title, their description and the email. One side at a
 * time, because the narrow-spread casas buy well above a median the wide-spread majority keeps low
 * and are real; with each currency's band, because the real and the Argentine peso spread far
 * wider than the dollar (a 3 % band dropped 28 and 37 of their 39 boards on 2026-11-09). The
 * Argentine peso's band still drops tradelix's 0,15 buy against a 0,02 median, which the issue of
 * 2026-11-06 named "la mejor compra". A market too thin to judge flags nothing.
 */
export function bestDigestQuotes<T extends { buy: number; sell: number }>(
  code: string,
  rows: readonly T[]
): { bestSell: T; bestBuy: T } | null {
  if (!rows.length) return null
  const sellOff = offMarketSide(rows, code, 'sell')
  const buyOff = offMarketSide(rows, code, 'buy')
  const sellers = rows.filter(row => !sellOff(row))
  const buyers = rows.filter(row => !buyOff(row))
  return {
    bestSell: (sellers.length ? sellers : rows).reduce((a, b) => (b.sell < a.sell ? b : a)),
    bestBuy: (buyers.length ? buyers : rows).reduce((a, b) => (b.buy > a.buy ? b : a)),
  }
}

function dayOverDayPct(evolution: Array<{ date: string; sell?: number }>): number {
  const byDay = new Map<string, number>()
  for (const p of evolution) {
    if (typeof p.sell === 'number' && Number.isFinite(p.sell))
      byDay.set(p.date.slice(0, 10), p.sell)
  }
  const days = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  if (days.length < 2) return 0
  const latest = days[days.length - 1]![1]
  const prev = days[days.length - 2]![1]
  return prev ? ((latest - prev) / prev) * 100 : 0
}

/** Build the daily digest from the public API + AI + news. Not unit-tested. */
export async function buildDigestData(lang: NewsletterLang): Promise<DigestData> {
  const cfg = useRuntimeConfig()
  const apiBase = (cfg.public as { apiBase: string }).apiBase

  const [rates, local] = await Promise.all([
    $fetch<RateRow[]>('/', { baseURL: apiBase }).catch(() => [] as RateRow[]),
    $fetch<Record<string, { name?: string }>>('/localData', { baseURL: apiBase }).catch(() => ({})),
  ])

  const houseName = (origin: string) => local[origin]?.name ?? origin
  const isRetail = (r: RateRow) => r.origin !== 'bcu' && !r.type && r.buy > 0 && r.sell > 0

  const currencies: DigestCurrency[] = []
  let date = new Date().toISOString().slice(0, 10)

  for (const code of REPORT_CURRENCIES) {
    const best = bestDigestQuotes(
      code,
      rates.filter(r => r.code === code && isRetail(r))
    )
    if (!best) continue
    const { bestSell, bestBuy } = best
    if (bestSell.date) date = bestSell.date.slice(0, 10)
    let changePct: number
    try {
      const evo = await $fetch<{ evolution?: Array<{ date: string; sell?: number }> }>(
        `/evolution/${encodeURIComponent(bestSell.origin)}/${code}`,
        { baseURL: apiBase, query: { period: 1 } }
      )
      changePct = dayOverDayPct(evo?.evolution ?? [])
    } catch {
      changePct = 0
    }
    currencies.push({
      code,
      bestSellRate: bestSell.sell,
      changePct,
      bestBuyHouse: houseName(bestBuy.origin),
    })
  }

  let ai: string
  try {
    const r = await $fetch<{ insight?: string }>('/ai/insights', {
      baseURL: apiBase,
      method: 'POST',
      // `language`, not `lang`: the backend destructures `language` from the
      // body (index.ts, POST /ai/insights) and falls back to Spanish for
      // anything it does not recognise. Sending `lang` meant the field was
      // always undefined, so every English and Portuguese subscriber has been
      // getting a Spanish AI paragraph inside an otherwise translated email.
      body: { type: 'market_summary', language: lang },
    })
    // `sanitizeAi` removes provider leakage and LaTeX; `cleanAiCommentary`
    // removes the "¡Claro! Aquí tienes…:" opener the model addresses to the
    // prompt. Applied once here so the email, the Telegram digest and the
    // archived issue all carry the same cleaned text.
    ai = cleanAiCommentary(sanitizeAi(r?.insight ?? ''))
  } catch {
    ai = ''
  }

  let news: DigestNews[]
  try {
    news = (await fetchNews(5)).map(n => ({ title: n.title, link: n.link, source: n.source }))
  } catch {
    news = []
  }

  return { date, currencies, news, ai }
}

// ---- Email HTML builder (pure) ---------------------------------------------

interface EmailLabels {
  subject: (date: string) => string
  preheader: string
  rate: string
  change: string
  bestBuy: string
  news: string
  footer: string
  unsubscribe: string
  why: string
}

const LABELS: Record<NewsletterLang, EmailLabels> = {
  es: {
    subject: d => `Resumen del dólar en Uruguay — ${d}`,
    preheader: 'Cotizaciones, tendencia y noticias del día.',
    rate: 'Mejor venta',
    change: 'Variación',
    bestBuy: 'Mejor compra',
    news: 'Noticias',
    footer: 'Recibís este correo porque te suscribiste en cambio-uruguay.com.',
    unsubscribe: 'Cancelar suscripción',
    why: 'Cotización del dólar en Uruguay, actualizada cada 10 minutos.',
  },
  en: {
    subject: d => `Uruguay dollar daily — ${d}`,
    preheader: "Today's rates, trend and news.",
    rate: 'Best sell',
    change: 'Change',
    bestBuy: 'Best buy',
    news: 'News',
    footer: 'You receive this because you subscribed at cambio-uruguay.com.',
    unsubscribe: 'Unsubscribe',
    why: "Uruguay's dollar exchange rate, updated every 10 minutes.",
  },
  pt: {
    subject: d => `Resumo do dólar no Uruguai — ${d}`,
    preheader: 'Cotações, tendência e notícias do dia.',
    rate: 'Melhor venda',
    change: 'Variação',
    bestBuy: 'Melhor compra',
    news: 'Notícias',
    footer: 'Você recebe este e-mail porque se inscreveu em cambio-uruguay.com.',
    unsubscribe: 'Cancelar inscrição',
    why: 'Cotação do dólar no Uruguai, atualizada a cada 10 minutos.',
  },
}

const INTL: Record<NewsletterLang, string> = { es: 'es-UY', en: 'en-US', pt: 'pt-BR' }

function fmtUYU(n: number, lang: NewsletterLang): string {
  return new Intl.NumberFormat(INTL[lang], {
    style: 'currency',
    currency: 'UYU',
    minimumFractionDigits: 2,
  }).format(n)
}
function fmtPct(n: number): string {
  const sign = n > 0 ? '+' : n < 0 ? '-' : ''
  return `${sign}${new Intl.NumberFormat('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n))}%`
}

export interface BuiltEmail {
  subject: string
  html: string
  text: string
}

// Only editorial links in the daily email carry attribution. Confirmation and
// unsubscribe links bypass this helper; external publishers keep their own URLs.
function dailyEmailLink(href: string, issueDate: string): string {
  try {
    const url = new URL(href, 'https://cambio-uruguay.com')
    if (
      !['https://cambio-uruguay.com', 'https://www.cambio-uruguay.com'].includes(url.origin) ||
      url.pathname === '/api' ||
      url.pathname.startsWith('/api/')
    )
      return href

    url.searchParams.set('utm_source', 'newsletter')
    url.searchParams.set('utm_medium', 'email')
    url.searchParams.set('utm_campaign', 'dolar_diario')
    url.searchParams.set('utm_content', issueDate)
    return url.toString()
  } catch {
    return href
  }
}
/** Pure: render the localized daily email. */
export function buildDailyEmail(
  data: DigestData,
  lang: NewsletterLang,
  unsubUrl: string
): BuiltEmail {
  const L = LABELS[lang] ?? LABELS.es
  const site = dailyEmailLink('https://cambio-uruguay.com', data.date)
  // The rentals survey is in Spanish, so only the Spanish issue asks for it.
  const survey =
    lang === 'es'
      ? dailyEmailLink(rentalSurveyUrl('https://cambio-uruguay.com', 'newsletter'), data.date)
      : ''
  const news = data.news.map(n => ({ ...n, link: dailyEmailLink(n.link, data.date) }))
  // A site we recommend (`newsletterRecommendation.ts`): its own URL, no attribution of ours.
  const rec = newsletterRecommendation(data.date, lang)

  const blocks: EmailBlock[] = [
    {
      type: 'table',
      head: ['', L.rate, L.change, L.bestBuy],
      align: ['left', 'right', 'right', 'left'],
      rows: data.currencies.map(c => {
        const arrow = c.changePct > 0 ? '🔺' : c.changePct < 0 ? '🔻' : '▪️'
        return [
          c.code,
          fmtUYU(c.bestSellRate, lang),
          `${arrow} ${fmtPct(c.changePct)}`,
          c.bestBuyHouse,
        ]
      }),
    },
  ]
  // The commentary comes back as Markdown (`## Sección`, `**dato**`, `- ítem`).
  // Escaping it wholesale and only turning newlines into <br> shipped those
  // markers to subscribers as literal punctuation; `aiMarkdownToEmailHtml`
  // renders the handful of constructs the commentary actually uses, and still
  // escapes every character of model output before it reaches the markup.
  const aiHtml = data.ai ? aiMarkdownToEmailHtml(data.ai, escapeEmailHtml) : ''
  if (aiHtml) blocks.push({ type: 'html', html: aiHtml, text: data.ai })
  if (news.length) {
    blocks.push(
      { type: 'heading', text: `📰 ${L.news}` },
      {
        type: 'list',
        items: news.map(n => [{ text: n.title, href: n.link }, ` — ${n.source}`]),
      }
    )
  }
  if (rec) {
    blocks.push({
      type: 'paragraph',
      tone: 'callout',
      content: [
        { text: `${rec.label}:`, strong: true },
        ' ',
        { text: rec.name, href: rec.url, strong: true },
        `, ${rec.text}`,
      ],
    })
  }
  blocks.push({ type: 'button', href: site, label: 'cambio-uruguay.com' })
  if (survey) {
    blocks.push({
      type: 'paragraph',
      tone: 'muted',
      content: [
        '¿Buscás alquiler? ',
        { text: 'Ayudanos a mejorar el buscador en un minuto', href: survey },
      ],
    })
  }
  // How to support the site: part of the issue because the signup form says so before anyone
  // subscribes («incluye, de vez en cuando, cómo apoyar el sitio»; docs/app/USUARIOS_Y_APORTES.md).
  // One quiet line, Spanish only (the offer page is in Spanish), with the real minimum price.
  if (lang === 'es') {
    blocks.push({
      type: 'paragraph',
      tone: 'muted',
      content: [
        'Cambio Uruguay es gratis y lo sostienen los anuncios y quienes aportan. ',
        {
          text: `Leelo sin anuncios desde ${formatAdFreeAmount(AD_FREE_PLAN_MIN.lector.UYU, 'UYU')} por ${AD_FREE_MONTHS} meses`,
          href: dailyEmailLink('https://cambio-uruguay.com/cuenta/sin-publicidad', data.date),
        },
        '.',
      ],
    })
  }

  const { html, text } = renderEmail({
    lang,
    preheader: L.preheader,
    title: `📊 ${L.subject(data.date)}`,
    tagline: L.why,
    blocks,
    footer: { reason: L.footer, unsubscribe: { href: unsubUrl, label: L.unsubscribe } },
  })
  return { subject: L.subject(data.date), html, text }
}

// ---- Confirmation (double opt-in) email (pure) ------------------------------

const CONFIRM_COPY: Record<
  NewsletterLang,
  { subject: string; heading: string; body: string; cta: string; ignore: string; marketing: string }
> = {
  es: {
    subject: 'Confirmá tu suscripción — Cambio Uruguay',
    heading: 'Confirmá tu suscripción',
    body: 'Hacé clic en el botón para empezar a recibir el resumen diario del dólar en Uruguay.',
    cta: 'Confirmar suscripción',
    ignore: 'Si no fuiste vos, ignorá este correo.',
    marketing:
      'También pediste recibir novedades y promociones de Cambio Uruguay (como mucho dos por mes). El mismo botón confirma las dos cosas; cada correo trae su baja en un clic.',
  },
  en: {
    subject: 'Confirm your subscription — Cambio Uruguay',
    heading: 'Confirm your subscription',
    body: 'Click the button to start receiving the daily Uruguay dollar summary.',
    cta: 'Confirm subscription',
    ignore: "If this wasn't you, just ignore this email.",
    marketing:
      'You also asked to receive Cambio Uruguay news and offers (at most two a month). The same button confirms both; every email has a one-click unsubscribe.',
  },
  pt: {
    subject: 'Confirme sua inscrição — Cambio Uruguay',
    heading: 'Confirme sua inscrição',
    body: 'Clique no botão para começar a receber o resumo diário do dólar no Uruguai.',
    cta: 'Confirmar inscrição',
    ignore: 'Se não foi você, ignore este e-mail.',
    marketing:
      'Você também pediu para receber novidades e promoções do Cambio Uruguay (no máximo duas por mês). O mesmo botão confirma as duas coisas; cada e-mail tem cancelamento com um clique.',
  },
}

/** Pure: render the double-opt-in confirmation email. */
export function buildConfirmEmail(
  lang: NewsletterLang,
  confirmUrl: string,
  opts: { marketing?: boolean } = {}
): BuiltEmail {
  const C = CONFIRM_COPY[lang] ?? CONFIRM_COPY.es
  const { html, text } = renderEmail({
    lang,
    preheader: C.body,
    title: C.heading,
    intro: C.body,
    // The box ticked on the form waits for this link (server/utils/marketingConsent.ts): say so.
    ...(opts.marketing ? { blocks: [{ type: 'paragraph' as const, content: C.marketing }] } : {}),
    cta: { href: confirmUrl, label: C.cta },
    footer: { reason: C.ignore },
  })
  return { subject: C.subject, html, text }
}
