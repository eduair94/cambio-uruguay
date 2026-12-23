import { dateLocale } from './format'
import type { PropertyCardMark } from './propertyCard'
import type { PropertyDealMark } from './propertyDealRank'

/** The verdict on a rental or sale card: one wording for both directories. */
export const propertyDealMessages = {
  es: {
    dealLine: '{pct} % bajo la mediana de {n} parecidas',
    dealAreaLine: '{pct} % bajo la mediana por m² de {n} parecidas',
    dealNote:
      'Comparada con avisos de la misma zona, tipo, dormitorios y superficie similar. Son precios pedidos, no una tasación.',
  },
  en: {
    dealLine: '{pct}% below the median of {n} similar homes',
    dealAreaLine: '{pct}% below the median per m² of {n} similar homes',
    dealNote:
      'Compared with adverts in the same area, of the same type, bedrooms and similar size. Asking prices, not an appraisal.',
  },
  pt: {
    dealLine: '{pct}% abaixo da mediana de {n} parecidos',
    dealAreaLine: '{pct}% abaixo da mediana por m² de {n} parecidos',
    dealNote:
      'Comparado com anúncios da mesma região, tipo, dormitórios e área semelhante. São preços pedidos, não uma avaliação.',
  },
} as const

export function propertyDealCardMark(
  deal: PropertyDealMark | undefined,
  t: (key: string, values: Record<string, unknown>) => string,
  locale: string
): PropertyCardMark[] {
  if (!deal) return []
  return [
    {
      id: 'deal',
      tone: 'good',
      icon: 'mdi-tag-outline',
      testid: 'property-card-deal',
      note: t('dealNote', {}),
      text: t(deal.basis === 'price_per_m2' ? 'dealAreaLine' : 'dealLine', {
        pct: new Intl.NumberFormat(dateLocale(locale), { maximumFractionDigits: 0 }).format(
          deal.pct
        ),
        n: deal.n,
      }),
    },
  ]
}
