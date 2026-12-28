import { describe, expect, it } from 'vitest'
import {
  applyBranchCorrections,
  DUPLICATE_BRANCHES,
  PLACE_CORRECTIONS,
} from '../../utils/branchCorrections'
import { buildLocations, projectBackendBranch } from '../../server/utils/locations'
import { guessedUrlRedirect } from '../../utils/guessedUrl'
import {
  buildBranchPages,
  telHref,
  weeklyHoursTable,
  insideUruguay,
  openingHoursSpecification,
} from '../../utils/branches'

const principal = {
  origin: 'cambio_principal',
  id: '2456-1',
  name: 'Casa Central',
  address: 'Treinta Y Tres Orientales 1146 - Rivera ',
  dept: 'RIVERA',
  locality: 'Montevideo',
  phone: '2622 4521',
  hours: 'Lunes a Viernes 8:30 a 17:30 y Sábado de 08:00 a 12:00',
  lat: -30.91,
  lng: -55.54,
  mapUrl: '',
}

describe('dated branch corrections', () => {
  it('corrects the observed conflict without changing the source object', () => {
    const input = Object.freeze({ ...principal })
    const result = applyBranchCorrections(input)
    expect(result.phone).toBe('4622 4521')
    expect(result.hours).toBe('Lunes a Viernes 8:00 a 18:00')
    expect(input.phone).toBe('2622 4521')
    expect(input.hours).toBe(principal.hours)
    expect(result.fieldSources?.phone).toMatchObject({
      url: 'https://cambioprincipal.com.uy/contacto/',
      verifiedAt: '2026-09-14',
      note: 'phone-conflict',
    })
    expect(result.fieldSources?.hours?.note).toBe('hours-refresh')
  })

  it.each([
    { id: '2456-2' },
    { origin: 'otra_casa' },
    { address: 'Treinta Y Tres Orientales 1148 - Rivera' },
    { dept: 'MONTEVIDEO' },
  ])('requires the complete observed identity: %j', mismatch => {
    const input = { ...principal, ...mismatch }
    expect(applyBranchCorrections(input)).toBe(input)
  })

  it('does not mask future upstream changes or assign them an old verification date', () => {
    const result = applyBranchCorrections({
      ...principal,
      phone: '4622 1234',
      hours: 'Lunes a Viernes 9:00 a 19:00',
    })
    expect(result.phone).toBe('4622 1234')
    expect(result.hours).toBe('Lunes a Viernes 9:00 a 19:00')
    expect(result.fieldSources?.phone).toBeUndefined()
    expect(result.fieldSources?.hours).toBeUndefined()
  })

  it('handles each field independently when BCU has already refreshed the other', () => {
    const result = applyBranchCorrections({ ...principal, hours: 'Lunes a Viernes 8:00 a 18:00' })
    expect(result.phone).toBe('4622 4521')
    expect(result.hours).toBe('Lunes a Viernes 8:00 a 18:00')
    expect(result.fieldSources?.hours).toBeUndefined()
  })

  it('keeps the corrected values and their provenance through API and page projection', () => {
    const map = projectBackendBranch(principal)!
    const [page] = buildBranchPages([map])
    expect(page.phoneLabel).toBe('4622 4521')
    expect(telHref(page.phoneLabel)).toBe('tel:+59846224521')
    expect(page.fieldSources).toEqual(map.fieldSources)
    expect(weeklyHoursTable(page.hoursLabel).slice(5)).toEqual([
      { day: 'Sábado', hours: 'Sin informar' },
      { day: 'Domingo', hours: 'Sin informar' },
    ])
    expect(openingHoursSpecification(page.hoursLabel)).toEqual([
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        opens: '08:00',
        closes: '18:00',
      },
    ])
  })
})

describe('verified place corrections', () => {
  const rowOf = (c: (typeof PLACE_CORRECTIONS)[number]) => ({
    ...principal,
    origin: c.origin,
    id: c.id,
    address: c.address,
    ...c.observed,
    mapUrl: 'https://maps/old',
  })

  it.each(PLACE_CORRECTIONS.map(c => [c.id, c] as const))('fixes %s', (_id, c) => {
    const map = projectBackendBranch(rowOf(c))!
    expect(insideUruguay(map.lat, map.lng)).toBe(true)
    expect(map.lat).toBe(c.lat ?? c.observed.lat)
    expect(map.lng).toBe(c.lng ?? c.observed.lng)
    expect(map.dept).toBe(c.dept ?? c.observed.dept)
    expect(map.address).toBe(c.fullAddress ?? c.address)
    expect(map.mapUrl).toBe(
      c.lat
        ? `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`
        : 'https://maps/old'
    )
    expect(c.source).toMatch(/^https:\/\//)
  })

  it('stops applying when the source moves the branch or its point', () => {
    const row = rowOf(PLACE_CORRECTIONS[0]!)
    for (const change of [{ lat: -34.9 }, { address: 'Otra 123' }, { dept: 'CANELONES' }]) {
      const input = { ...row, ...change }
      expect(applyBranchCorrections(input)).toBe(input)
    }
  })
})

describe('a counter the BCU lists twice', () => {
  const pair = (d: (typeof DUPLICATE_BRANCHES)[number]) => [
    { ...principal, origin: d.origin, id: d.sameAs.id, address: d.sameAs.address },
    { ...principal, origin: d.origin, id: d.id, address: d.address },
  ]

  it.each(DUPLICATE_BRANCHES.map(d => [d.id, d] as const))('draws %s once', (_id, d) => {
    expect(buildLocations(pair(d), []).map(b => b.id)).toEqual([d.sameAs.id])
  })

  it('keeps the row when its twin is gone or either one moved', () => {
    const [kept, repeated] = pair(DUPLICATE_BRANCHES[0]!)
    expect(buildLocations([repeated], [])).toHaveLength(1)
    expect(buildLocations([kept, { ...repeated, address: 'Otra 123' }], [])).toHaveLength(2)
    expect(buildLocations([{ ...kept, address: 'Otra 123' }, repeated], [])).toHaveLength(2)
  })

  it.each(DUPLICATE_BRANCHES.map(d => [d.id, d] as const))(
    'sends the old page of %s on',
    (_id, d) => {
      const names = { cambio_sir: 'Cambio Sir' }
      const [kept, repeated] = pair(d).map(
        row => buildBranchPages([projectBackendBranch(row)!], names)[0]!.slug
      )
      expect(guessedUrlRedirect(`/sucursal/${repeated}`, '')).toBe(`/sucursal/${kept}`)
      expect(guessedUrlRedirect(`/pt/sucursal/${repeated}`, '')).toBe(`/pt/sucursal/${kept}`)
    }
  )
})
