import { describe, expect, it } from 'vitest'
import {
  BlockReader,
  blockTexts,
  isOwnImage,
  readBlock,
  tableBlock,
  type BlockSource,
} from '../../utils/contentBlocks'
import { richTextLinks } from '../../utils/richText'

function check(raw: unknown, source: BlockSource = 'repo') {
  const reader = new BlockReader()
  const block = readBlock(reader, raw, 'b', source)
  return { block, issues: reader.issues.join('\n') }
}

const cards = (change?: object) => ({
  type: 'cards',
  cards: [{ title: 'Una' }, ...(change ? [{ title: 'Otra', ...change }] : [])],
})

it('una tarjeta cuenta como un enlace del texto', () => {
  const { block } = check(cards({ to: '/carne-de-salud-uruguay' }))
  expect(blockTexts([block]).flatMap(richTextLinks)).toEqual(['/carne-de-salud-uruguay'])
})

it.each([
  ['/img/autos/marcas.svg', true],
  ['https://fotos.cambio-uruguay.com/logos/a.webp', true],
  ['https://fotos.cambio-uruguay.com/fb/1/a.jpg', false],
  ['https://fotos.cambio-uruguay.com.evil.uy/a.jpg', false],
  ['/img/../server/a.png', false],
  ['//evil.uy/img/a.png', false],
  ['/otra/a.png', false],
])('isOwnImage(%s) es %s', (src, own) => {
  expect(isOwnImage(src)).toBe(own)
})

describe('readBlock', () => {
  const norm = {
    type: 'norm',
    headline: 'Hasta 1975 no paga',
    quote: 'Hasta 1975: 0',
    article: 'TOS 2027, art. 2.1',
    url: 'https://www.gub.uy/x',
  }

  it.each<[string, object]>([
    ['una norma', norm],
    ['un componente del sitio', { type: 'component', name: 'shelter-lines' }],
    [
      'pasos sin encabezados',
      { type: 'steps', headings: false, steps: [{ text: 'Uno' }, { text: 'Dos' }] },
    ],
    [
      'una tabla sin leyenda',
      {
        type: 'table',
        headers: [{ title: 'A' }, { title: 'B', align: 'end' }],
        rows: [['1', '2']],
      },
    ],
    ['un teléfono que se marca', { type: 'text', text: 'Llamá al [0800 1997](tel:08001997).' }],
    [
      'tarjetas con foto',
      {
        type: 'cards',
        cards: [
          { title: 'Una', to: '/carne-de-salud-uruguay', image: '/img/grabados/rambla.webp' },
          { title: 'Otra', value: '$ 502', note: 'por año' },
        ],
      },
    ],
  ])('guarda %s como está escrito', (_name, raw) => {
    expect(check(raw)).toEqual({ block: raw, issues: '' })
  })

  it('una nota publicada por la API no puede poner componentes ni tablas sin leyenda', () => {
    expect(check({ type: 'component', name: 'shelter-lines' }, 'api').issues).toMatch(/conocido/)
    const table = { type: 'table', headers: [{ title: 'A' }, { title: 'B' }], rows: [['1', '2']] }
    expect(check(table, 'api').issues).toMatch(/caption/)
  })

  it.each<[string, object, RegExp]>([
    ['un componente que no está en la lista', { type: 'component', name: 'AdminPanel' }, /name/],
    ['una norma con dirección relativa', { ...norm, url: '/ley' }, /absoluta/],
    ['una norma sin la frase', { ...norm, quote: '' }, /quote/],
    ['un enlace javascript:', { type: 'text', text: '[x](javascript:1)' }, /ruta interna/],
    ['un tel: con algo más', { type: 'text', text: '[x](tel:099;phone)' }, /ruta interna/],
    ['una red social como fuente', { type: 'text', text: '[x](https://x.com/a)' }, /red social/],
    ['una sola tarjeta', cards(), /de 2 a 24/],
    ['la foto de otro sitio', cards({ image: 'https://x.uy/a.webp' }), /imagen del sitio/],
    ['una tarjeta que lleva afuera', cards({ to: 'https://x.uy' }), /ruta interna/],
  ])('rechaza %s', (_name, raw, expected) => {
    expect(check(raw).issues).toMatch(expected)
  })
})

describe('tableBlock', () => {
  it('pasa filas por columna a celdas, en el orden de los encabezados', () => {
    const block = tableBlock(
      [
        { key: 'who', title: 'Quién', prose: true },
        { key: 'pays', title: 'Paga', align: 'end' },
      ],
      [{ pays: '$ 0', who: 'Hasta 1975' }]
    )
    expect(block).toEqual({
      type: 'table',
      headers: [
        { title: 'Quién', prose: true },
        { title: 'Paga', align: 'end' },
      ],
      rows: [['Hasta 1975', '$ 0']],
    })
    expect(blockTexts([block])).toContain('Hasta 1975')
  })
})
