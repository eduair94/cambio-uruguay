import { describe, expect, it } from 'vitest'
import {
  APOYO_QUIET_DAYS,
  apoyoDay,
  apoyoMayShow,
  blockerVerdict,
  countOnce,
  isApoyoStep,
} from '../../utils/apoyo'

const look = (scope: Record<string, unknown>, reachable: boolean | null, siteReachable = true) =>
  blockerVerdict({ scope, reachable, siteReachable })

describe('blockerVerdict', () => {
  it('el programa verdadero deja sus objetos: no hay bloqueador, conteste lo que conteste la red', () => {
    expect(look({ google_unique_id: 1, adsbygoogle: { loaded: true } }, false)).toBe(false)
    expect(look({ google_reactive_ads_global_state: {} }, null)).toBe(false)
  })

  it('un programa vacío que dice «cargué» es un bloqueador', () => {
    expect(look({ adsbygoogle: { loaded: true } }, true)).toBe(true)
  })

  it('un pedido que falla sólo es un bloqueador si el sitio contesta', () => {
    expect(look({}, false)).toBe(true)
    expect(look({}, false, false)).toBeNull()
  })

  it('un programa que todavía no llegó no prueba nada', () => {
    expect(look({}, null)).toBeNull()
    expect(look({ adsbygoogle: [] }, true)).toBeNull()
  })
})

describe('apoyoMayShow', () => {
  const now = Date.parse('2027-01-15T12:00:00Z')
  const day = 86_400_000

  it('espera la segunda página', () => {
    expect(apoyoMayShow({ pages: 1, closedAt: null, now })).toBe(false)
    expect(apoyoMayShow({ pages: 2, closedAt: null, now })).toBe(true)
    expect(apoyoMayShow({ pages: Number.NaN, closedAt: null, now })).toBe(false)
  })

  it('no vuelve en 30 días, y un reloj adelantado no lo apaga para siempre', () => {
    const at = (closedAt: number) => apoyoMayShow({ pages: 9, closedAt, now })
    expect(at(now - (APOYO_QUIET_DAYS - 1) * day)).toBe(false)
    expect(at(now - APOYO_QUIET_DAYS * day)).toBe(true)
    expect(at(now + day)).toBe(false)
    expect(at(now + 400 * day)).toBe(true)
  })
})

describe('contador', () => {
  it('suma cada paso una vez por día y olvida los días viejos', () => {
    const first = countOnce(null, 'visto', '2027-01-15')!
    expect(countOnce(first, 'visto', '2027-01-15')).toBeNull()
    const second = countOnce(first, 'cerrar', '2027-01-15')!
    expect(JSON.parse(second)).toEqual({ visto: '2027-01-15', cerrar: '2027-01-15' })
    expect(JSON.parse(countOnce(second, 'visto', '2027-01-16')!)).toEqual({ visto: '2027-01-16' })
  })

  it('un valor roto empieza de nuevo', () => {
    for (const raw of ['', '{', '[]', 'null', '3']) {
      expect(countOnce(raw, 'visto', '2027-01-15')).toBe('{"visto":"2027-01-15"}')
    }
  })

  it('sólo acepta sus pasos', () => {
    expect(isApoyoStep('visto')).toBe(true)
    for (const raw of ['$inc', '__proto__', 'visto.x', null, 1])
      expect(isApoyoStep(raw)).toBe(false)
  })

  it('el día es el de Uruguay', () => {
    expect(apoyoDay(Date.parse('2027-01-16T02:59:00Z'))).toBe('2027-01-15')
    expect(apoyoDay(Date.parse('2027-01-16T03:00:00Z'))).toBe('2027-01-16')
  })
})
