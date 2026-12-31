import { describe, expect, it } from 'vitest'
import { stripTags } from '../../utils/stripTags'

describe('stripTags', () => {
  it.each([
    '',
    'Pocitos',
    '<b>Pocitos</b>',
    'a < b y b > a',
    'a <',
    '> <b',
    '<<b>>',
    '<>x<br/>y',
    '<a href="x">Punta\n<i>Carretas</i>',
    '<b\nclass="x">y</b',
  ])('gives what removing every <…> gives: %j', text => {
    expect(stripTags(text)).toBe(text.replace(/<[^>]*>/g, ''))
    expect(stripTags(text, ' ')).toBe(text.replace(/<[^>]*>/g, ' '))
  })
})
