import {
  MOTO_APPRAISAL_COMPARABLES,
  estimateMotoValue,
  motoValuationPosition,
  normalizeMotoAppraisalQuery,
  type MotoAppraisalResponse,
} from '../../../utils/motoValuation'
import { loadCarFuelPrices } from '../../utils/carFuelPrices'
import { withFacebookCovers } from '../../utils/facebookCovers'
import { loadMotoValuationData, type MotoValuationData } from '../../utils/motoValuation'

/**
 * El tasador de motos: `/api/motos/tasar?marca=yamaha&modelo=ybr-125&anio=2019&km=25000&precio=1500`.
 *
 * Cuánto se pide hoy por motos como ésa y, si viene `precio`, dónde cae contra ese rango. La
 * escalera (modelo → marca + cilindrada → nada) y sus motivos están en `utils/motoValuation.ts`;
 * acá sólo se juntan los datos y se recorta lo que viaja.
 *
 * Una moto sin comparables NO es un error: la respuesta es 200 con `estimate: null` y el motivo en
 * `miss`, para que la página diga por qué en vez de mostrar un cartel de falla. Los errores son
 * otros: 400 sin marca o sin año, 404 si la marca no está en el catálogo, 503 sin caché si la base
 * no contesta.
 */
export default defineEventHandler(async (event): Promise<MotoAppraisalResponse> => {
  const query = normalizeMotoAppraisalQuery(getQuery(event))
  if (!query.brand || query.year === null) {
    throw createError({ statusCode: 400, statusMessage: 'Faltan la marca y el año' })
  }

  let data: MotoValuationData
  try {
    data = await loadMotoValuationData()
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'El tasador no está disponible por ahora',
      cause: error,
    })
  }
  const brand = data.options.find(option => option.slug === query.brand)
  if (!brand) throw createError({ statusCode: 404, statusMessage: 'Marca no encontrada' })
  const model =
    brand.models.find(
      option => option.slug === query.model && option.electric === query.electric
    ) ?? null

  const request = {
    brandSlug: brand.slug,
    modelSlug: model?.slug ?? null,
    displacement: query.displacement,
    electric: query.electric,
    year: query.year,
    km: query.km,
  }
  const result = estimateMotoValue(data.rows, request, data.coefficients, {
    nowYear: data.nowYear,
  })
  const estimate = result.estimate
  const shown = estimate?.comparables.slice(0, MOTO_APPRAISAL_COMPARABLES) ?? []
  const [fuel, rows] = await Promise.all([
    loadCarFuelPrices().catch(() => null),
    // Estas filas viajan sin el enlace al aviso: el id de Facebook sale de su clave.
    withFacebookCovers(
      shown.map(item => item.row),
      { link: 'key', photo: 'picture' }
    ),
  ])

  setResponseHeader(event, 'cache-control', 'public, max-age=120, s-maxage=600')
  return {
    generatedAt: data.generatedAt,
    brand: { slug: brand.slug, name: brand.name },
    model: model ? { slug: model.slug, marketSlug: model.marketSlug, name: model.name } : null,
    request: { ...request, priceUsd: query.priceUsd },
    estimate: estimate
      ? {
          ...estimate,
          comparables: shown.map((item, i) => ({
            row: rows[i]!,
            adjustedUsd: Math.round(item.adjustedUsd),
          })),
          prices: estimate.comparables
            .map(item => Math.round(item.adjustedUsd))
            .sort((a, b) => a - b),
        }
      : null,
    miss: result.miss,
    displacement: result.displacement,
    modelListings: result.modelListings,
    // Con el grupo ENTERO, antes de recortar: «más barata que 7 de cada 10» sale de todos.
    position:
      estimate && query.priceUsd !== null ? motoValuationPosition(query.priceUsd, estimate) : null,
    coefficients: data.coefficients,
    accuracy: data.accuracy,
    usdUyu: data.usdUyu && data.usdUyu > 0 ? data.usdUyu : null,
    fuel: fuel?.latest?.super95 != null ? { super95: fuel.latest.super95, asOf: fuel.asOf } : null,
  }
})
