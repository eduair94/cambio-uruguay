// Módulo PURO (sin Vue/Nuxt/Nitro): lo importan las rutas `server/routes/feeds/*` y los tests.
//
// Cómo se arma cada ítem de los feeds públicos a partir de sus datos. Qué feeds hay vive en
// `utils/publicFeeds.ts`; el formato XML, en `utils/rss.ts`. Ver docs/app/RSS_FEEDS.md.
//
// La regla que importa acá es el `guid`: un lector decide "esto es nuevo" por él, así que sale de
// lo que no cambia nunca (la URL del día, del mes o del slug) y no de un texto que se corrige.

import { NOTA_TOPICS, notaPath, type Nota } from './actualidad'
import { BLOG_CATEGORY_META, type BlogPost, type BlogPostSummary } from './blog'
import {
  formatIssueDate,
  formatIssuePct,
  formatIssueRate,
  type NewsletterIssue,
} from './newsletterIssue'
import { reportMonthLabel, reportPath, reportTitle, type MarketTrendReport } from './marketTrends'
import { CHANGE_KIND_LABELS, type SiteChange } from './siteChangelog'
import { feedAbsoluteUrl as abs } from './publicFeeds'
import { escapeXml, type RssItem } from './rss'
import { plainRichText } from './richText'

// ── Fechas ───────────────────────────────────────────────────────────────────────────────────

/**
 * Un `YYYY-MM-DD` de Montevideo como instante: el mediodía de ese día en Uruguay (UTC−3, sin
 * horario de verano desde 2015). Sólo para un ítem que no trae su propia marca de tiempo: el
 * mediodía evita que un lector lo corra al día anterior o al siguiente según su huso.
 */
export function montevideoNoon(date: string): Date {
  return new Date(`${date}T15:00:00.000Z`)
}

/** La marca de tiempo del ítem si es válida; si no, el mediodía de su día. */
function itemDate(iso: string | undefined, day: string): Date {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isFinite(t) ? new Date(t) : montevideoNoon(day)
}

// ── Armadores de ítems, uno por feed ─────────────────────────────────────────────────────────

/**
 * Blog: un ítem por artículo, `guid` = la URL (el slug `<fecha>-<categoría>` no cambia nunca).
 * `renderBody` convierte el Markdown en HTML saneado; lo pasa la ruta, que es la que tiene
 * `marked` y DOMPurify a mano. Sin él, el ítem lleva sólo el resumen.
 */
export function blogFeedItems(
  posts: ReadonlyArray<BlogPostSummary & Partial<Pick<BlogPost, 'body'>>>,
  renderBody?: (markdown: string) => string
): RssItem[] {
  return posts.map(post => {
    const link = abs(`/blog/${post.slug}`)
    const label = BLOG_CATEGORY_META[post.category]?.label
    return {
      title: post.title,
      link,
      guid: link,
      guidIsPermaLink: true,
      pubDate: itemDate(post.createdAt, post.date),
      description: post.summary,
      ...(renderBody && post.body ? { contentHtml: renderBody(post.body) } : {}),
      ...(label ? { categories: [label] } : {}),
    }
  })
}

/** Actualidad: un ítem por nota, `guid` = la URL. Una corrección no la vuelve a anunciar. */
export function notaFeedItems(
  notas: readonly Pick<Nota, 'slug' | 'topic' | 'h1' | 'lead' | 'description' | 'publishedAt'>[]
): RssItem[] {
  return notas.map(nota => {
    const link = abs(notaPath(nota.slug))
    return {
      title: nota.h1,
      link,
      guid: link,
      guidIsPermaLink: true,
      pubDate: new Date(nota.publishedAt),
      description: nota.description,
      contentHtml: `<p>${escapeXml(plainRichText(nota.lead))}</p>\n<p><a href="${escapeXml(link)}">Leer la nota completa</a></p>`,
      categories: [NOTA_TOPICS[nota.topic].label],
    }
  })
}

const CURRENCY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  USD: 'Dólar',
  EUR: 'Euro',
  BRL: 'Real',
  ARS: 'Peso argentino',
})

/**
 * Newsletter: un ítem por edición diaria, `guid` = la URL de la edición. El cuerpo es la tabla de
 * cotizaciones de ese día (armada de los datos, nunca del texto de la IA) y los titulares.
 */
