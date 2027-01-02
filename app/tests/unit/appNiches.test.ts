import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  APP_NICHES_PAGE,
  FULL_TOPICS,
  NICHE_DETAILS,
  NICHE_TILES,
  OPEN_NICHES,
  SEARCH_ROWS,
} from '../../utils/appNiches'

describe('/nichos-de-apps-uruguay', () => {
  it('cada nicho tiene su grabado', () => {
    for (const { photo } of NICHE_TILES)
      expect(existsSync(resolve(__dirname, `../../public${photo}`)), photo!).toBe(true)
  })

  it('los ocho que promete el texto, del más buscado al menos', () => {
    expect(OPEN_NICHES).toHaveLength(8)
    expect(APP_NICHES_PAGE.lead).toContain('ocho problemas')
    const values = SEARCH_ROWS.map(row => row.value)
    expect(values).toEqual([...values].sort((a, b) => b - a))
  })

  it('sin cifra de Google no hay barra, ni siquiera en cero', () => {
    const unmeasured = OPEN_NICHES.filter(niche => niche.searches === null)
    expect(unmeasured).toHaveLength(2)
    for (const { title } of unmeasured)
      expect(SEARCH_ROWS.map(row => row.label)).not.toContain(title)
  })

  it('un tema lleno tiene tres apps o más, sin repetir, del más lleno al menos', () => {
    const counts = FULL_TOPICS.map(({ apps }) => new Set(apps).size)
    expect(counts).toEqual(FULL_TOPICS.map(({ apps }) => apps.length))
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(3)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
  })

  it('cada ficha dice qué lo puede frenar', () => {
    for (const { answer } of NICHE_DETAILS) expect(answer).toContain('Qué lo puede frenar: ')
  })
})
