import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cardGuideSummaries } from '../../server/utils/cardGuides'
import {
  comparativaDescription,
  comparativaSummary,
  getComparativaFamily,
} from '../../utils/comparativas'
import { rankIssuers } from '../../utils/cardSecurity'
import { NO_PAYSLIP_PREPAIDS, NO_PAYSLIP_PROFILES } from '../../utils/cardsNoPayslip'
import { DEBIT_CARDS, computeOverall, rankedCards } from '../../utils/debitCards'
import { getDebitCardPage } from '../../utils/debitCardPages'
import {
  INCIDENT_SCORE_CAP,
  ISSUER_INCIDENTS,
  activeIncident,
  incidentCap,
  scoreWithIncident,
  sinkIncidents,
  whileOperating,
  withIncident,
  type IssuerIncident,
} from '../../utils/issuerIncidents'
import { LENDER_TIERLIST, LOAN_DIM_IDS, rankLenders } from '../../utils/loanTierlist'
import { MONEY_APPS, moneyAppsByCategory } from '../../utils/moneyApps'
import { rankingTierForScore } from '../../utils/rankingTiers'
import { usefulAppsGroup, usefulAppsSort } from '../../utils/usefulApps'
import { USEFUL_APPS } from '../../utils/usefulAppsCatalog'

const APP = join(__dirname, '..', '..')

it('la ficha y la tabla distinguen el desbloqueo por teléfono de los controles en la app', () => {
  const incident = ISSUER_INCIDENTS.find(i => i.issuerId === 'midinero')!
  const facts = JSON.parse(readFileSync(join(APP, 'server/data/moneyAppFacts.json'), 'utf8'))
  const faq = facts.find((entry: { id: string }) => entry.id === 'midinero').trouble
  const unlock = faq.find((entry: { q: string }) => entry.q.includes('desbloqueo'))
  expect(unlock.a).toContain('desactivaste la tarjeta desde la app')
  expect(unlock.quote).toContain('Si desactivaste tu tarjeta desde la app')
  if (incident.status !== 'open') return
  expect(incident.works.join(' ')).toMatch(/desbloqueo.*desactivaste.*app/)
  expect(incident.unconfirmedControls).toEqual(['aviso', 'bloqueoApp', 'limites'])
  const page = readFileSync(join(APP, 'pages/clonacion-de-tarjetas-uruguay.vue'), 'utf8')
  expect(page).toContain('sinConfirmar(item.issuer.id, id)')
  expect(page).toContain('sinConfirmar(selected.id, id)')
})
const last = <T>(items: readonly T[]): T => items[items.length - 1]!

const incidentFor = (issuerId: string, status: IssuerIncident['status']): IssuerIncident => ({
  ...ISSUER_INCIDENTS[0]!,
  issuerId,
  status,
})

describe('la regla', () => {
  it('sólo un incidente activo cambia algo: abierto o en observación, nunca cerrado', () => {
    for (const status of ['open', 'watch'] as const)
      expect(activeIncident('x', [incidentFor('x', status)])?.issuerId).toBe('x')
    expect(activeIncident('x', [incidentFor('x', 'closed')])).toBeUndefined()
    expect(activeIncident('otro', [incidentFor('x', 'open')])).toBeUndefined()
  })

  it('el tope baja un puntaje alto y nunca sube uno bajo', () => {
    const open = [incidentFor('x', 'open')]
    expect(scoreWithIncident('x', 65, INCIDENT_SCORE_CAP, open)).toBe(INCIDENT_SCORE_CAP)
    expect(scoreWithIncident('x', 12, INCIDENT_SCORE_CAP, open)).toBe(12)
    expect(scoreWithIncident('y', 65, INCIDENT_SCORE_CAP, open)).toBe(65)
    expect(rankingTierForScore(INCIDENT_SCORE_CAP)).toBe('F')
  })

  it('el techo de una lista no supera al peor de los que operan', () => {
    const open = [incidentFor('x', 'open')]
    const cap = (scores: Record<string, number>) =>
      incidentCap(
        Object.entries(scores),
        ([id]) => id,
        ([, score]) => score,
        open
      )
    expect(cap({ x: 5, a: 70, b: 13 })).toBe(13)
    expect(cap({ x: 90, a: 70, b: 60 })).toBe(INCIDENT_SCORE_CAP)
    expect(cap({ x: 90 })).toBe(INCIDENT_SCORE_CAP)
  })

  it('una recomendación se retira sola y vuelve sola', () => {
    expect(whileOperating('x', ' o X', '', [incidentFor('x', 'open')])).toBe('')
    expect(whileOperating('x', 'con X', 'sin X', [incidentFor('x', 'watch')])).toBe('sin X')
    expect(whileOperating('x', 'con X', 'sin X', [incidentFor('x', 'closed')])).toBe('con X')
  })

  it('manda al final sin tocar el orden de los demás', () => {
    const open = [incidentFor('b', 'open')]
    expect(sinkIncidents(['a', 'b', 'c', 'd'], id => id, open)).toEqual(['a', 'c', 'd', 'b'])
    expect(sinkIncidents(['a', 'b'], id => id, [incidentFor('b', 'closed')])).toEqual(['a', 'b'])
  })

  it('al cerrarse, la ficha vuelve a decir lo suyo', () => {
    const entry = { id: 'x', verdict: 'v', bestFor: 'b', cons: ['c'] }
    expect(withIncident(entry, [incidentFor('x', 'closed')])).toBe(entry)
    const open = withIncident(entry, [incidentFor('x', 'open')])
    expect(open.verdict.startsWith(ISSUER_INCIDENTS[0]!.verdict)).toBe(true)
    expect(open.verdict.endsWith(': v')).toBe(true)
    expect(last(open.cons)).toBe('c')
    expect(entry.cons).toEqual(['c'])
  })
})

