// Los precios de dentista que el directorio leyó en el sitio de cada clínica (`currency-negocios`), con la
// forma que usa /precios-dentista-uruguay: una cadena es una sola clínica, y cada precio va con el
// tratamiento de la página que nombra, o con ninguno si no alcanza para saberlo.
//
// Módulo puro, sólo del servidor.
import { foldSearchText } from './bankosSearch'
import { dentalTreatment, type DentalLivePrice } from './dentalPrices'
import { joinSpanishList } from './entityPages'
import { negocioPath, type NegocioEntry, type NegocioPrice } from './negocios'
import { siteId } from './siteId'

type Option = readonly [treatment: string, words: RegExp]
const hits = (text: string, options: readonly Option[]) =>
  options.filter(([, words]) => words.test(text)).map(([treatment]) => treatment)
/** El único que nombra. Con dos no se sabe de cuál es el precio. */
const only = (found: readonly string[]) => (found.length === 1 ? found[0]! : null)

const TOOTH: readonly Option[] = [
  ['conducto-muela', /\b(molar|muela)/],
  ['conducto-premolar', /\bpremolar/],
  ['conducto-una-raiz', /\b(anterior|incisivo|canino)/],
]
/** Los servicios del directorio que acá son varios tratamientos, o que incluyen trabajos que no son el nuestro. */
const TREATMENT_OF: Readonly<Record<string, (text: string) => string | null>> = {
  consulta: text => {
    if (/urgenc|emergenc|\bcontrol|especiali|ortodon|implant|domicilio/.test(text)) return null
    return /pediatr|\bninos\b|infantil/.test(text) ? 'ninos' : 'consulta'
  },
  conducto: text => {
    const teeth = hits(text, TOOTH)
    return teeth.length ? only(teeth) : 'conducto'
  },
  corona: text => (/zircon/.test(text) ? 'corona' : null),
  implante: text =>
    only(
      hits(text, [
        ['implante', /\b(sin|no incluye) (la )?corona/],
        ['implante-corona', /(?<!\bno )\b(con|incluye) (la )?corona/],
      ])
    ),
  brackets: text =>
    only(
      hits(text, [
        ['brackets', /\b(instalac|colocac)/],
        ['brackets-control', /\bcontrol/],
      ])
    ),
  blanqueamiento: text =>
    only(
      hits(text, [
        ['blanqueamiento-casa', /\b(en casa|cubeta|domicili)/],
        ['blanqueamiento-consultorio', /\b(consultorio|led|laser)\b/],
      ])
    ),
  protesis: text => {
    if (/\bfij[ao]|\bimplante|\bambas\b|\blas dos\b|superior e inferior|\breparac/.test(text))
      return null
    const material = hits(text, [
      ['protesis-cromo', /\bcromo/],
      ['protesis-flexible', /\bflexible/],
    ])
    if (material.length) return only(material)
    return only(
      hits(text, [
        ['protesis-completa', /\bcomplet/],
        ['protesis-parcial', /\bparcial/],
      ])
    )
  },
  extraccion: text => (/quirurg|cirug|juicio|\bde leche/.test(text) ? null : 'extraccion'),
  'muela-de-juicio': text => (/\bretenid|\bimpactad/.test(text) ? 'muela-de-juicio' : null),
  limpieza: text => (/\bprofund|\braspa|\bcuretaje|periodon/.test(text) ? null : 'limpieza'),
  ninos: text => (/\bconsulta/.test(text) ? 'ninos' : null),
  plan: text =>
    only(
      hits(text, [
        ['plan-familiar', /\bfamilia|\b(integrantes|personas)\b/],
        ['plan-individual', /\bindividual|\b(una|1) persona\b/],
      ])
    ),
}

export function dentalTreatmentOf({
  service,
  label,
  quote,
}: Pick<NegocioPrice, 'service' | 'label' | 'quote'>): string | null {
  const own = TREATMENT_OF[service]
  if (own) return own(foldSearchText(`${label} ${quote}`))
  return dentalTreatment(service)?.key ?? null
}

/** Las sucursales de una cadena enlazan el mismo sitio: sus precios son uno solo, con todas las direcciones. */
export function dentalLivePrices(
  entries: readonly NegocioEntry[],
  { promos = true } = {}
): DentalLivePrice[] {
  const clinics = new Map<string, NegocioEntry[]>()
  for (const entry of entries) {
    if (!entry.siteReadAt || !entry.prices.length) continue
    const host = siteId(entry.website ?? entry.prices[0]!.url)
    clinics.set(host, [...(clinics.get(host) ?? []), entry])
  }
  return [...clinics.values()].flatMap(branches => {
    const [main] = branches.sort((a, b) => b.reviews - a.reviews)
    const prices = new Map<string, DentalLivePrice>()
    const all = (of: (entry: NegocioEntry) => string | null) =>
      joinSpanishList([...new Set(branches.map(entry => of(entry) ?? ''))])
    const clinic = {
      name: main!.name,
      address: all(entry => entry.address),
      city: all(entry => entry.locality ?? entry.department),
      ficha: negocioPath({ key: 'dentistas' }, main!.slug),
    }
    for (const { siteReadAt, prices: own } of branches)
      // Los cargados a mano no los leyó el directorio: no se confirman a sí mismos.
      for (const price of own.filter(({ seenAt }) => !seenAt)) {
        const { service, label, amount, currency, url } = price
        const treatment = dentalTreatmentOf(price)
        // Una cuota es un precio sólo de lo que se paga por mes.
        if (price.kind === 'mensual' && dentalTreatment(treatment)?.unit !== 'por mes') continue
        if (price.kind === 'promo' && !promos) continue
        const kind = price.kind === 'mensual' ? 'precio' : price.kind
        const id = [service, label, amount, currency, kind].join('|')
        if ((prices.get(id)?.readAt ?? '') >= siteReadAt!) continue
        prices.set(id, {
          service,
          treatment,
          label,
          amount,
          currency,
          kind,
          url,
          readAt: siteReadAt!,
          ...clinic,
        })
      }
    return [...prices.values()]
  })
}
