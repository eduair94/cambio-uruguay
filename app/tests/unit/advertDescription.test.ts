import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  ADVERT_DESCRIPTION_ID,
  advertDescriptionId,
  descriptionExpected,
  descriptionIsLong,
  descriptionParagraphs,
  feedHasDescriptions,
} from '../../utils/advertDescription'

describe('el texto del vendedor', () => {
  it('no cambia ni una palabra: sólo separa párrafos', () => {
    const text = 'VENDO!!  Impecable\r\n- Aire\r\n- Al dia\r\n \r\n\r\nPermuto x menor'
    expect(descriptionParagraphs(text)).toEqual([
      'VENDO!!  Impecable\n- Aire\n- Al dia',
      'Permuto x menor',
    ])
    expect(descriptionParagraphs(' \n\n ')).toEqual([])
  })

  it('recorta por largo o por cantidad de renglones, antes en la vista rápida', () => {
    expect(descriptionIsLong('Corto.')).toBe(false)
    expect(descriptionIsLong('a'.repeat(901))).toBe(true)
    expect(descriptionIsLong('a'.repeat(400))).toBe(false)
    expect(descriptionIsLong('a'.repeat(400), true)).toBe(true)
    const list = Array.from({ length: 16 }, (_, i) => `- ${i}`).join('\n')
    expect(descriptionIsLong(list)).toBe(true)
  })
})

describe('con qué id se pide', () => {
  it('es el mismo que escribe el backend', () => {
    const store = readFileSync(
      fileURLToPath(new URL('../../../classes/advertdescriptions/store.ts', import.meta.url)),
      'utf8'
    )
    const pattern = /key\.replace\((\/.+\/),/.exec(store)?.[1]
    expect(pattern).toBe(String(/^(ml|fb)-(?=(?:MLU)?\d)/))
    expect(advertDescriptionId('ml-MLU123')).toBe('ml:MLU123')
    expect(advertDescriptionId('ml:MLU123')).toBe('ml:MLU123')
    expect(advertDescriptionId('julio-12')).toBe('julio-12')
    expect(advertDescriptionId('ml-otra-cosa')).toBe('ml-otra-cosa')
  })

  it('acepta los de todos los directorios y nada que no sea un id', () => {
    for (const id of ['ml-MLU123', 'ml:MLU123', 'fb-123', 'julio-12', 'store:tyt:9'])
      expect(ADVERT_DESCRIPTION_ID.test(id)).toBe(true)
    for (const id of ['', 'a', '{"$ne":1}', 'x'.repeat(201), 'a\nb'])
      expect(ADVERT_DESCRIPTION_ID.test(id)).toBe(false)
  })

  it('no pide nada donde no hay texto', () => {
    expect(feedHasDescriptions('autos')).toBe(true)
    for (const feed of ['repuestos', 'negocios-dentistas'])
      expect(feedHasDescriptions(feed)).toBe(false)
  })

  // La vista rápida guarda lugar mientras el texto llega: pedirlo donde no hay mueve lo de abajo.
  it('no lo pide de un aviso de Mercado Libre cuya ficha nadie lee', () => {
    expect(descriptionExpected('autos-0km', 'ml-MLU1')).toBe(true)
    expect(descriptionExpected('computadoras', 'ml-MLU1')).toBe(false)
    expect(descriptionExpected('cortadoras', 'ml:MLU1')).toBe(false)
    expect(descriptionExpected('cortadoras', 'store:kroser:1')).toBe(true)
    expect(descriptionExpected('equipar', 'ml:MLU1', 'sofa')).toBe(false)
    expect(descriptionExpected('equipar', 'ml:MLU1', 'heladera')).toBe(true)
    expect(descriptionExpected('ventas', 'infocasas-1')).toBe(true)
  })
})
