import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildDailyEmail, buildDailyTelegram, type DigestData } from '../../server/utils/newsletter'
import {
  NEWSLETTER_RECOMMENDATIONS,
  newsletterRecommendation,
} from '../../server/utils/newsletterRecommendation'

const issue = (date: string): DigestData => ({
  date,
  currencies: [{ code: 'USD', bestSellRate: 40.3, changePct: -0.37, bestBuyHouse: 'Itaú' }],
  news: [{ title: 'Dólar hoy', link: 'https://example.com/n', source: 'Infobae' }],
  ai: 'Resumen del mercado.',
})
const unsub = 'https://cambio-uruguay.com/api/newsletter/unsubscribe?token=abc'

describe('newsletterRecommendation', () => {
  it('starts with the issue of 2026-11-29 in every edition', () => {
    for (const lang of ['es', 'en', 'pt'] as const) {
      expect(newsletterRecommendation('2026-11-28', lang)).toBeNull()
      expect(newsletterRecommendation('2026-11-29', lang)?.name).toBe('Montevideo Insider')
    }
  })

  it('keeps it in English and ends the Spanish and Portuguese month on 2026-12-31', () => {
    expect(newsletterRecommendation('2026-12-31', 'es')).not.toBeNull()
    expect(newsletterRecommendation('2027-01-01', 'es')?.name).not.toBe('Montevideo Insider')
    expect(newsletterRecommendation('2027-01-01', 'pt')).toBeNull()
    expect(newsletterRecommendation('2027-06-01', 'en')?.url).toBe('https://mvdinsider.com')
  })

  it('gives the Spanish January to El Lado Humano del Dinero and nothing after', () => {
    expect(newsletterRecommendation('2026-12-31', 'es')?.name).toBe('Montevideo Insider')
    expect(newsletterRecommendation('2027-01-01', 'es')?.url).toBe(
      'https://www.youtube.com/@JavierGutierrezFinanzas'
    )
    expect(newsletterRecommendation('2027-01-31', 'es')?.name).toBe('El Lado Humano del Dinero')
    expect(newsletterRecommendation('2027-02-01', 'es')).toBeNull()
    expect(newsletterRecommendation('2027-01-15', 'en')?.name).toBe('Montevideo Insider')
  })

  it('ignores a date that is not YYYY-MM-DD', () => {
    expect(newsletterRecommendation('29/11/2026', 'en')).toBeNull()
  })

  it('has no line written like a machine', () => {
    for (const r of NEWSLETTER_RECOMMENDATIONS)
      for (const e of Object.values(r.editions)) {
        expect(e!.text).not.toMatch(/[—–!#]/)
        expect(e!.text.length).toBeLessThan(160)
      }
  })
})

describe('the mention in the daily issue', () => {
  it('goes in both email formats with its own URL, never ours', () => {
    const out = buildDailyEmail(issue('2026-11-29'), 'en', unsub)
    expect(out.html).toContain('href="https://mvdinsider.com"')
    expect(out.html).toContain('We recommend:')
    expect(out.html).not.toMatch(/mvdinsider\.com[^"]*utm_/)
    expect(out.text).toContain('We recommend: Montevideo Insider (https://mvdinsider.com)')
  })

  it('goes in the Telegram digest', () => {
    expect(buildDailyTelegram(issue('2026-11-29'), 'es')).toContain(
      'Te recomendamos: [Montevideo Insider](https://mvdinsider.com), las noticias de Uruguay en inglés'
    )
  })

  it('is absent outside its window', () => {
    expect(buildDailyEmail(issue('2026-11-28'), 'es', unsub).html).not.toContain('mvdinsider')
    expect(buildDailyTelegram(issue('2027-01-01'), 'pt')).not.toContain('mvdinsider')
  })

  // The archive pages are indexed: a link that was part of a swap stays out of them.
  it('never reaches the archive pages', () => {
    for (const f of ['components/newsletter/IssueDigest.vue', 'pages/newsletter/[fecha].vue'])
      expect(readFileSync(join(__dirname, '../..', f), 'utf8')).not.toMatch(
        /newsletterRecommendation|mvdinsider/
      )
  })
})
