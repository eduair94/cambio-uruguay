import { describe, expect, it } from 'vitest'
import { stripTags } from '../../utils/stripTags'

describe('stripTags', () => {
  it.each([
    ['', '', ''],
    ['Pocitos', 'Pocitos', 'Pocitos'],
    ['<b>Pocitos</b>', 'Pocitos', ' Pocitos '],
    ['a < b y b > a', 'a  a', 'a   a'],
    ['a <', 'a <', 'a <'],
    ['> <b', '> <b', '> <b'],
    ['<<b>>', '>', ' >'],
    ['<>x<br/>y', 'xy', ' x y'],
    ['<a href="x">Punta\n<i>Carretas</i>', 'Punta\nCarretas', ' Punta\n Carretas '],
    ['<b\nclass="x">y</b', 'y</b', ' y</b'],
  ])('takes every <…> out of %j', (text, plain, spaced) => {
    expect(stripTags(text)).toBe(plain)
    expect(stripTags(text, ' ')).toBe(spaced)
  })
})
