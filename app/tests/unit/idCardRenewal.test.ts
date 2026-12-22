import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ID_CARD_FEES, ID_CARD_PATH } from '../../utils/idCard'
import {
  BOOKING_CHANNELS,
  ID_CARD_RENEWAL_FAQ,
  ID_CARD_RENEWAL_PATH,
  ID_CARD_RENEWAL_RELATED,
  ID_CARD_RENEWAL_SOURCES,
  ID_CARD_RENEWAL_UNPUBLISHED,
  MONTEVIDEO_OFFICES,
  PICKUP_SENTENCE,
  RENEWAL_CASES,
  RENEWAL_STEPS,
  RINCON_DISCREPANCY,
  VALIDITY_BANDS,
} from '../../utils/idCardRenewal'
import { discrepancyProblems } from '../../utils/sourceDiscrepancy'

const PAGES = resolve(__dirname, '../../pages')
const OFFICIAL = /^https:\/\/(www\.)?(gub\.uy|impo\.com\.uy|bpmgob\.minterior\.gub\.uy)\//

/** Una ruta del sitio existe si hay página para ella, o si es una guía del catálogo. */
function pageExists(path: string): boolean {
  if (path.startsWith('/guias/')) return true
  const base = resolve(PAGES, '.' + path)
  return existsSync(base + '.vue') || existsSync(resolve(base, 'index.vue'))
}

describe('idCardRenewal', () => {
  it('la página existe y no pisa la de costo', () => {
    expect(ID_CARD_RENEWAL_PATH).toBe('/renovar-cedula-de-identidad-uruguay')
    expect(ID_CARD_RENEWAL_PATH).not.toBe(ID_CARD_PATH)
    expect(pageExists(ID_CARD_RENEWAL_PATH)).toBe(true)
  })

  it('toda fuente es oficial y dice qué respalda', () => {
    expect(ID_CARD_RENEWAL_SOURCES.length).toBeGreaterThanOrEqual(8)
    for (const s of ID_CARD_RENEWAL_SOURCES) {
      expect(s.url).toMatch(OFFICIAL)
      expect(s.label.length).toBeGreaterThan(30)
    }
    for (const c of BOOKING_CHANNELS) if (c.link) expect(c.link.href).toMatch(OFFICIAL)
    for (const c of RENEWAL_CASES) expect(c.fichaUrl).toMatch(OFFICIAL)
  })

  it('los importes en pesos salen todos del catálogo de idCard.ts', () => {
    const known = new Set(ID_CARD_FEES.map(f => f.arancel))
    const texts = [
      ...ID_CARD_RENEWAL_FAQ.map(f => f.answer),
      ...RENEWAL_STEPS.map(s => s.text),
      ...BOOKING_CHANNELS.flatMap(c => [c.how, c.pay ?? '']),
      ...RENEWAL_CASES.flatMap(c => [...c.groups.flatMap(g => g.items), c.note ?? '']),
    ]
    for (const text of texts) {
      for (const m of text.matchAll(/\$\s?([\d.]+)/g)) {
        expect(known.has(Number(m[1]!.replace(/\./g, '')))).toBe(true)
      }
    }
  })

  it('la pregunta del costo cita los importes vigentes', () => {
    const costo = ID_CARD_RENEWAL_FAQ.find(f => f.id === 'cedula-costo')!
    for (const key of ['renovacion-comun', 'renovacion-urgente', 'primera-comun']) {
      const fee = ID_CARD_FEES.find(f => f.key === key)!
      expect(costo.answer).toContain(`$\u00A0${fee.arancel}`)
    }
  })

  it('no afirma un plazo de entrega de la renovación', () => {
    expect(ID_CARD_RENEWAL_UNPUBLISHED.map(u => u.id)).toEqual(['plazo-renovacion', 'vencida'])
    const demora = ID_CARD_RENEWAL_FAQ.find(f => f.id === 'cedula-demora')!
    expect(demora.answer).toMatch(/renovación no publica plazo/)
    expect(PICKUP_SENTENCE).toMatch(/9 años/)
    expect(PICKUP_SENTENCE).toMatch(/10 años/)
  })

  it('la vigencia sigue los tramos de la Ley 14.762 y el Decreto 501/978', () => {
    expect(VALIDITY_BANDS.map(b => b.id)).toEqual(['menor-5', 'hasta-18', '18-a-68', 'desde-68'])
    for (const b of VALIDITY_BANDS) expect(b.source).toMatch(/Ley 14\.762|Decreto 501\/978/)
    expect(VALIDITY_BANDS.find(b => b.id === 'hasta-18')!.lasts).toMatch(/6 años/)
    expect(VALIDITY_BANDS.find(b => b.id === '18-a-68')!.lasts).toMatch(/10 años/)
    expect(VALIDITY_BANDS.find(b => b.id === 'desde-68')!.lasts).toMatch(/^Permanente/)
  })

  it('cubre los cinco casos y cada uno con papeles', () => {
    expect(RENEWAL_CASES.map(c => c.id)).toEqual([
      'renovacion',
      'primera-vez',
      'menores',
      'extravio',
      'extranjeros',
    ])
    for (const c of RENEWAL_CASES) {
      expect(c.groups.length).toBeGreaterThan(0)
      for (const g of c.groups) expect(g.items.length).toBeGreaterThan(0)
    }
  })

  it('los ids de las preguntas son únicos', () => {
    const ids = ID_CARD_RENEWAL_FAQ.map(f => f.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('todo enlace interno apunta a una página que existe', () => {
    const links = [
      ...ID_CARD_RENEWAL_RELATED.map(r => r.to),
      ...RENEWAL_CASES.flatMap(c => (c.related ?? []).map(r => r.to)),
    ]
    for (const to of links) expect(pageExists(to), to).toBe(true)
  })

  it('el aviso de la sede de Rincón muestra las dos versiones oficiales y cuál está en la tabla', () => {
    const office = MONTEVIDEO_OFFICES.find(o => o.id === RINCON_DISCREPANCY.officeId)
    expect(office).toBeDefined()
    expect(discrepancyProblems(RINCON_DISCREPANCY)).toEqual([])
    expect(RINCON_DISCREPANCY.versions).toHaveLength(2)
    for (const v of RINCON_DISCREPANCY.versions) expect(v.url).toMatch(OFFICIAL)
    const [list, home] = RINCON_DISCREPANCY.versions
    expect(list!.url).not.toBe(home!.url)
    expect(list!.says).not.toBe(home!.says)
    // La tabla sigue a la lista de oficinas: si una cambia, el aviso tiene que cambiar con ella.
    expect(list!.says).toContain(office!.address)
    expect(list!.says.toLowerCase()).toContain(office!.hours.toLowerCase())
    expect(home!.says).not.toContain(office!.address)
  })
})
