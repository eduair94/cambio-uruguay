import type { H3Event } from 'h3'
import type { Model } from 'mongoose'
import { MotoCatalogModel } from '../models/MotoCatalog'
import { MotoCatalogMetaModel } from '../models/MotoCatalogMeta'
import type { DirectorySource } from './closedDirectory'
import { connectDb } from './db'
import { withFacebookCovers } from './facebookCovers'
import { ADVERT_CLAIM_LABELS, MOTO_ADVERT_CLAIMS, advertFilterList } from '../../utils/advertFacts'
import {
  MOTOS_PER_PAGE,
  MOTO_COLOR_LABEL,
  MOTO_DISPLACEMENT_BUCKETS,
  MOTO_FRESH_DAYS_FALLBACK,
  MOTO_FUEL_LABEL,
  MOTO_META_ID,
  MOTO_ROW_PROJECTION,
  MOTO_SELLER_LABEL,
  MOTO_SOURCE_LABEL,
  MOTO_TYPE_LABEL,
  motoCoverageOf,
  motoEmptyList,
  motoMatch,
  motoNormalizeQuery,
  motoSortSpec,
  type MotoFacet,
  type MotoListResponse,
  type MotoQuery,
} from '../../utils/motos'
import { multiFilterList } from '../../utils/multiFilter'
import type { MotoPublicCatalogMetaDoc, MotoPublicListing } from '../../utils/motosPublic'

/**
 * Un facet sobre el catálogo: cuántos avisos hay por cada valor de un campo, DENTRO del resto de
 * los filtros puestos (quien llama saca del filtro el campo que está contando, igual que
 * `/api/cars`). Un valor nulo o vacío nunca se publica como opción: "sin departamento" no es un
 * departamento, y ofrecerlo como filtro sería ofrecer una pregunta que el dato no contesta.
 */
