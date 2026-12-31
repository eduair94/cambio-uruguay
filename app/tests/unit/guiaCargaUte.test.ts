import { expect, it } from 'vitest'
import guia from '../../contenido/guias/cuanto-sale-cargar-un-auto-electrico-uruguay.json'

it('UTE da el descuento sólo antes de llegar al 80 %', () => {
  const stats = guia.sections[0]!.blocks!.find(block => 'stats' in block)
  expect(stats?.stats?.[0]?.label).toBe('Red pública, antes del 80 %')
  expect(stats?.stats?.[1]?.label).toBe('Red pública, desde el 80 %')
})
