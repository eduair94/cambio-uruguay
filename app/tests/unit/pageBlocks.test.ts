import { describe, expect, it } from 'vitest'
import { cardPaths, isOwnImage, sectionIssues, sectionTexts } from '../../utils/pageBlocks'

// The format every page written as data shares. The other blocks are pinned in actualidad.test.ts,
// through an article; here, the cards with a photo and what a body on its own has to meet.

const section = (blocks: unknown[], id = 'opciones') => ({ id, title: 'Opciones', blocks })
const cards = (change: Record<string, unknown> = {}) => ({
  type: 'cards',
  cards: [
    { title: 'Una', to: '/carne-de-salud-uruguay', image: '/img/grabados/rambla.webp', ...change },
    { title: 'Otra', value: '$ 502', note: 'por año' },
  ],
})

describe('las tarjetas de una página escrita como datos', () => {
  it('llevan foto, enlace, cifra y nota', () => {
    const body = [section([cards()])]
    expect(sectionIssues(body)).toEqual([])
    expect(cardPaths(body as never)).toEqual(['/carne-de-salud-uruguay'])
    expect(sectionTexts(body as never)).toContain('Otra por año')
  })

  it.each([
    ['la imagen de otro sitio', { image: 'https://http2.mlstatic.com/a.webp' }, /imagen del sitio/],
    ['un enlace afuera', { to: 'https://x.uy' }, /ruta interna/],
    ['un enlace que ejecuta', { to: 'javascript:1' }, /ruta interna/],
    ['HTML', { title: '<b>x</b>' }, /HTML/],
    ['un título de párrafo', { title: 'x'.repeat(61) }, /máximo 60/],
  ])('no aceptan %s', (_name, change, expected) => {
    expect(sectionIssues([section([cards(change)])]).join('\n')).toMatch(expected)
  })

  it('una sola no es una elección', () => {
    expect(sectionIssues([section([{ type: 'cards', cards: [{ title: 'Una' }] }])])).toHaveLength(1)
  })
})

it('dos secciones no comparten el ancla', () => {
  expect(sectionIssues([section([cards()]), section([cards()])]).join()).toMatch(/mismo id/)
})

it.each([
  ['/img/autos/marcas.svg', true],
  ['https://fotos.cambio-uruguay.com/fb/1/a.jpg', true],
  ['https://fotos.cambio-uruguay.com.evil.uy/a.jpg', false],
  ['/img/../server/a.png', false],
  ['//evil.uy/img/a.png', false],
  ['/otra/a.png', false],
])('isOwnImage(%s) es %s', (src, own) => {
  expect(isOwnImage(src)).toBe(own)
})
