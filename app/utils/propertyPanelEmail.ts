// The email of every Monday for whoever follows homes in the panel (server/tasks/panel/weekly.ts).
import { renderEmail, type EmailBlock } from './emailTemplate'
import { formatNumber } from './format'
import { signedPct } from './propertyEstimate'
import {
  panelPlace,
  panelPrice,
  panelSize,
  panelWeeks,
  panelZoneKind,
  propertyPanelReportPath,
  PROPERTY_PANEL_PATH,
  type PanelHome,
  type PanelWeek,
} from './propertyPanel'
import type { TransactionalEmail } from './transactionalEmails'

const n = (value: number): string => formatNumber(value, 0)
const homes = (count: number): string => (count === 1 ? '1 propiedad' : `${n(count)} propiedades`)
const about = (home: PanelHome): string =>
  [panelPlace(home), panelSize(home)].filter(Boolean).join(' · ')

function cards(list: readonly PanelHome[], site: string, line: (home: PanelHome) => string) {
  return {
    type: 'cards' as const,
    items: list.map(home => ({
      title: home.title,
      lines: [about(home), line(home)],
      link: { href: `${site}${propertyPanelReportPath(home.id)}`, label: 'Ver su informe' },
    })),
  }
}
const more = (total: number, shown: number): EmailBlock[] =>
  total > shown
    ? [{ type: 'paragraph', tone: 'muted', content: `Y ${homes(total - shown)} más en tu panel.` }]
    : []

export function panelWeeklyEmail(
  week: PanelWeek,
  links: { site: string; unsubscribe: string }
): TransactionalEmail {
  const { summary, changed, changedTotal, stuck, stuckTotal, zones } = week
  const panel = `${links.site}${PROPERTY_PANEL_PATH}`
  const subject = summary.above
    ? `Tu panel: ${homes(summary.above)} por encima de lo estimado`
    : `Tu panel: ${homes(summary.homes)} esta semana`
  const blocks: EmailBlock[] = [
    {
      type: 'facts',
      rows: [
        ['Por encima de lo estimado', n(summary.above)],
        ['En precio', n(summary.price)],
        ['Por debajo de lo estimado', n(summary.below)],
        ['Llevan más que su zona', n(summary.late)],
      ],
    },
  ]
  if (stuck.length) {
    blocks.push(
      { type: 'heading', text: 'Piden más que las parecidas y tardan más que su zona' },
      cards(
        stuck,
        links.site,
        home =>
          `Pide ${panelPrice(home.price)} (${signedPct(home.estimate!.gapPct)} contra las parecidas)` +
          (home.days === null ? '' : `. Semanas publicada: ${panelWeeks(home.days)}`)
      ),
      ...more(stuckTotal, stuck.length)
    )
  }
  if (changed.length) {
    blocks.push(
      { type: 'heading', text: 'Cambiaron de precio en siete días' },
      cards(
        changed,
        links.site,
        home =>
          `${home.lastPct! < 0 ? 'Bajó' : 'Subió'} ${n(Math.abs(home.lastPct!))} %: pide ${panelPrice(home.price)}`
      ),
      ...more(changedTotal, changed.length)
    )
  }
  if (zones.length) {
    blocks.push(
      { type: 'heading', text: 'Tus zonas en siete días' },
      {
        type: 'table',
        head: ['Zona', 'Entraron', 'Bajaron el precio'],
        rows: zones.map(({ zone, entered, lowered }) => [
          `${panelPlace(zone)} · ${panelZoneKind(zone.id)}`,
          n(entered),
          n(lowered),
        ]),
        align: ['left', 'right', 'right'],
      }
    )
  }
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: `Seguís ${homes(summary.homes)}. En precio: ${n(summary.price)}. Por debajo: ${n(summary.below)}.`,
    title: 'Tus propiedades esta semana',
    intro: [
      'Seguís ',
      { text: homes(summary.homes), strong: true },
      '. Comparamos lo que piden con los avisos parecidos: no es una tasación.',
    ],
    blocks,
    cta: { href: panel, label: 'Abrir mi panel' },
    footer: {
      reason: 'Recibís este correo porque activaste el resumen semanal en tu panel inmobiliario.',
      manage: { href: panel, label: 'Mi panel' },
      unsubscribe: { href: links.unsubscribe, label: 'Dejar de recibirlo' },
    },
  })
  return { subject, html, text }
}
