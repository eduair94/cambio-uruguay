// GET /api/bankos/discounts?cards=brou_debit,itau_credit  (o ?banks=itau,brou)
//
// Los comercios con descuento para lo que el visitante tiene en el bolsillo — en vivo desde
// Bankos, o del snapshot del backend si Bankos está caído. Todo el trabajo pesado (fetch, caché,
// fallback, aplanado) vive en server/utils/bankos.
//
// `cards` es el parámetro correcto y `banks` quedó por compatibilidad. La diferencia no es
// cosmética: el emisor descuenta con crédito y con débito, y filtrar por emisor le devolvía a
// quien eligió "BROU Débito" los 1.224 locales de BROU cuando sólo 193 dan beneficio con débito
// (medido contra la API viva el 2026-09-02). El 84 % de lo que veía no le servía.
import {
  getDiscountCatalog,
  flattenForBanks,
  flattenForCards,
  brandCountForBanks,
  brandFactsFor,
  montevideoToday,
} from '../../utils/bankos'
import { getBrandLogoMap } from '../../utils/bankosBrandLogos'
import { BANKOS_BANKS, BANKOS_CARDS, type BankosDiscountsResponse } from '../../../utils/bankos'

const VALID = new Set(BANKOS_BANKS.map(b => b.id))
const VALID_CARDS = new Set(BANKOS_CARDS.map(c => c.id))

export default defineEventHandler(async (event): Promise<BankosDiscountsResponse> => {
  const q = getQuery(event)
  const cards = [
    ...new Set(
      String(q.cards ?? '')
        .trim()
        .split(',')
        .map(s => s.trim().toLowerCase())
        .filter(c => VALID_CARDS.has(c))
    ),
  ]
  const banks = cards.length
    ? [...new Set(BANKOS_CARDS.filter(c => cards.includes(c.id)).map(c => c.bankId))]
    : [
        ...new Set(
          String(q.banks ?? '')
            .trim()
            .split(',')
            .map(s => s.trim().toLowerCase())
            .filter(b => VALID.has(b))
        ),
      ]

  // No card selected yet: don't wake the (cold-starting) upstream just to return nothing.
  if (banks.length === 0) {
    return {
      source: 'cache',
      generatedAt: null,
      banks: [],
      brandsCount: 0,
      locationsCount: 0,
      items: [],
    }
  }

  // 30 min at the edge — matches the in-process catalog TTL; discounts change ~daily.
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=1800')
  return cachedDiscounts(cards.sort(), banks.sort(), montevideoToday())
})

/**
 * La respuesta armada, por combinación de tarjetas y por día, cinco minutos (y se sirve vieja
 * mientras se rearma). Aplanar el catálogo para dieciséis tarjetas y serializar ~5 MB costaba
 * 60–250 ms de servidor en CADA visita (medido el 19/12/2026: 0,33 s el pedido vacío contra
 * 0,39–0,58 s el real), y Cloudflare no cachea esta ruta. Va a la caché LRU de Nitro
 * (`storage.cache`, acotada en bytes). Una respuesta sin locales no se guarda: si la fuente
 * está caída, el próximo pedido vuelve a intentar.
 */
const cachedDiscounts = defineCachedFunction(buildDiscounts, {
  name: 'bankos-discounts',
  maxAge: 60 * 5,
  swr: true,
  staleMaxAge: 60 * 30,
  getKey: (cards: string[], banks: string[], today: string) =>
    `${cards.join(',')}|${banks.join(',')}|${today}`,
  validate: (entry: { value?: BankosDiscountsResponse }) => Boolean(entry.value?.items?.length),
})

async function buildDiscounts(
  cards: string[],
  banks: string[],
  today: string
): Promise<BankosDiscountsResponse> {
  const [{ catalog, source, sources, products }, logos] = await Promise.all([
    getDiscountCatalog(),
    getBrandLogoMap(),
  ])
  const rows = cards.length
    ? flattenForCards(catalog.data, cards, { brandOnly: true })
    : flattenForBanks(catalog.data, banks, { brandOnly: true })
  // Las marcas sin local viajan aparte: `items` es lo que se dibuja en el mapa.
  const items = rows.filter(row => !row.brandOnly)
  const brandOnly = rows.filter(row => row.brandOnly)
  const brandIds = new Set(rows.map(row => row.brandId))

  return {
    source,
    generatedAt: catalog.generatedAt,
    banks,
    // Contado sobre lo que de verdad se devuelve: con tarjetas elegidas, las marcas alcanzables
    // con ESAS tarjetas, no todas las del emisor.
    brandsCount: cards.length ? brandIds.size : brandCountForBanks(catalog.data, banks),
    locationsCount: items.length,
    items,
    sources,
    brandOnly,
    brandFacts: brandFactsFor(catalog.data, brandIds, banks, logos),
    products: products.filter(product => banks.includes(product.bankId)),
    today,
  }
}
