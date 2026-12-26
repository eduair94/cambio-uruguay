// Framework-agnostic content + helpers for the editorial guides
// (`pages/guias/index.vue` and `pages/guias/[slug].vue`).
//
// This module is PURE (no Vue/Nuxt runtime, no global state, relative imports
// only) so it can be unit-tested in plain Node via vitest and reused by the
// pages, the server sitemap route, and the `validate` route guard without
// duplicating the catalogue or the lookup logic.
//
// The guide BODIES are intentionally Spanish-only: the audience is Uruguay. The
// pages render this content verbatim regardless of the active UI locale, while
// the surrounding chrome (nav labels, CTA, "última actualización") is i18n'd.

// The Reddit-mined economy/finance/legal guides live in their own module and
// are appended to the catalogue below (keeps this file focused on the core set).
import type { ContentBlock } from './contentBlocks'
import { jsonGuides } from '../contenido/guias'
import { billetesGuides } from './guidesBilletes'
import { consumoGuides } from './guidesConsumo'
import { coreGuides } from './guidesCore'
import { deudasGuides } from './guidesDeudas'
import { importacionGuides } from './guidesImportacion'
import { pagosGuides } from './guidesPagos'
import { patrimonioGuides } from './guidesPatrimonio'
import { politicaMonetariaGuides } from './guidesPoliticaMonetaria'
import { pobrezaGuides } from './guidesPobreza'
import { parejaGuides } from './guidesPareja'
import { primavera2026Guides } from './guidesPrimavera2026'
import { redditGuides } from './guidesReddit'
import { trabajoBpsGuides } from './guidesTrabajoBps'
import { tramitesGuides } from './guidesTramites'
import { verano2027Guides } from './guidesVerano2027'
import { viviendaGuides } from './guidesVivienda'
import { aumentoSalarialGuide } from './guideAumentoSalarial'
import { sucursalesItauCajaGuide } from './guideSucursalesItauCaja'
import { serviciosEnLineaDgiGuide } from './guideServiciosEnLineaDgi'
import { credencialCivicaGuide } from './guideCredencialCivica'
import { trabajarJubiladoGuide } from './guideTrabajarJubilado'
import { viviendasJubiladosBpsGuide } from './guideViviendasJubiladosBps'
import { despidoEmbarazoGuide } from './guideDespidoEmbarazo'
import { fertilidadFnrGuide } from './guideFertilidadFnr'
import { invertirEnUteGuide } from './guideInvertirEnUte'
import { panelesSolaresGuide } from './guidePanelesSolares'
import { cajaProfesionalesGuide } from './guideCajaProfesionales'
import { bonosGlobalesGuide } from './guideBonosGlobales'
import { periodoDePruebaGuide } from './guidePeriodoDePrueba'
import { bajaVehiculoGuide } from './guideBajaVehiculo'
import { constanciaDomicilioGuide } from './guideConstanciaDomicilio'
import { pirotecniaGuide } from './guidePirotecnia'
import { lactanciaEnElTrabajoGuide } from './guideLactanciaEnElTrabajo'

/** An optional comparison table rendered below a section's prose. */
export interface GuideTable {
  /** Column headers. The first column is the row label (left-aligned, no data-label). */
  headers: string[]
  /** Each row has exactly `headers.length` cells, first cell is the row label. */
  rows: string[][]
  /**
   * Optional external links for cells, keyed by the cell's exact text: a cell that names where
   * something is published («El acta de tu grupo, en la página del MTSS») renders as a link to it.
   * Clarity showed readers tapping such cells and getting nothing. Keys must match a cell
   * (`tests/unit/guides.test.ts`); values are absolute https URLs.
   */
  links?: Record<string, string>
}

/** A single titled section within a guide. `body` is plain prose (no markup). */
export interface GuideSection {
  /** Section heading, rendered as an `<h2>` on the guide page. */
  heading: string
  /** Section prose. May contain multiple sentences; rendered as a paragraph. */
  body: string
  /** Optional scannable comparison table, rendered after the prose. */
  table?: GuideTable
  /**
   * Optional internal links rendered right under this section's prose.
   *
   * The body is interpolated with `{{ }}`, so a tool named in the text is NOT clickable — a guide
   * that said "usá nuestra calculadora de impuestos de importación" left the reader with nowhere
   * to click. Put the destination here and it renders beside the paragraph that motivates it,
   * instead of only in the `related` chips at the very bottom. Enforced by
   * `tests/unit/guides.test.ts` ("guides link the tools they name").
   */
  links?: GuideLink[]
  /**
   * Optional pieces after the prose and the table: a list, a rule with its literal sentence, a note,
   * figures side by side (`utils/contentBlocks.ts`). `body` stays: it is the answer in plain text
   * that `/llms-full.txt`, the search index and the structured data read.
   */
  blocks?: readonly ContentBlock[]
}

