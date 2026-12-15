import { describe, expect, it } from 'vitest'
import { credencialCivicaGuide as guide } from '../../utils/guideCredencialCivica'
import { guides } from '../../utils/guides'
import {
  CREDENCIAL_COST,
  CREDENCIAL_SOURCES,
  CREDENCIAL_TRAMITES,
  CREDENCIAL_VERIFIED_AT,
} from '../../utils/credencialCivica'

describe('credencial cívica', () => {
  it('la primera vez es gratis y renovación y traslado cuestan lo mismo', () => {
    expect(CREDENCIAL_COST.primeraVez).toBe(0)
    expect(CREDENCIAL_COST.renovacion).toBe(CREDENCIAL_COST.traslado)
    expect(CREDENCIAL_TRAMITES.map(t => t.id)).toEqual(['primera-vez', 'renovacion', 'traslado'])
  })

  it('cada fuente es de gub.uy y la fecha es ISO', () => {
    expect(CREDENCIAL_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of CREDENCIAL_SOURCES) expect(s.url).toMatch(/^https:\/\/www\.gub\.uy\//)
  })

  it('la guía está en el catálogo y publica el costo del catálogo', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    const text = JSON.stringify(guide)
    expect(text).toContain(`$ ${CREDENCIAL_COST.renovacion}`)
    expect(text).toMatch(/sin denuncia|No hace falta denuncia/)
  })
})
