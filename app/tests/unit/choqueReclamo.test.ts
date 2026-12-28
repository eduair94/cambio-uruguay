// El reclamo por un choque: cada fila y cada paso cita una fuente oficial, los dos plazos no se
// mezclan.
import { describe, expect, it } from 'vitest'

import {
  CHOQUE_MYTHS,
  CHOQUE_PAYERS,
  CHOQUE_SOURCES,
  CHOQUE_STEPS,
} from '../../utils/choqueReclamo'
import { SOA_DEADLINES, SOA_FAQ } from '../../utils/soa'

const OFFICIAL = /^https:\/\/(www\.impo\.com\.uy|(www|serviciospublicos)\.bse\.com\.uy)\//

describe('el reclamo por un choque', () => {
  it('cita sólo fuentes oficiales', () => {
    const urls = [
      ...CHOQUE_PAYERS.map(payer => payer.url),
      ...CHOQUE_STEPS.flatMap(step => (step.link ? [step.link.url] : [])),
      ...CHOQUE_SOURCES.map(source => source.url),
    ]
    expect(urls.length).toBeGreaterThan(10)
    for (const url of urls) expect(url).toMatch(OFFICIAL)
  })

  it('no repite fuentes', () => {
    const urls = CHOQUE_SOURCES.map(source => source.url)
    expect(new Set(urls).size).toBe(urls.length)
  })

  it('separa los dos años contra la aseguradora de los cuatro contra el responsable', () => {
    expect(SOA_DEADLINES.find(item => item.id === 'prescripcion')?.deadline).toBe('2 años')
    expect(CHOQUE_STEPS.at(-1)?.text).toContain('cuatro años')
    const faq = SOA_FAQ.find(item => item.question.startsWith('¿Cuánto tiempo tengo'))
    expect(faq?.answer).toMatch(/aseguradora, por el SOA, dos años.*responsable.*cuatro años/s)
  })

  it('no promete una demanda directa contra la aseguradora por el arreglo', () => {
    expect(CHOQUE_MYTHS.join(' ')).toContain('art. 75')
  })
})