/** An external source backing a guide's claims, rendered in a "Fuentes" card. */
export interface GuideSource {
  /** What the source says, in the reader's language. */
  label: string
  /** Absolute URL (http/https). */
  url: string
  /** Who publishes it, e.g. `'Correo Uruguayo'`. Shown after the label. */
  publisher?: string
}

/** A related internal link rendered at the foot of a guide. */
export interface GuideLink {
  /** Visible chip label. */
  label: string
  /** App-relative path (passed through `localePath`). */
  to: string
}

/** One step of a procedural guide, emitted as HowToStep JSON-LD. */
export interface GuideStep {
  /** Short imperative step name. */
  name: string
  /** One-sentence explanation of the step. */
  text: string
}

/** One question/answer pair, rendered as an FAQ block and emitted as FAQPage JSON-LD. */
export interface GuideFaq {
  /** The question, rendered as the FAQ item heading. */
  q: string
  /** The answer prose, one or more sentences. */
  a: string
}

/** A complete editorial guide, addressable at `/guias/{slug}`. */
export interface Guide {
  /** URL-safe identifier, unique across {@link guides} (e.g. `'comprar-dolares-mejor-precio'`). */
  slug: string
  /** H1 / document title. */
  title: string
  /** One-line summary used for meta description, cards and the OG subtitle. */
  description: string
  /** Short uppercase label shown on cards and the OG image (e.g. `'PRECIO'`). */
  tag: string
  /** ISO date (`YYYY-MM-DD`) of last review; drives `datePublished`/`dateModified`. */
  updatedAt: string
  /** Ordered body sections. */
  sections: GuideSection[]
  /** Optional guide-specific related links, shown in addition to the defaults. */
  related?: GuideLink[]
  /**
   * Optional ordered steps for procedural guides. When present, the page also
   * emits HowTo JSON-LD (in addition to Article) for AI step extraction.
   */
  steps?: GuideStep[]
  /**
   * Optional question/answer pairs. When present, the page renders an FAQ block
   * and emits FAQPage JSON-LD (in addition to Article) for AI Overview / rich results.
   */
  faqs?: GuideFaq[]
  /**
   * Optional primary sources, rendered as a "Fuentes" card at the foot of the guide. Use it on
   * any guide that states a legal figure (a franquicia cap, a rate, a deadline) so the reader can
   * check the number against the operator or the norm instead of trusting us.
   */
  sources?: GuideSource[]
  /**
   * Optional ids from `utils/affiliates.ts` (`payoneer`, `wise`, ...). The page renders an
   * `AffiliateLink` for each, BELOW the prose and only when runtimeConfig carries that partner's
   * URL — with an empty config the block does not exist. Only for partners the guide already
   * names and compares with public tariffs; the guide text never changes because of the link.
   */
  affiliateIds?: string[]
  /**
   * Una herramienta propia de la guía, debajo del encabezado. Hoy sólo la calculadora del aumento
   * de jubilaciones (`components/guides/JubilacionesEstimator.vue`), que es el brazo `b` del
   * experimento A/B `jubilaciones` (utils/abTests.ts): el CSS la muestra sólo en ese brazo.
   */
  widget?: 'aumento-jubilaciones'
  /**
   * La página raíz que se queda con la señal de búsqueda de esta guía, cuando las dos cubren la
   * MISMA intención y el sitio tenía dos URLs compitiendo por la misma consulta.
   *
   * Por qué existe y no se borra la guía: `tests/unit/slugCollision.test.ts` documenta el defecto
   * —`/<x>` y `/guias/<x>` las dos `index, follow`, las dos canónicas de sí mismas, las dos en el
   * sitemap, así que Google reparte entre ellas los enlaces internos, las impresiones y los clics—
   * y escribe el arreglo: la guía pasa a canónica HACIA la página y sale del sitemap, conservando
   * sus enlaces entrantes. Borrarla tiraría la señal que esos enlaces acumularon; consolidarla la
   * mueve a la URL que se queda.
   *
   * Con el campo puesto, `pages/guias/[slug].vue` emite `rel=canonical` y `og:url` hacia acá y se
   * declara `noindex, follow` (sigue pasando autoridad por sus enlaces), y
   * `server/api/__sitemap__/urls.get.ts` no la publica — las tres señales que una consolidación
   * necesita decir a la vez. Ruta del sitio, absoluta y sin dominio (`/impuesto-temu-uruguay`).
   */
  consolidatedInto?: string
}

