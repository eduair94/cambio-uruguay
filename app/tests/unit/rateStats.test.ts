import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { computeMomentum, computePageRecords, momentumChip } from '../../utils/rateStats'

describe('computePageRecords — el bundle que publican las páginas', () => {
  const day = (n: number, value: number) => ({
    date: `2026-01-${String(n).padStart(2, '0')}`,
    value,
  })

  it('devuelve el paquete completo con una serie normal', () => {
    const r = computePageRecords(
      [day(1, 40), day(2, 41), day(3, 42), day(4, 41.5), day(5, 43)],
      new Date('2026-01-06T12:00:00Z')
    )
    expect(r).not.toBeNull()
    expect(r!.max.value).toBe(43)
    expect(r!.min.value).toBe(40)
    expect(r!.daysSinceHigh).toBe(1)
    expect(r!.streak).toBeDefined()
  })

  // Menos de tres puntos no es un récord: es ruido con fecha.
  it('no publica nada con menos de tres puntos', () => {
    expect(computePageRecords([])).toBeNull()
    expect(computePageRecords([day(1, 40)])).toBeNull()
    expect(computePageRecords([day(1, 40), day(2, 41)])).toBeNull()
  })

  // El guarda que importa: un corrimiento de coma no puede salir como "el máximo del período".
  it('el saneamiento va adentro y no se puede saltear', () => {
    const conGlitch = [day(1, 40), day(2, 41), day(3, 410), day(4, 41.5), day(5, 42)]
    const r = computePageRecords(conGlitch, new Date('2026-01-06T12:00:00Z'))
    expect(r).not.toBeNull()
    expect(r!.max.value).toBeLessThan(100)
  })

  it('no rompe con valores no finitos', () => {
    const r = computePageRecords([
      day(1, 40),
      { date: '2026-01-02', value: Number.NaN },
      day(3, 42),
      day(4, 41),
    ])
    if (r) {
      expect(Number.isFinite(r.max.value)).toBe(true)
      expect(Number.isFinite(r.min.value)).toBe(true)
    }
  })
})

describe('momentumChip — la ficha «vs ayer» de la portada y de /dolar-hoy', () => {
  const words: Record<string, string> = {
    'dolarHoy.up': 'subió',
    'dolarHoy.down': 'bajó',
    'dolarHoy.flat': 'sin cambios',
    'dolarHoy.vsYesterday': 'vs ayer',
  }
  const t = (key: string) => words[key] ?? key
  const series = (a: number, b: number) => [
    { date: '2026-12-10', value: a },
    { date: '2026-12-11', value: b },
  ]

  it('escribe el porcentaje con coma en español, como el resto de la página', () => {
    // Producción el 2026-12-11 decía «subió 0.53% vs ayer» junto a «$ 41,24».
    const chip = momentumChip(computeMomentum(series(41.02, 41.24)), t, 'es')
    expect(chip.label).toBe('subió 0,54\u00A0% vs ayer')
    expect(chip.color).toBe('success')
    expect(chip.icon).toBe('mdi-trending-up')
  })

  it('respeta el idioma de la página', () => {
    expect(momentumChip(computeMomentum(series(41.24, 41.02)), t, 'en').label).toBe(
      'bajó 0.53% vs ayer'
    )
  })

  it('sin movimiento no inventa un porcentaje', () => {
    const chip = momentumChip(computeMomentum(series(41, 41)), t, 'es')
    expect(chip.label).toBe('sin cambios vs ayer')
    expect(chip.color).toBe('grey')
  })

  it('las dos fichas salen de la misma función', () => {
    for (const file of ['../../pages/dolar-hoy.vue', '../../components/DollarMomentum.vue']) {
      const src = readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8')
      expect(src).toContain('momentumChip(')
      expect(src).not.toContain('Math.abs(m.changePct)')
    }
  })
})
