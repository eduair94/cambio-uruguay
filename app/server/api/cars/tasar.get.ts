import {
  CAR_APPRAISAL_COMPARABLES,
  carAppraisalComparables,
  carAppraisalSubject,
  carAppraisalVersionRow,
  normalizeCarAppraisalQuery,
  type CarAppraisalResponse,
} from '../../../utils/carAppraisal'
import { carMarketSlugValid } from '../../../utils/cars'
import type { PublicCarListing, PublicCarMarketSnapshot } from '../../../utils/carsPublic'
import { carValuationRowKey, estimateCarValue } from '../../../utils/carsValuation'
import { CarCatalogModel } from '../../models/CarCatalog'
import { carDealerOfferFor } from '../../utils/carDealerOffer'
import { loadCarInsight } from '../../utils/carInsight'
import {
  carListingProjection,
  loadCarCatalogMeta,
  loadCarMarket,
  loadCarReport,
  publicCarRow,
} from '../../utils/cars'
import { withFacebookCovers } from '../../utils/facebookCovers'

/** Pares del mismo modelo y año ±1 que se leen para elegir los comparables que se muestran. */
const MAX_PEERS = 400
/** El análisis de un formulario puede esperar un poco más que el de una ficha: es lo que se pidió. */
const INSIGHT_TIMEOUT_MS = 6_000

/**
 * «¿Vale lo que te piden?» para un auto que no está en el directorio:
 * `/api/cars/tasar?modelo=<marketSlug>&anio=2018&km=85000&precio=11500`.
 *
 * Arma un aviso sintético con lo pedido y le corre el MISMO análisis que la ficha de un aviso
 * (`loadCarInsight` → `buildCarInsight`): un precio recibe el mismo veredicto, contra los mismos
 * avisos limpios, esté publicado o te lo estén ofreciendo en la puerta.
 *
 * Sin `precio` no hay veredicto: el análisis se corre igual sobre la mediana del tasador para dar
 * lo que cuesta tenerlo, y la respuesta lo dice en `priceFrom`.
 *
 * Los códigos, que no son lo mismo: 400 si falta el modelo o el año; 404 si el modelo no existe;
 * 503 sin caché si la base no contesta (nunca un 404: un negativo falso cacheado tapa el modelo);
 * 422 si no hay ni precio pedido ni cohorte para estimar uno — no hay nada que analizar.
 */
export default defineEventHandler(async (event): Promise<CarAppraisalResponse> => {
  const query = normalizeCarAppraisalQuery(getQuery(event))
  if (!query.model || !carMarketSlugValid(query.model) || query.year === null) {
    throw createError({ statusCode: 400, statusMessage: 'Faltan el modelo y el año' })
  }
  const year = query.year

  let market: PublicCarMarketSnapshot | null
  let freshDays: number
  try {
    market = await loadCarMarket(query.model)
    freshDays = (await loadCarCatalogMeta())?.freshDays ?? 4
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'El tasador no está disponible por ahora',
      cause: error,
    })
  }
  if (!market) throw createError({ statusCode: 404, statusMessage: 'Modelo no encontrado' })

  const report = await loadCarReport().catch(() => null)
  const version = carAppraisalVersionRow(market, year, query.version)
  const estimate = estimateCarValue(market, report?.data?.valuation ?? null, {
    year,
    km: query.km,
    rowKey: version ? carValuationRowKey(version) : null,
  })
  const priceUsd = query.priceUsd ?? estimate?.mid ?? null
  if (priceUsd === null) {
    setResponseHeader(event, 'cache-control', 'public, max-age=120, s-maxage=300')
    throw createError({
      statusCode: 422,
      statusMessage: 'No hay avisos suficientes de ese año para estimar un precio',
    })
  }

  const subject = carAppraisalSubject(
    market,
    { year, km: query.km, fuel: query.fuel },
    version,
    priceUsd
  )
  const fresh = new Date(Date.now() - freshDays * 86_400_000).toISOString()
  const [insight, dealerOffer, peers] = await Promise.all([
    loadCarInsight(subject, market, freshDays, INSIGHT_TIMEOUT_MS),
    carDealerOfferFor(market, {
      year,
      km: query.km,
      trim: version?.trim ?? null,
      engine: version?.engine ?? null,
      transmission: version?.transmission ?? null,
      priceUsd: query.priceUsd,
    }).catch(() => null),
    CarCatalogModel.find({
      marketSlug: market.slug,
      year: { $gte: year - 1, $lte: year + 1 },
      lastSeen: { $gte: fresh },
    })
      .select(carListingProjection)
      .limit(MAX_PEERS)
      .maxTimeMS(3_000)
      .lean()
      .then(rows => rows.map(row => publicCarRow(row as Record<string, unknown>)))
      .catch(() => [] as PublicCarListing[]),
  ])

  setResponseHeader(event, 'cache-control', 'public, max-age=120, s-maxage=600')
  return {
    subject,
    priceFrom: query.priceUsd === null ? 'estimado' : 'pedido',
    estimate,
    cohort: version ?? market.years.find(row => row.year === year) ?? null,
    market: {
      slug: market.slug,
      brand: market.brand,
      model: market.model,
      listings: market.listings,
    },
    insight,
    dealerOffer,
    comparables: await withFacebookCovers(
      carAppraisalComparables(
        peers,
        subject,
        new Date().getUTCFullYear(),
        CAR_APPRAISAL_COMPARABLES
      ),
      { link: 'permalink', photo: 'picture' }
    ),
  }
})
