import { describe, expect, it } from 'vitest'
import { isNavPathActive } from '~/utils/navActive'

describe('isNavPathActive', () => {
  it('marks the section and its child routes', () => {
    expect(isNavPathActive('/comparar', '/comparar')).toBe(true)
    expect(isNavPathActive('/comparar/brou-vs-itau', '/comparar')).toBe(true)
    expect(isNavPathActive('/en/comparar', '/en/comparar')).toBe(true)
  })

  it('does not match a sibling route that only shares a prefix', () => {
    expect(isNavPathActive('/comparar-portales-de-alquiler-uruguay', '/comparar')).toBe(false)
    expect(isNavPathActive('/alquileres-uruguay', '/alquiler')).toBe(false)
  })

  it('treats a trailing slash on the entry as the same section', () => {
    expect(isNavPathActive('/guias/clearing', '/guias/')).toBe(true)
  })

  it('recognises the home in every locale and nothing else', () => {
    expect(isNavPathActive('/', '/')).toBe(true)
    expect(isNavPathActive('/es', '/')).toBe(true)
    expect(isNavPathActive('/en', '/')).toBe(true)
    expect(isNavPathActive('/comparar', '/')).toBe(false)
  })
})
