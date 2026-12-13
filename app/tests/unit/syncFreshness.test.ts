import { describe, expect, it } from 'vitest'
import { syncFreshnessColor, syncFreshnessLabel } from '../../utils/syncFreshness'

describe('chip «Actualizado» del histórico', () => {
  it('mientras /health no contestó va neutro, no en rojo con «N/A»', () => {
    expect(syncFreshnessColor(null, true)).toBeUndefined()
    expect(syncFreshnessLabel(null, true, 'es')).toBe('…')
  })

  it('sin dato después de contestar sigue siendo rojo y «N/A»', () => {
    expect(syncFreshnessColor(null, false)).toBe('error')
    expect(syncFreshnessLabel(null, false, 'es')).toBe('N/A')
  })

  it('verde, ámbar y rojo según los minutos', () => {
    expect(syncFreshnessColor(3, false)).toBe('success')
    expect(syncFreshnessColor(90, false)).toBe('warning')
    expect(syncFreshnessColor(600, false)).toBe('error')
  })

  it('texto relativo en el idioma de la página', () => {
    expect(syncFreshnessLabel(3, false, 'es')).toBe('hace 3 minutos')
    expect(syncFreshnessLabel(120, false, 'es')).toBe('hace 2 horas')
  })
})
