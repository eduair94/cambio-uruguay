import { readFileSync } from 'node:fs'
import { globSync } from 'glob'
import { createEvent } from 'h3'
import { describe, expect, it } from 'vitest'
import { visitorIp } from '../../server/utils/ipRateLimit'
import { frameGuarded } from '../../utils/frameGuard'

const from = (headers: Record<string, string>, remoteAddress = '10.0.0.1') =>
  visitorIp(
    createEvent(
      { headers, socket: { remoteAddress }, connection: { remoteAddress } } as any,
      {} as any
    )
  )

describe('visitorIp', () => {
  it('un X-Forwarded-For o CF-Connecting-IP inventado no cambia de quién es el pedido', () => {
    const honest = from({ 'x-real-ip': '203.0.113.7' })
    expect(honest).toBe('203.0.113.7')
    for (const forged of ['198.51.100.1', '198.51.100.2']) {
      expect(
        from({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': `${forged}, 203.0.113.7` })
      ).toBe(honest)
      expect(from({ 'x-real-ip': '203.0.113.7', 'cf-connecting-ip': forged })).toBe(honest)
      expect(from({ 'x-forwarded-for': forged, 'cf-connecting-ip': forged })).toBe('10.0.0.1')
    }
  })

  it('un hogar con IPv6 es una sola red', () => {
    expect(from({ 'x-real-ip': '2001:db8:1:2:aaaa::1' })).toBe(
      from({ 'x-real-ip': '2001:db8:1:2:bbbb::9' })
    )
  })

  it('ninguna ruta del servidor vuelve a creerle a la cabecera que manda el cliente', () => {
    const files = globSync('server/**/*.ts', { cwd: new URL('../..', import.meta.url) })
    expect(files.length).toBeGreaterThan(100)
    const offenders = files.filter(file =>
      /xForwardedFor:\s*true/.test(
        readFileSync(new URL(`../../${file.replaceAll('\\', '/')}`, import.meta.url), 'utf8')
      )
    )
    expect(offenders).toEqual([])
  })
})

describe('frameGuarded', () => {
  it('cubre las páginas de la cuenta en todos los idiomas y deja libre el widget', () => {
    for (const path of [
      '/cuenta',
      '/cuenta/sin-publicidad?plan=lector',
      '/en/cuenta',
      '/ar/conectar',
      '/Cuenta/sin-publicidad',
      '/EN/CUENTA',
    ])
      expect(frameGuarded(path), path).toBe(true)
    for (const path of ['/', '/widget', '/en/widget', '/cuentas-claras', '/guias/cuenta'])
      expect(frameGuarded(path), path).toBe(false)
  })
})
