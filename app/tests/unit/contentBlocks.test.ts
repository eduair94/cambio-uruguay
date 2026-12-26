import { describe, expect, it } from 'vitest'
import {
  BlockReader,
  blockTexts,
  readBlock,
  tableBlock,
  type BlockSource,
} from '../../utils/contentBlocks'

function check(raw: unknown, source: BlockSource = 'repo') {
  const reader = new BlockReader()
  const block = readBlock(reader, raw, 'b', source)
  return { block, issues: reader.issues.join('\n') }
}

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