export function newsletterFeedItems(
  issues: readonly Pick<
    NewsletterIssue,
    'date' | 'title' | 'summary' | 'currencies' | 'news' | 'createdAt'
  >[]
): RssItem[] {
  return issues.map(issue => {
    const link = abs(`/newsletter/${issue.date}`)
    const rows = issue.currencies
      .filter(c => Number.isFinite(c.bestSellRate) && c.bestSellRate > 0)
      .map(
        c =>
          `<tr><td>${escapeXml(CURRENCY_NAMES[c.code] ?? c.code)}</td>` +
          `<td>$${escapeXml(formatIssueRate(c.bestSellRate))}</td>` +
          `<td>${escapeXml(formatIssuePct(c.changePct))}</td>` +
          `<td>${escapeXml(c.bestBuyHouse || '—')}</td></tr>`
      )
    const news = issue.news
      .filter(n => /^https?:\/\//.test(n.link))
      .slice(0, 8)
      .map(
        n =>
          `<li><a href="${escapeXml(n.link)}">${escapeXml(n.title)}</a>` +
          `${n.source ? ` (${escapeXml(n.source)})` : ''}</li>`
      )
    const html = [
      `<p>${escapeXml(issue.summary)}</p>`,
      ...(rows.length
        ? [
            `<table><thead><tr><th>Moneda</th><th>Mejor venta</th><th>Variación</th><th>Mejor compra</th></tr></thead><tbody>${rows.join('')}</tbody></table>`,
          ]
        : []),
      ...(news.length ? ['<h3>Titulares</h3>', `<ul>${news.join('')}</ul>`] : []),
      `<p><a href="${escapeXml(link)}">Ver la edición del ${escapeXml(formatIssueDate(issue.date))}</a></p>`,
    ].join('\n')
    return {
      title: issue.title,
      link,
      guid: link,
      guidIsPermaLink: true,
      pubDate: itemDate(issue.createdAt, issue.date),
      description: issue.summary,
      contentHtml: html,
      categories: ['Cotizaciones'],
    }
  })
}

/**
 * Termómetro: un ítem por informe mensual. Los informes se congelan al publicarse (se insertan
 * una vez y no se reescriben), así que el `guid` = la URL del mes no se repite nunca.
 */
export function termometroFeedItems(
  reports: readonly Pick<MarketTrendReport, 'month' | 'generatedAt' | 'dataAsOf' | 'headlines'>[]
): RssItem[] {
  return reports.map(report => {
    const link = abs(reportPath(report.month))
    const headlines = report.headlines.map(h => h.text.trim()).filter(Boolean)
    const description = headlines.length
      ? headlines.slice(0, 3).join(' ')
      : `El informe de ${reportMonthLabel(report.month)} del mercado uruguayo.`
    return {
      title: reportTitle(report.month),
      link,
      guid: link,
      guidIsPermaLink: true,
      pubDate: itemDate(report.generatedAt, report.dataAsOf || `${report.month}-01`),
      description,
      contentHtml: headlines.length
        ? `<ul>${headlines.map(h => `<li>${escapeXml(h)}</li>`).join('')}</ul>\n<p><a href="${escapeXml(link)}">Ver el informe completo</a></p>`
        : undefined,
      categories: ['Termómetro del mercado'],
    }
  })
}

/** Una clave estable para una novedad, que no trae id propio: su fecha y su título normalizado. */
export function siteChangeKey(change: Pick<SiteChange, 'date' | 'title'>): string {
  const slug = change.title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return `${change.date}-${slug}`
}

/**
 * Novedades: un ítem por cambio del registro. El enlace es la página que cambió cuando el cambio
 * la nombra (`to`), y si no la página de novedades. El `guid` NO es una URL: dos cambios pueden
 * apuntar a la misma página, así que es la fecha más el título.
 */
export function siteChangeFeedItems(changes: readonly SiteChange[]): RssItem[] {
  return changes.map(change => ({
    title: `${CHANGE_KIND_LABELS[change.kind]}: ${change.title}`,
    link: abs(change.to ?? '/novedades'),
    guid: `cambio-uruguay-novedad-${siteChangeKey(change)}`,
    guidIsPermaLink: false,
    pubDate: montevideoNoon(change.date),
    description: change.body,
    categories: [CHANGE_KIND_LABELS[change.kind]],
  }))
}
