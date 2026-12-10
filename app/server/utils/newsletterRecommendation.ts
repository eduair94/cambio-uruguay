// The one line of the daily newsletter that is not ours: a site we recommend, by date and by
// edition. It lives in the email and in the Telegram digest only, never in the archive pages
// (`/newsletter/<fecha>`): those are indexed web pages, and a link that was part of a swap does
// not belong in them.
//
// Montevideo Insider (2026-11-28): it cites cambio-uruguay.com on its money page since before we
// wrote to them; our first email offered a mention in the newsletter and William Pate asked for
// it. Its readers are the expats and immigrants who read Uruguay in English, so the English
// edition keeps it and the Spanish and Portuguese ones carry it for one month.
//
// Javier Gutiérrez | El Lado Humano del Dinero (2026-12-10): the Uruguayan personal-finance channel
// whose videos sit next to our guides on the same topic (`app/utils/creatorVideos.ts`). He mentions
// the site in his videos and asked nothing for it; this is the newsletter's half of that. Spanish
// only (the channel is in Spanish), for January, after the Montevideo Insider month ends: the first
// match wins, so it goes after it in the list and starts the day that one stops.
import type { NewsletterLang } from './newsletter'

interface Window {
  /** First issue date (YYYY-MM-DD, Montevideo) that carries it. */
  from: string
  /** Last issue date that carries it, inclusive. Without it the mention has no end. */
  until?: string
}

export interface NewsletterRecommendation {
  id: string
  name: string
  url: string
  /** Per edition: the line itself and when it runs. An edition without an entry never shows it. */
  editions: Partial<Record<NewsletterLang, { text: string } & Window>>
}

export const NEWSLETTER_RECOMMENDATIONS: readonly NewsletterRecommendation[] = [
  {
    id: 'mvdinsider',
    name: 'Montevideo Insider',
    url: 'https://mvdinsider.com',
    editions: {
      en: {
        from: '2026-11-29',
        text: "Uruguay's news in English, three times a day: the stories, the weather, the dollar and what's open.",
      },
      es: {
        from: '2026-11-29',
        until: '2026-12-31',
        text: 'las noticias de Uruguay en inglés, tres veces por día. Para pasarle a ese amigo extranjero que vive acá y todavía no lee en español.',
      },
      pt: {
        from: '2026-11-29',
        until: '2026-12-31',
        text: 'as notícias do Uruguai em inglês, três vezes por dia, para quem mora aqui e ainda não lê em espanhol.',
      },
    },
  },
  {
    id: 'javier-gutierrez-finanzas',
    name: 'El Lado Humano del Dinero',
    url: 'https://www.youtube.com/@JavierGutierrezFinanzas',
    editions: {
      es: {
        from: '2027-01-01',
        until: '2027-01-31',
        text: 'el canal de YouTube de Javier Gutiérrez sobre finanzas personales desde Uruguay: dónde dejar los ahorros, débito o crédito y los errores que más cuestan.',
      },
    },
  },
]

export const RECOMMENDATION_LABEL: Record<NewsletterLang, string> = {
  es: 'Te recomendamos',
  en: 'We recommend',
  pt: 'Recomendamos',
}

export interface ActiveRecommendation {
  name: string
  url: string
  text: string
  label: string
}

/** The mention an issue of this date and edition carries, or null. The first match wins. */
export function newsletterRecommendation(
  date: string,
  lang: NewsletterLang,
  list: readonly NewsletterRecommendation[] = NEWSLETTER_RECOMMENDATIONS
): ActiveRecommendation | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  for (const r of list) {
    const e = r.editions[lang]
    if (!e || date < e.from || (e.until && date > e.until)) continue
    return { name: r.name, url: r.url, text: e.text, label: RECOMMENDATION_LABEL[lang] }
  }
  return null
}
