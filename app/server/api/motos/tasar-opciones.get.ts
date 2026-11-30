import { motoValuationClean, type MotoAppraisalOptionsResponse } from '../../../utils/motoValuation'
import { loadMotoValuationData } from '../../utils/motoValuation'

/**
 * Las opciones del formulario del tasador de motos. Sin parámetros, las marcas; con `?marca=`,
 * además los modelos de esa marca con su cilindrada mediana para prellenarla. Van de a una marca
 * porque todos juntos son cientos de modelos y pesaban 200 KB en el HTML de la página.
 *
 * Sale de los mismos avisos con que se tasa: un modelo que no tiene ningún aviso limpio hoy no
 * aparece, y entonces la persona elige «otro modelo» y tasa por marca y cilindrada.
 */
export default defineEventHandler(async (event): Promise<MotoAppraisalOptionsResponse> => {
  const brandSlug = String(getQuery(event).marca ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 80)
  try {
    const data = await loadMotoValuationData()
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=1800, stale-while-revalidate=86400'
    )
    return {
      generatedAt: data.generatedAt,
      listings: data.rows.filter(motoValuationClean).length,
      brands: data.options.map(brand => ({
        slug: brand.slug,
        name: brand.name,
        listings: brand.listings,
      })),
      models: data.options.find(brand => brand.slug === brandSlug)?.models ?? [],
      topModels: data.options
        .flatMap(brand =>
          brand.models.map(model => ({ name: `${brand.name} ${model.name}`, n: model.listings }))
        )
        .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'es'))
        .slice(0, 5)
        .map(model => model.name),
      coefficients: data.coefficients,
      accuracy: data.accuracy,
    }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'El tasador no está disponible por ahora',
      cause: error,
    })
  }
})
