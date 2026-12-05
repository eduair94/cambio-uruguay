import { describe, expect, it } from 'vitest'
import {
  SWIPE_CARD_COMMIT_PX,
  SWIPE_COMMIT_PX,
  swipeAxis,
  swipeOutcome,
} from '../../utils/swipeGesture'

// Deslizar el texto de la vista rápida pasa de aviso y arrastrar la carta guarda u oculta
// (docs/app/MODO_REPASO.md). Lo que no puede pasar: que un scroll vertical cambie de aviso.

describe('el eje del gesto', () => {
  it('no decide antes de los 10 px', () => {
    expect(swipeAxis(6, 4)).toBeNull()
  })
  it('un scroll que se tuerce sigue siendo scroll', () => {
    expect(swipeAxis(9, 30)).toBe('y')
  })
  it('de costado es de costado', () => {
    expect(swipeAxis(-24, 6)).toBe('x')
  })
})

describe('cuándo cuenta', () => {
  it('a partir de 80 px, hacia cada lado', () => {
    expect(swipeOutcome(-SWIPE_COMMIT_PX, 600)).toBe(-1)
    expect(swipeOutcome(SWIPE_COMMIT_PX + 5, 600)).toBe(1)
  })
  it('un arrastre lento y corto vuelve a su lugar', () => {
    expect(swipeOutcome(60, 600)).toBe(0)
  })
  it('un golpe rápido de 40 px cuenta aunque no llegue a 80', () => {
    expect(swipeOutcome(-40, 50)).toBe(-1)
  })
  it('un golpe rápido de 20 px no: es un toque que se corrió', () => {
    expect(swipeOutcome(20, 10)).toBe(0)
  })
  it('la carta pide su propia distancia', () => {
    expect(swipeOutcome(SWIPE_CARD_COMMIT_PX - 10, 600, SWIPE_CARD_COMMIT_PX)).toBe(0)
    expect(swipeOutcome(SWIPE_CARD_COMMIT_PX + 5, 600, SWIPE_CARD_COMMIT_PX)).toBe(1)
  })
})