describe('cada incidente cargado', () => {
  it.each(ISSUER_INCIDENTS.map(i => [i.issuerId, i] as const))('%s', (_id, incident) => {
    expect(incident.startedAt <= incident.updatedAt).toBe(true)
    expect(incident.works.length).toBeGreaterThan(0)
    expect(incident.down.length).toBeGreaterThan(0)
    // Una fuente oficial además de las que informan el caso, y ninguna red social.
    expect(new Set(incident.sources.map(s => new URL(s.url).hostname)).size).toBeGreaterThan(1)
    for (const s of incident.sources)
      expect(s.url).not.toMatch(/reddit|facebook|instagram|tiktok|x\.com|twitter/)
    expect(incident.notePath).toMatch(/^\/actualidad\/[a-z0-9-]+$/)
  })
})

// El orden publicado de cada ranking del sitio, para cualquier emisor con un incidente activo.
describe.each(ISSUER_INCIDENTS.filter(i => i.status !== 'closed').map(i => i.issuerId))(
  '%s va último en todos lados',
  id => {
    it('tarjetas de débito: último, topeado y con el puntaje de la rúbrica a la vista', () => {
      if (!DEBIT_CARDS.some(c => c.id === id)) return
      const card = last(rankedCards())
      expect(card.id).toBe(id)
      expect(card.rank).toBe(DEBIT_CARDS.length)
      expect(card.overall).toBeLessThanOrEqual(INCIDENT_SCORE_CAP)
      expect(card.rubricScore).toBe(computeOverall(card.scores))
      const page = getDebitCardPage(id)!
      expect(page.rank).toBe(page.of)
      expect(page.lead).toContain(activeIncident(id)!.verdict)
      expect(page.scoreSummary).toContain(String(card.rubricScore))
    })

    it('la comparativa usa el mismo puntaje que el ranking', () => {
      const entity = getComparativaFamily('tarjetas-de-debito')!.entities.find(e => e.id === id)
      if (entity) expect(entity.overall).toBeLessThanOrEqual(INCIDENT_SCORE_CAP)
    })

    it('la comparativa dice el incidente y no que perdió por puntos', () => {
      const { entities } = getComparativaFamily('tarjetas-de-debito')!
      const hit = entities.find(e => e.id === id)
      if (!hit) return
      for (const other of entities.filter(e => !activeIncident(e.id)))
        for (const [a, b] of [
          [hit, other],
          [other, hit],
        ] as const) {
          const pair = { family: 'tarjetas-de-debito' as const, slug: '', a, b }
          for (const text of [comparativaSummary(pair), comparativaDescription(pair)]) {
            expect(text).toContain(`Hoy conviene ${other.shortName}`)
            expect(text).toContain('incidente abierto')
            expect(text).not.toMatch(/[Gg]ana /)
          }
          expect(comparativaSummary(pair)).toContain(
            `${Math.round(hit.rubricScore!)} a ${hit.shortName}`
          )
        }
    })

    it('guías para sacar una tarjeta: última de su grupo y con el renglón del incidente', () => {
      const guides = cardGuideSummaries()
      const hit = guides.find(g => g.incident === activeIncident(id)!.short)
      if (hit) expect(last(guides.filter(g => g.kind === hit.kind)).slug).toBe(hit.slug)
    })

    it('préstamos: último con cualquier prioridad que elija el lector', () => {
      if (!LENDER_TIERLIST.some(l => l.id === id)) return
      expect(last(rankLenders()).entity.id).toBe(id)
      for (const dim of LOAN_DIM_IDS) {
        const ranked = rankLenders([dim])
        expect(last(ranked).entity.id, dim).toBe(id)
        expect(last(ranked).score, dim).toBe(Math.min(...ranked.map(r => r.score)))
      }
    })

    it('seguridad de la tarjeta', () => {
      if (rankIssuers().some(i => i.id === id)) expect(last(rankIssuers()).id).toBe(id)
    })

    it('directorios de apps: cierra su grupo', () => {
      for (const group of moneyAppsByCategory(MONEY_APPS))
        if (group.items.some(a => a.id === id)) expect(last(group.items).id).toBe(id)
      for (const group of usefulAppsGroup(usefulAppsSort(USEFUL_APPS, 'utiles')))
        if (group.apps.some(a => a.id === id)) expect(last(group.apps).id).toBe(id)
    })

    it('ningún perfil sin recibo de sueldo la recomienda', () => {
      const name = NO_PAYSLIP_PREPAIDS.find(p => p.id === id)?.name
      if (name) expect(JSON.stringify(NO_PAYSLIP_PROFILES)).not.toContain(name)
    })
  }
)

it('cada página que lista al emisor muestra el aviso', () => {
  for (const file of [
    'pages/tarjetas-de-debito-uruguay/index.vue',
    'pages/tarjetas-de-debito-uruguay/[tarjeta].vue',
    'pages/como-sacar-tarjeta/[tarjeta].vue',
    'pages/comparativas/[familia]/[par].vue',
    'pages/mejores-prestamos-uruguay.vue',
    'pages/prestamos-uruguay.vue',
    'pages/clonacion-de-tarjetas-uruguay.vue',
    'pages/tarjetas-sin-recibo-de-sueldo-uruguay.vue',
    'pages/apps-economia-uruguay/index.vue',
    'components/usefulApps/UsefulAppsCard.vue',
  ]) {
    expect(existsSync(join(APP, file)), file).toBe(true)
    expect(readFileSync(join(APP, file), 'utf8'), file).toContain('<IssuerIncidentAlert')
  }
})
