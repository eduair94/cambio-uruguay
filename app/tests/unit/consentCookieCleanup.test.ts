import { describe, expect, it } from 'vitest'
import { trackingCookieExpiries, trackingCookieNames } from '../../utils/consent'

// Lo que había en el navegador el 21/12/2026 después de entrar a la portada sin tocar el banner.
const BEFORE_REJECT =
  '_ga=GA1.1.123.456; _ga_F97PNVRMRF=GS2.1.s1; __gads=ID=abc; __gpi=UID=def; cu_consent=; cu_theme=dark; _gcl_au=1.1.9'

describe('trackingCookieNames', () => {
  it('encuentra las de medición y publicidad y deja las propias', () => {
    expect(trackingCookieNames(BEFORE_REJECT).sort()).toEqual(
      ['__gads', '__gpi', '_ga', '_ga_F97PNVRMRF', '_gcl_au'].sort()
    )
  })

  it('no confunde nombres parecidos', () => {
    expect(trackingCookieNames('_gax=1; my_ga=2; _gads=3; cu_consent=denied')).toEqual([])
  })

  it('sin cookies no hay nada que borrar', () => {
    expect(trackingCookieNames('')).toEqual([])
    expect(trackingCookieExpiries('', 'cambio-uruguay.com')).toEqual([])
  })
})

describe('trackingCookieExpiries', () => {
  it('vence cada cookie sin dominio y con el dominio que usa Google Analytics', () => {
    const out = trackingCookieExpiries('_ga=1', 'cambio-uruguay.com')
    expect(out).toEqual([
      '_ga=; Max-Age=0; path=/',
      '_ga=; Max-Age=0; path=/; domain=.cambio-uruguay.com',
    ])
  })

  it('en un subdominio prueba cada sufijo de dos o más etiquetas, nunca el TLD solo', () => {
    const out = trackingCookieExpiries('__gads=1', 'www.cambio-uruguay.com')
    expect(out).toContain('__gads=; Max-Age=0; path=/; domain=.www.cambio-uruguay.com')
    expect(out).toContain('__gads=; Max-Age=0; path=/; domain=.cambio-uruguay.com')
    expect(out.some(s => s.endsWith('domain=.com'))).toBe(false)
  })

  it('nunca vence la cookie que guarda la decisión', () => {
    const out = trackingCookieExpiries(BEFORE_REJECT, 'cambio-uruguay.com')
    expect(out.some(s => s.startsWith('cu_'))).toBe(false)
  })
})