/**
 * The full catalogue of guides. Order here is the order shown on `/guias`.
 *
 * Every entry is original, SEO-rich copy written for the Uruguayan market and
 * grounded in how Cambio Uruguay actually works (BCU data, 40+ casas de cambio,
 * refreshed roughly every 10 minutes; BILLETE/CABLE/TRANSFERENCIA for the public
 * vs INTERBANCARIO as a wholesale bank-only reference).
 */
export const guides: readonly Guide[] = [
  // The first ones, in `guidesCore.ts`.
  ...coreGuides,
  // Reddit-mined educational guides (alquiler, herencias, crédito, sueldo, reclamos,
  // inversión, jubilación...). Defined in `guidesReddit.ts`, appended here so
  // `getGuide`/`guideSlugs`/the sitemap/the search index pick them up for free.
  ...redditGuides,
  // Couple & family money guides (régimen patrimonial, separación de bienes,
  // unión concubinaria, dividir gastos, divorcio). Same free wiring.
  ...parejaGuides,
  // Tanda del 2026-09-13: 30 guías minadas de Reddit y de la cola de demanda del autocompletado
  // (pagos y bancos, deudas, trabajo y BPS, vivienda, trámites, consumo y auto). Cada módulo lo
  // redactó un agente que verificó en fuente primaria y lo revisó otro en modo adversarial.
  // Guardadas por `tests/unit/guidesRedditSep2026.test.ts`. Mismo cableado gratis.
  ...pagosGuides,
  ...deudasGuides,
  ...trabajoBpsGuides,
  ...viviendaGuides,
  ...tramitesGuides,
  ...consumoGuides,
  // Importación y aduana: el "impuesto Temu" (IVA de las compras web del exterior) y BFE Express.
  // Mismo cableado gratis; guardada por `tests/unit/guidesImportacion.test.ts`.
  ...importacionGuides,
  // Tanda del 2026-10-21: cómo saber si tengo deudas, comprar en Shein e IRPF de alquileres.
  // Guardadas por `tests/unit/guiasPrimavera2026*.test.ts`.
  ...primavera2026Guides,
  ...verano2027Guides,
  // El Impuesto al Patrimonio de las personas físicas, 2026-11-01: el impuesto de TENER, que el
  // sitio sólo nombraba como keyword de la página del impuesto a las RENTAS. Deliberadamente sin
  // tasa —el art. 53 la manda reducir cada año y ninguna publicación de la DGI imprime el
  // resultado—; el motivo entero está en la cabecera de `guidesPatrimonio.ts`.
  ...patrimonioGuides,
  // La Tasa de Política Monetaria del BCU, 2026-11-02: la cifra que cuatro archivos del sitio
  // usaban como parámetro de otra cuenta y ninguno contestaba. Su cuerpo se arma con plantillas
  // sobre `utils/monetaryPolicyRate.ts` porque el número escrito a mano ya envejeció una vez: el
  // COPOM lo subió el 8/10/2026 y tres páginas publicaron 5,75 % hasta hoy.
  ...politicaMonetariaGuides,
  // La línea de pobreza y la de indigencia del INE, 2026-11-15: la vara oficial del INGRESO, que
  // le faltaba al racimo que ya contestaba la misma pregunta desde el GASTO (vivir con 25.000,
  // vivir con el mínimo, los precios del SIPC). Su ángulo propio es que la línea NO es un número
  // sino doce: cambia con el tamaño del hogar, la región y —lo que casi nunca se nombra— si el
  // hogar ALQUILA. Cuerpo armado con plantillas sobre `utils/povertyLine.ts` por la misma razón
  // que la guía de la TPM; el detalle entero está en la cabecera de `guidesPobreza.ts`.
  ...pobrezaGuides,
  // El billete roto, manchado o entintado, 2026-11-24: la pregunta que el propio BCU publica en sus
  // preguntas frecuentes y contesta con una línea y un enlace a un ancla, donde el artículo que
  // decide está pegado entre circulares. Va como guía y no como página raíz por el motivo de la
  // guía de la historia laboral: `/guias/*` es una familia que el plan de ingreso ya valúa como
  // lectura larga, mientras una página raíz nueva pediría clasificarla en
  // `classes/revenueplan/value.ts`, que es backend y se despliega aparte. El detalle entero, con lo
  // que la norma NO dice, en la cabecera de `guidesBilletes.ts`.
  ...billetesGuides,
  // Qué sucursales de Itaú tienen caja, 2026-12-06: datos y test en `utils/itauSucursales.ts`.
  sucursalesItauCajaGuide,
  // El aumento salarial de enero, 2026-12-07: privados (pauta de la 11.ª ronda y el acta de cada
  // grupo), servicio doméstico, públicos y salario mínimo en una sola página. Lo que todavía no
  // se publicó (decreto de los públicos, salario mínimo, IPC del año) son constantes en `null` de
  // `utils/aumentoSalarial.ts`: la guía lo dice y cambia sola cuando se cargan.
  aumentoSalarialGuide,
  // Cómo entrar a los servicios en línea de la DGI, 2026-12-07: datos en `utils/serviciosEnLineaDgi.ts`.
  serviciosEnLineaDgiGuide,
  // Los bonos globales en circulación con cupón y vencimiento, 2026-12-12: datos en `utils/bonosGlobales.ts`.
  bonosGlobalesGuide,
  // La credencial cívica de la Corte Electoral, 2026-12-15: datos en `utils/credencialCivica.ts`.
  credencialCivicaGuide,
  // Trabajar estando jubilado (Ley 20.130), 2026-12-16: datos en `utils/trabajarJubilado.ts`.
  trabajarJubiladoGuide,
  // Viviendas del BPS para jubilados (Soluciones Habitacionales), 2026-12-17: datos en `utils/viviendasJubiladosBps.ts`.
  viviendasJubiladosBpsGuide,
  // Despido por embarazo y al volver de la licencia (Ley 11.577, art. 17), 2026-12-18: datos en `utils/despidoEmbarazo.ts`.
  despidoEmbarazoGuide,
  // Obligaciones negociables de UTE para el parque solar de Fray Bentos, 2026-12-18: datos en `utils/uteObligaciones.ts`.
  invertirEnUteGuide,
  // Cuándo convienen los paneles solares, 2026-12-22: los números salen de `utils/solarCalculator.ts`.
  panelesSolaresGuide,
  // Fertilización in vitro financiada por el FNR (Ley 19.167, copagos 2026), 2026-12-19: datos en `utils/fertilidadFnr.ts`.
  fertilidadFnrGuide,
  // Aportes a la Caja de Profesionales (tasa 2027, escala, opciones), 2026-12-19: datos en `utils/cajaProfesionales.ts`.
  cajaProfesionalesGuide,
  // Período de prueba (Ley 20.506 art. 10, Ley 18.065 art. 7, MTSS), 2026-12-20: datos en `utils/periodoDePrueba.ts`.
  periodoDePruebaGuide,
  // Lactancia en el trabajo (Decreto 234/018, Ley 19.530, Ley 19.121 art. 12), 2026-12-21: datos en `utils/lactanciaEnElTrabajo.ts`.
  lactanciaEnElTrabajoGuide,
  // Dar de baja un vehículo (cinco intendencias, SUCIVE 2027, Ley 16.871 art. 24), 2026-12-22: datos en `utils/bajaVehiculo.ts`.
  bajaVehiculoGuide,
  // Constancia de domicilio (Decretos 172/024 y 286/990, Agesic, MI), 2026-12-22: datos en `utils/constanciaDomicilio.ts`.
  constanciaDomicilioGuide,
  // Pirotecnia (Ley 20.246, Decreto 322/026 y normas de seis departamentos), 2026-12-24: datos en `utils/pirotecnia.ts`.
  pirotecniaGuide,
  // The ones written as JSON (`contenido/guias/*.json`, docs/app/CONTENIDO_SIN_BUILD.md).
  ...jsonGuides,
]

/**
 * Look up a guide by its slug.
 *
 * @returns the matching {@link Guide}, or `undefined` when no guide has that slug.
 */
export function getGuide(slug: string): Guide | undefined {
  return guides.find(guide => guide.slug === slug)
}

/** Every guide slug, in catalogue order. Used by the route guard and sitemap. */
export function guideSlugs(): string[] {
  return guides.map(guide => guide.slug)
}

/**
 * La ruta canónica de una guía: la suya, o la página raíz que la consolidó.
 *
 * Es la única cuenta de dónde vive la señal de una guía, para que la página, el sitemap y el test
 * de colisión no puedan separarse en silencio.
 */
export function guideCanonicalPath(slug: string, guide = getGuide(slug)): string {
  return guide?.consolidatedInto ?? `/guias/${slug}`
}

/** True cuando la guía cedió su señal a una página raíz (ver {@link Guide.consolidatedInto}). */
export function isGuideConsolidated(slug: string, guide = getGuide(slug)): boolean {
  return Boolean(guide?.consolidatedInto)
}
