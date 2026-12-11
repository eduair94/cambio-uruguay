import { describe, expect, it } from 'vitest'

import { founderOfferState, AD_FREE_FOUNDER, type FounderOfferState } from '../../utils/adFree'
import {
  FOUNDER_LINKEDIN_DAYS,
  FOUNDER_POST_PATH,
  FOUNDER_SCENE,
  FOUNDER_X_SCHEDULE,
  founderLinkedinPost,
  founderLinkedinText,
  founderSpotsLine,
  founderXDue,
  founderXItems,
  founderXText,
  nextFounderXAt,
  type FounderStage,
} from '../../utils/founderPosts'
import { socialBackgroundRequests } from '../../utils/socialBackgrounds'
import { tweetLength } from '../../utils/xPosts'
import { aiTellsIn, routeExists } from './helpers/socialCopy'

const ends = Date.parse(AD_FREE_FOUNDER.endsAt)
const open = (taken: number, at = ends - 20 * 86_400_000): FounderOfferState =>
  founderOfferState(at, taken)
const STAGES: FounderStage[] = ['launch', 'reminder', 'closing', 'last-day']

describe('founder posts copy', () => {
  it('links to a page that exists', () => {
    expect(routeExists(FOUNDER_POST_PATH)).toBe(true)
  })

  it.each(STAGES)('the %s tweet fits in 280 with the link and reads like a person', stage => {
    for (const taken of [0, 40, 99]) {
      const text = founderXText(stage, open(taken))
      expect(
        tweetLength(`${text}\n\nhttps://cambio-uruguay.com${FOUNDER_POST_PATH}`)
      ).toBeLessThanOrEqual(280)
      expect(aiTellsIn(text)).toEqual([])
    }
  })

  it.each(['launch', 'closing'] as FounderStage[])(
    'the %s LinkedIn post has the feed shape',
    stage => {
      for (const taken of [0, 40]) {
        const text = founderLinkedinText(stage, open(taken))
        expect(aiTellsIn(text)).toEqual([])
        expect(text.length).toBeGreaterThanOrEqual(150)
        expect(text.length).toBeLessThanOrEqual(900)
        expect(text.split('\n')[0]!.length).toBeLessThanOrEqual(210)
        expect(text).not.toMatch(/https?:\/\/|\n{3,}/)
      }
    }
  )

  it('says the limit, never a near-empty count, until enough joined', () => {
    expect(founderSpotsLine(open(0))).toBe('Es para los primeros 100')
    expect(founderSpotsLine(open(40))).toBe('Quedan 60 de los 100 lugares')
    expect(founderSpotsLine(open(99))).toBe('Queda 1 lugar de los 100')
  })

  it('the engraving scene has nothing written in it', () => {
    // The same list as classes/socialcards/backgrounds.ts WRITTEN_THINGS.
    expect(FOUNDER_SCENE).not.toMatch(
      /\b(numbers?|digits?|figures?|prices?|written|writing|letters?|words?|text|labels?|signs?|posters?|banknotes?|currency|chalk\w*|screens?|displays?|receipts?|calendars?|newspapers?|magazines?)\b/i
    )
    expect(socialBackgroundRequests().some(r => r.key === 'socio-fundador' && r.scene)).toBe(true)
  })
})

describe('founder schedule', () => {
  it('posts every date before the close, on the right weekday in Montevideo', () => {
    for (const s of FOUNDER_X_SCHEDULE) expect(Date.parse(s.at)).toBeLessThan(ends)
    for (const day of Object.keys(FOUNDER_LINKEDIN_DAYS)) {
      expect(Date.parse(`${day}T12:00:00Z`)).toBeLessThan(ends)
    }
    // 31/1/2027 is a Sunday: «cierra el domingo».
    expect(new Date('2027-01-31T12:00:00Z').getUTCDay()).toBe(0)
  })

  it('makes the LinkedIn post of a founder day, and nothing once the offer closed', () => {
    const post = founderLinkedinPost('2026-12-15', open(0))
    expect(post).toMatchObject({ id: 'socio-fundador-launch', path: FOUNDER_POST_PATH })
    expect(founderLinkedinPost('2026-12-16', open(0))).toBeNull()
    expect(founderLinkedinPost('2026-12-15', founderOfferState(ends - 86_400_000, 100))).toBeNull()
    expect(founderLinkedinPost('2026-12-15', null)).toBeNull()
  })

  it('releases each tweet at its time, for a day and a half, with a stable guid', () => {
    const launch = Date.parse(FOUNDER_X_SCHEDULE[0]!.at)
    expect(founderXItems(new Date(launch - 60_000), open(0))).toEqual([])
    expect(founderXDue(new Date(launch - 60_000))).toBe(false)
    const items = founderXItems(new Date(launch + 60_000), open(0))
    expect(items.map(i => i.guid)).toEqual(['cambio-uruguay-fundador-launch'])
    expect(items[0]!.message).toContain(`https://cambio-uruguay.com${FOUNDER_POST_PATH}`)
    expect(founderXItems(new Date(launch + 40 * 3_600_000), open(0))).toEqual([])
  })

  it('tweets nothing for a closed offer or without the count', () => {
    const at = new Date(Date.parse(FOUNDER_X_SCHEDULE[1]!.at) + 60_000)
    expect(founderXItems(at, founderOfferState(at.getTime(), 100))).toEqual([])
    expect(founderXItems(at, null)).toEqual([])
  })

  it('ends the feed cache at the next founder tweet', () => {
    const launch = Date.parse(FOUNDER_X_SCHEDULE[0]!.at)
    expect(nextFounderXAt(new Date(launch - 1000))?.getTime()).toBe(launch)
    expect(nextFounderXAt(new Date(ends + 1000))).toBeNull()
  })
})
