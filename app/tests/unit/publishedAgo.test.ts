import { describe, expect, it } from 'vitest'
import { publishedAgo, publishedDay, publishedText } from '../../utils/publishedAgo'

// «Publicado hace una semana»: la antigüedad de un aviso de Marketplace en las fichas.
const NOW = Date.parse('2026-12-24T12:00:00Z')
const before = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString()
const DAY = 24

describe('publishedAgo', () => {
  it('dice cada antigüedad en su tramo, sin redondear para arriba', () => {
    const said = (hours: number) => publishedAgo(before(hours), 'es', NOW)
    expect(said(0.2)).toBe('hace 1 hora')
    expect(said(23)).toBe('hace 23 horas')
    expect(said(25)).toBe('hace 1 día')
    expect(said(13 * DAY)).toBe('hace 13 días')
    expect(said(14 * DAY)).toBe('hace 2 semanas')
    expect(said(80 * DAY)).toBe('hace 11 semanas')
    expect(said(95 * DAY)).toBe('hace 3 meses')
    expect(said(800 * DAY)).toBe('hace 2 años')
  })

  it('usa el idioma del lector', () => {
    expect(publishedAgo(before(80 * DAY), 'en', NOW)).toBe('11 weeks ago')
    expect(publishedAgo(before(80 * DAY), 'pt', NOW)).toBe('há 11 semanas')
  })

  it('sin fecha, con una rota o con una futura no dice nada', () => {
    for (const value of [null, undefined, '', 'ayer', before(-48)])
      expect(publishedAgo(value, 'es', NOW)).toBeNull()
  })
})

describe('publishedDay y publishedText', () => {
  it('el día es el de Uruguay', () => {
    // 01:30 UTC del 6 es todavía el 5 en Montevideo.
    expect(publishedDay('2026-10-06T01:30:00.000Z')).toMatch(/^5 oct\.? 2026$/)
    expect(publishedDay('2026-10-05')).toMatch(/^5 oct\.? 2026$/)
  })
  it('juntos: la antigüedad y el día', () => {
    // El punto de «oct.» lo pone o no la versión de ICU de cada Node.
    expect(publishedText('2026-10-05T14:00:00.000Z', 'es', NOW)).toMatch(
      /^hace 11 semanas · 5 oct\.? 2026$/
    )
    expect(publishedText(null)).toBeNull()
  })
})
