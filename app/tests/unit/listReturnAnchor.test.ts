import { describe, expect, it } from 'vitest'
import {
  LIST_RETURN_ANCHOR_MAX_AGE_MS,
  LIST_RETURN_ANCHOR_OFFSCREEN_TOP,
  listReturnAnchorDelta,
  listReturnAnchorTop,
  parseListReturnAnchor,
} from '~/utils/listReturnAnchor'

const anchor = { path: '/alquileres-uruguay?page=2', key: 'pocitos-luminoso', top: 320, at: 1_000 }

describe('volver a la lista con el aviso a la misma altura', () => {
  it('lee sólo un recuerdo completo', () => {
    expect(parseListReturnAnchor(JSON.stringify(anchor))).toEqual(anchor)
    expect(parseListReturnAnchor(null)).toBeNull()
    expect(parseListReturnAnchor('no es json')).toBeNull()
    expect(parseListReturnAnchor(JSON.stringify({ ...anchor, key: '' }))).toBeNull()
    expect(parseListReturnAnchor(JSON.stringify({ ...anchor, top: 'x' }))).toBeNull()
  })

  it('corrige lo que se movió el contenido de arriba (el caso medido: 260 px)', () => {
    // El aviso quedó 260 px más arriba que donde estaba: hay que subir la página 260.
    expect(listReturnAnchorDelta(anchor, anchor.path, 2_000, 60)).toEqual({
      matches: true,
      delta: -260,
    })
    expect(listReturnAnchorDelta(anchor, anchor.path, 2_000, 500).delta).toBe(180)
  })

  it('no mueve por diferencias de subpíxeles', () => {
    expect(listReturnAnchorDelta(anchor, anchor.path, 2_000, 323).delta).toBe(0)
  })

  it('el `#` de la URL no cambia la búsqueda', () => {
    expect(listReturnAnchorDelta(anchor, `${anchor.path}#rental-results`, 2_000, 0).matches).toBe(
      true
    )
  })

  it('otra búsqueda u otra página no se tocan', () => {
    expect(listReturnAnchorDelta(anchor, '/alquileres-uruguay?page=3', 2_000, 0)).toEqual({
      matches: false,
      delta: 0,
    })
  })

  it('un aviso que no estaba en pantalla vuelve cerca del borde de arriba, a la vista', () => {
    // En pantalla, aunque sea en parte: su altura tal cual.
    expect(listReturnAnchorTop(320.4, 480, 844)).toBe(320)
    expect(listReturnAnchorTop(-200, 480, 844)).toBe(-200)
    expect(listReturnAnchorTop(800, 480, 844)).toBe(800)
    // Se llegó a él con las flechas de la vista rápida: está más abajo o más arriba que la pantalla.
    expect(listReturnAnchorTop(3_000, 480, 844)).toBe(LIST_RETURN_ANCHOR_OFFSCREEN_TOP)
    expect(listReturnAnchorTop(-900, 480, 844)).toBe(LIST_RETURN_ANCHOR_OFFSCREEN_TOP)
    expect(listReturnAnchorTop(844, 480, 844)).toBe(LIST_RETURN_ANCHOR_OFFSCREEN_TOP)
  })

  it('un recuerdo de hace más de media hora ya no vale', () => {
    const late = anchor.at + LIST_RETURN_ANCHOR_MAX_AGE_MS + 1
    expect(listReturnAnchorDelta(anchor, anchor.path, late, 0).matches).toBe(false)
  })
})
