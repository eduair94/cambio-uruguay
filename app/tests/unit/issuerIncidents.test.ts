import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getComparativaFamily } from '../../utils/comparativas'
import { rankIssuers } from '../../utils/cardSecurity'
import { NO_PAYSLIP_PREPAIDS, NO_PAYSLIP_PROFILES } from '../../utils/cardsNoPayslip'
import { DEBIT_CARDS, computeOverall, rankedCards } from '../../utils/debitCards'
import { getDebitCardPage } from '../../utils/debitCardPages'
import {
  INCIDENT_SCORE_CAP,
  ISSUER_INCIDENTS,
  activeIncident,
  scoreWithIncident,
  sinkIncidents,
  withIncident,
  type IssuerIncident,
} from '../../utils/issuerIncidents'
import { LENDER_TIERLIST, LOAN_DIM_IDS, rankLenders } from '../../utils/loanTierlist'
import { MONEY_APPS, moneyAppsByCategory } from '../../utils/moneyApps'
import { rankingTierForScore } from '../../utils/rankingTiers'
import { usefulAppsGroup, usefulAppsSort } from '../../utils/usefulApps'
import { USEFUL_APPS } from '../../utils/usefulAppsCatalog'

const APP = join(__dirname, '..', '..')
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
    expect(scoreWithIncident('x', 65, open)).toBe(INCIDENT_SCORE_CAP)
    expect(scoreWithIncident('x', 12, open)).toBe(12)
    expect(scoreWithIncident('y', 65, open)).toBe(65)
    expect(rankingTierForScore(INCIDENT_SCORE_CAP)).toBe('F')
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
    expect(open.verdict).not.toBe('v')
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

    it('préstamos: último con cualquier prioridad que elija el lector', () => {
      if (!LENDER_TIERLIST.some(l => l.id === id)) return
      expect(last(rankLenders()).entity.id).toBe(id)
      for (const dim of LOAN_DIM_IDS) expect(last(rankLenders([dim])).entity.id, dim).toBe(id)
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
    'pages/mejores-prestamos-uruguay.vue',
    'pages/prestamos-uruguay.vue',
    'pages/clonacion-de-tarjetas-uruguay.vue',
    'pages/tarjetas-sin-recibo-de-sueldo-uruguay.vue',
    'pages/apps-economia-uruguay.vue',
    'components/usefulApps/UsefulAppsCard.vue',
  ]) {
    expect(existsSync(join(APP, file)), file).toBe(true)
    expect(readFileSync(join(APP, file), 'utf8'), file).toContain('<IssuerIncidentAlert')
  }
})