async function motoFacet(
  model: Model<any>,
  match: Record<string, unknown>,
  field: string,
  limit: number,
  labelField?: string,
  /** Un segundo campo que va adelante de la etiqueta: «Honda Wave» cuando hay varias marcas. */
  prefixField?: string,
  /** El campo es una lista: el aviso cuenta una vez en cada valor. */
  list = false
): Promise<MotoFacet[]> {
  const rows = await model
    .aggregate<{
      _id: unknown
      label?: unknown
      prefix?: unknown
      electric?: boolean
      count: number
    }>([
      { $match: match },
      ...(list ? [{ $unwind: `$${field}` }] : []),
      {
        $group: {
          _id: `$${field}`,
          ...(labelField ? { label: { $first: `$${labelField}` } } : {}),
          ...(prefixField ? { prefix: { $first: `$${prefixField}` } } : {}),
          // Un modelo que sólo se vende eléctrico no tiene ficha a nafta: enlazarla sería un 404.
          ...(field === 'marketSlug'
            ? { electric: { $min: { $eq: ['$fuel', 'electrica'] } } }
            : {}),
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: limit },
    ])
    .option({ maxTimeMS: 10_000 })
  return rows
    .filter(row => typeof row._id === 'string' && row._id.trim().length > 0)
    .map(row => ({
      value: String(row._id),
      label:
        typeof row.label === 'string' && row.label
          ? `${typeof row.prefix === 'string' ? `${row.prefix} ` : ''}${row.label}`
          : String(row._id),
      count: row.count,
      ...(row.electric ? { electric: true as const } : {}),
    }))
}

/** Cuántos modelos ofrece el filtro. El catálogo tiene ~700, la mayoría con un solo aviso: sin una
 * marca elegida van los que más avisos tienen, y con ella, todos los suyos. */
const MOTO_MODELS_ANY_BRAND = 250
const MOTO_MODELS_OF_BRAND = 400

/** Los avisos que entran en la lista: los filtros, y el dato por el que se ordena. PURA. */
export function motosListMatch(
  query: MotoQuery,
  today: string,
  freshDays: number
): Record<string, unknown> {
  const match = motoMatch(query, today, freshDays)
  // "Menor cilindrada" y "menos km" no pueden abrir con los avisos sin el dato: en un orden
  // ascendente de Mongo el null va primero. La misma regla que autos con km y consumo.
  if (query.sort === 'cc_asc' || query.sort === 'cc_desc')
    match.displacement = { ...((match.displacement as object) || {}), $ne: null }
  if (query.sort === 'km_asc') match.km = { ...((match.km as object) || {}), $ne: null }
  return match
}

/**
 * El listado de `/motos-usadas-uruguay`: un AVISO por fila, con filtros y paginado.
 *
 * Tres decisiones que no son de forma:
 *
 * 1. **La ventana de frescura sale de la corrida, no de una constante de acá.** El job publica su
 *    propio `freshDays` en la meta; copiarlo del lado del app sería tener dos verdades y que la
 *    página listara avisos que el job ya dejó de contar (o al revés) sin que nadie lo note.
 * 2. **Un fallo de base NO es un 404 ni un 500**: devuelve la forma vacía con `cache-control:
 *    no-store` y `status: 'unavailable'`, como `/api/phones`. Un directorio vacío cacheado diez
 *    minutos porque Mongo parpadeó una vez esconde el catálogo entero durante esa ventana, y el
 *    500 rompería el SSR de la página.
 * 3. **Sin documento de corrida, `status: 'preparing'`**: el job todavía no publicó nada. La
 *    página tiene que poder decir "el relevamiento está arrancando" y no "no hay motos usadas en
 *    Uruguay" — que es afirmar algo que nadie midió.
 */
export async function motosListResponse(
  event: H3Event,
  raw: Record<string, unknown>,
  { model = MotoCatalogModel, sort }: DirectorySource = {}
): Promise<MotoListResponse> {
  const query = motoNormalizeQuery(raw)
  const today = new Date().toISOString().slice(0, 10)

  try {
    await connectDb()
    const metaDoc = (await MotoCatalogMetaModel.findOne({ key: MOTO_META_ID })
      .select({ _id: 0, key: 1, generatedAt: 1, meta: 1 })
      .lean()) as unknown as MotoPublicCatalogMetaDoc | null
    const coverage = motoCoverageOf(metaDoc?.meta ?? null)
    const freshDays = coverage?.freshDays ?? MOTO_FRESH_DAYS_FALLBACK
    const match = motosListMatch(query, today, freshDays)
    /** El filtro SIN uno de los criterios de texto: un facet que se contara con su propio filtro
     * puesto devolvería una sola opción con el total de la pantalla, y el lector no podría ver
     * cuántos avisos hay del otro lado de ese filtro. */
    const without = (
      field: 'departamento' | 'tipo' | 'combustible' | 'vendedor' | 'color' | 'fuente'
    ) => motoMatch({ ...query, [field]: '' }, today, freshDays)

    const [
      total,
      items,
      brands,
      models,
      departments,
      types,
      fuels,
      sellers,
      colors,
      // El MISMO orden que la lista de abajo: el 23/11/2026 `bands` y `sources` salieron cruzados a
      // producción por agregar la faceta de fuente en otra posición (motosApi.test.ts lo fija ahora).
      sources,
      bands,
      claims,
    ] = await Promise.all([
      model.countDocuments(match).maxTimeMS(10_000),
      model
        .find(match)
        // La galería la usa la ficha del aviso, no la tarjeta: fuera del listado.
        .select({ ...MOTO_ROW_PROJECTION, pictures: 0 })
        .sort(sort ?? motoSortSpec(query.sort))
        .skip((query.page - 1) * MOTOS_PER_PAGE)
        .limit(MOTOS_PER_PAGE)
        .maxTimeMS(10_000)
        .lean(),
      // La marca se cuenta sin el filtro de marca NI el de modelo: un modelo pertenece a una marca,
      // así que dejarlo puesto daría una sola marca con un solo número.
      motoFacet(
        model,
        motoMatch({ ...query, marca: '', modelo: '' }, today, freshDays),
        'brandSlug',
        60,
        'brand'
      ),
      // Con una marca elegida, el modelo solo; si no, con su marca adelante.
      motoFacet(
        model,
        motoMatch({ ...query, modelo: '' }, today, freshDays),
        'marketSlug',
        query.marca ? MOTO_MODELS_OF_BRAND : MOTO_MODELS_ANY_BRAND,
        'model',
        multiFilterList(query.marca).length === 1 ? undefined : 'brand'
      ),
      motoFacet(model, without('departamento'), 'department', 19),
      motoFacet(model, without('tipo'), 'type', 13),
      motoFacet(model, without('combustible'), 'fuel', 4),
      motoFacet(model, without('vendedor'), 'sellerType', 2),
      motoFacet(model, without('color'), 'color', 15),
      motoFacet(model, without('fuente'), 'source', 4),
      // Los tres tramos, cada uno con el resto de los filtros puestos: el panel dice cuántas hay en
      // cada uno antes de elegirlo. Son tres conteos sobre un catálogo de cientos de filas.
      Promise.all(
        MOTO_DISPLACEMENT_BUCKETS.map(async bucket => ({
          value: bucket.id as string,
          label: bucket.label as string,
          count: await model
            .countDocuments(
              motoMatch(
                { ...query, cilindrada: bucket.id, ccMin: null, ccMax: null },
                today,
                freshDays
              )
            )
            .maxTimeMS(10_000),
        }))
      ),
      // Con sus propios filtros puestos: se piden todos a la vez.
      motoFacet(
        model,
        motoMatch(query, today, freshDays),
        'advert.says',
        40,
        undefined,
        undefined,
        true
      ),
    ])

    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return {
      status: metaDoc ? 'ok' : 'preparing',
      generatedAt: coverage?.generatedAt ?? '',
      total,
      page: query.page,
      perPage: MOTOS_PER_PAGE,
      items: await withFacebookCovers((items ?? []) as unknown as MotoPublicListing[], {
        link: 'permalink',
        photo: 'picture',
      }),
      facets: {
        brands,
        models,
        departments,
        // Las etiquetas de tipo, motor y vendedor son catálogos cerrados: se traducen acá y no en
        // la plantilla, para que la misma palabra no se escriba en dos lados.
        types: types.map(facet => ({
          ...facet,
          label: MOTO_TYPE_LABEL[facet.value as keyof typeof MOTO_TYPE_LABEL] ?? facet.value,
        })),
        fuels: fuels.map(facet => ({
          ...facet,
          label: MOTO_FUEL_LABEL[facet.value as keyof typeof MOTO_FUEL_LABEL] ?? facet.value,
        })),
        sellers: sellers.map(facet => ({
          ...facet,
          label: MOTO_SELLER_LABEL[facet.value as keyof typeof MOTO_SELLER_LABEL] ?? facet.value,
        })),
        colors: colors.map(facet => ({
          ...facet,
          label: MOTO_COLOR_LABEL[facet.value] ?? facet.value,
        })),
        bands,
        sources: sources.map(facet => ({
          ...facet,
          label: MOTO_SOURCE_LABEL[facet.value] ?? facet.value,
        })),
        claims: advertFilterList(MOTO_ADVERT_CLAIMS).flatMap(claim => {
          const found = claims.find(facet => facet.value === claim)
          return found ? [{ ...found, label: ADVERT_CLAIM_LABELS[claim] }] : []
        }),
      },
      coverage,
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return motoEmptyList(query, 'unavailable')
  }
}
