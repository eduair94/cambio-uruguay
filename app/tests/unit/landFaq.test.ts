import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
// The page says these limits in words and the job applies them: the texts are checked against the job's
// own constants. App tests may import root modules (see equiparMirrorParity.test.ts).
import { COMPARE_POLICY } from '../../../classes/terrenos/compare'
import { RENT_LOT_M2 } from '../../../classes/terrenos/rent'
import { LAND_POLICY } from '../../../classes/terrenos/verdict'
import { LAND_FRESH_DAYS } from '../../utils/land'
import {
  LAND_ABOUT_SOURCES,
  LAND_DEALS_FAQ,
  LAND_DEALS_NEXT,
  LAND_DEALS_SOURCES,
  LAND_DISCARDED,
  LAND_FAQ,
  LAND_FIELD_SALES,
  LAND_NEXT,
  LAND_REASON_RULES,
} from '../../utils/landFaq'
import { LAND_REASON_TEXT, landNumber } from '../../utils/landText'

/** A component's source with its line breaks undone, to find a sentence in it. */
const source = (file: string) =>
  readFileSync(resolve(__dirname, '../../components/land', file), 'utf8').replace(/\s+/g, ' ')
const ABOUT = source('About.vue')
const METHOD = source('DealsMethod.vue')
const DIRECTORY = source('Directory.vue')
const ruleOf = (reason: string) => LAND_REASON_RULES.find(rule => rule.reason === reason)!

describe('what the land pages say about themselves', () => {
  it('states the limits the job applies', () => {
    const { gap, rentGap, gapMax, roomUsdM2, growthPct } = LAND_POLICY
    expect(ruleOf('price').rule).toContain(`al menos ${gap.terreno} % menos que los parecidos`)
    expect(ruleOf('price').rule).toContain(`una chacra, al menos ${gap.chacra} % menos`)
    expect(ruleOf('rent').rule).toContain(`al menos ${rentGap} % menos que los parecidos`)
    expect(ruleOf('rent').rule).toContain(
      `de ${landNumber(RENT_LOT_M2[0])} a ${landNumber(RENT_LOT_M2[1])} m²`
    )
    for (const text of [ruleOf('rent').rule, ruleOf('rent').limit])
      expect(text).toContain(`US$ ${landNumber(roomUsdM2)}`)
    expect(ruleOf('growth').rule.match(new RegExp(`al menos ${growthPct} %`, 'g'))).toHaveLength(2)
    expect(LAND_DISCARDED.at(-1)).toContain(`más de ${gapMax} % menos`)
    expect(LAND_DEALS_FAQ.find(({ id }) => id === 'faltan')!.answer).toContain(`${gapMax} % menos`)
    expect(METHOD).toContain(`una diferencia de ${gap.terreno} %`)
    expect(METHOD).toContain(`ahí pedimos ${gap.chacra} %`)
  })

  it('describes the comparison the job makes', () => {
    const { take, minimum, sellers, perSeller, band } = COMPARE_POLICY
    expect(ABOUT).toContain(`Hasta ${take} lotes de otros anunciantes`)
    expect(ABOUT).toContain(`menos de ${minimum} parecidos, o de menos de ${sellers} anunciantes`)
    // Written in words: «dos como máximo», «dos veces y media».
    expect([perSeller, band]).toEqual([2, 2.5])
    expect(DIRECTORY).toContain(`no volvemos a ver en ${LAND_FRESH_DAYS} días`)
  })

  it('explains the same three reasons the cards show, in their order', () => {
    expect(LAND_REASON_RULES.map(({ reason }) => reason)).toEqual(Object.keys(LAND_REASON_TEXT))
  })

  it('adds up the official sales of farmland', () => {
    const { departments, operations, usdHa } = LAND_FIELD_SALES
    // Eighteen departments: DIEA publishes no figure for Montevideo.
    expect(departments).toHaveLength(18)
    expect(departments.reduce((sum, row) => sum + row.operations, 0)).toBe(operations)
    const prices = departments.map(row => row.usdHa)
    expect(Math.min(...prices)).toBeLessThan(usdHa)
    expect(Math.max(...prices)).toBeGreaterThan(usdHa)
  })

  it('never promises a rise, calls an asking price a value or says a lot can be built on', () => {
    const texts = [
      ...[...LAND_FAQ, ...LAND_DEALS_FAQ].flatMap(({ question, answer }) => [question, answer]),
      ...LAND_REASON_RULES.flatMap(({ rule, limit }) => [rule, limit]),
      ...LAND_DISCARDED,
      ABOUT,
      METHOD,
    ]
    for (const text of texts)
      expect(text).not.toMatch(
        /va a valer|se va a valorizar|valorización|ganancia|inversión segura|ganga|vale US\$|apto para construir/i
      )
  })

  it('has one id per question and per source of a page, and every source has its link', () => {
    for (const items of [LAND_FAQ, LAND_DEALS_FAQ])
      expect(new Set(items.map(({ id }) => id)).size).toBe(items.length)
    for (const sources of [LAND_ABOUT_SOURCES, LAND_DEALS_SOURCES]) {
      expect(new Set(sources.map(({ url }) => url)).size).toBe(sources.length)
      for (const { url } of sources) expect(url).toMatch(/^https?:\/\/\S+$/)
    }
    for (const links of [LAND_NEXT, LAND_DEALS_NEXT])
      expect(new Set(links.map(({ to }) => to)).size).toBe(links.length)
  })
})
