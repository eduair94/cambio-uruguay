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
import { billetesGuides } from './guidesBilletes'
import { consumoGuides } from './guidesConsumo'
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
  {
    slug: 'conviene-comprar-dolares-hoy',
    title: '¿Conviene comprar dólares hoy en Uruguay?',
    description:
      'Si comprás, lo que pagás es la venta de la casa, y del mejor al peor puede haber varios pesos por dólar. Con plazo largo, escaloná y no adivines el piso.',
    tag: 'DECISIÓN',
    updatedAt: '2026-06-16',
    sections: [
      {
        heading: 'La pregunta correcta no es solo "a cuánto está"',
        body: 'Antes de comprar dólares conviene separar dos cosas distintas: el precio del dólar y tu necesidad concreta. El precio cambia todo el tiempo y nadie puede anticiparlo con certeza; en cambio, tu necesidad (un viaje, un ahorro, un pago en dólares) sí la conocés. La mayoría de las malas decisiones cambiarias no vienen de "comprar caro", sino de comprar con apuro, en el primer lugar a mano y sin comparar. La cotización del día es el punto de partida, no la respuesta completa.',
      },
      {
        heading: 'Qué mirar en la cotización antes de decidir',
        body: 'En Cambio Uruguay vas a ver, para cada casa de cambio, un precio de compra y uno de venta. Si vos comprás dólares, te importa el precio de venta de la casa (lo que te cobra por cada dólar). La diferencia entre comprar en el mejor y en el peor lugar puede ser de varios pesos por dólar, y en montos altos eso se vuelve dinero real. Nuestra plataforma reúne más de 40 casas de cambio con datos del Banco Central del Uruguay (BCU) actualizados aproximadamente cada 10 minutos, así que la foto que ves es muy cercana al mercado en vivo.',
        links: [
          { label: 'Si comprás dólares, mirá la venta', to: '/guias/comprar-dolares-mejor-precio' },
        ],
      },
      {
        heading: 'El spread: la pista que casi nadie mira',
        body: 'El "spread" es la brecha entre el precio de compra y el de venta. Un spread chico suele indicar un mercado líquido y competitivo; un spread grande significa que la casa se queda con más en cada operación. Comparar el spread entre casas te dice rápido dónde te conviene operar según vayas a comprar o a vender. Para una misma cotización de referencia, la casa con menor spread casi siempre te deja mejor parado.',
      },
      {
        heading: 'Tu horizonte importa más que el titular del día',
        body: 'Si necesitás los dólares la semana que viene, intentar "adivinar el piso" rara vez vale la pena: el costo de equivocarte supera al ahorro de acertar por unos centésimos. Si en cambio ahorrás en dólares a largo plazo, el ruido diario importa todavía menos y conviene una estrategia de compras escalonadas en el tiempo, que promedia el precio y baja el riesgo de comprar todo en un mal momento. Definir tu horizonte antes de mirar el precio evita decisiones emocionales.',
      },
      {
        heading: 'Errores frecuentes al comprar dólares hoy',
        body: 'Los tres errores más caros son: cambiar en aeropuertos o zonas turísticas (donde el precio suele ser peor), no comparar entre casas y asumir que tu banco siempre da la mejor cotización. También conviene distinguir el tipo de operación: el billete físico, la transferencia y el cable no cuestan lo mismo. Una operación informada empieza por comparar y por elegir el canal adecuado para lo que necesitás.',
      },
      {
        heading: 'Cómo usar Cambio Uruguay para decidir hoy',
        body: 'Entrá al comparador, fijate la cotización de venta más baja para el monto que querés cambiar y revisá el spread de esa casa. Si tu necesidad no es urgente, mirá también el histórico para entender si el precio de hoy está alto o bajo respecto de las últimas semanas. Con esos tres datos —mejor precio, spread y contexto— tenés una base sólida para decidir, sin depender de corazonadas.',
      },
    ],
  },
  {
    slug: 'billete-cable-transferencia',
    title: 'BILLETE es efectivo; CABLE va al exterior',
    description:
      'BILLETE es el efectivo en mano y suele pagar más spread; TRANSFERENCIA mueve saldos entre cuentas; CABLE va al exterior; el INTERBANCARIO no es público.',
    tag: 'TIPOS',
    updatedAt: '2026-06-16',
    sections: [
      {
        heading: 'Por qué el dólar tiene varios precios a la vez',
        body: 'Cuando mirás las cotizaciones notás que el "dólar" no tiene un único precio: cambia según cómo se mueva el dinero. No es lo mismo recibir billetes físicos que mover saldos entre cuentas o enviar fondos al exterior. Cada modalidad tiene costos operativos y riesgos distintos para la casa de cambio, y eso se refleja en el precio. Entender estos tipos es la diferencia entre comparar peras con peras y confundirte con un número que no aplica a tu caso.',
      },
      {
        heading: 'BILLETE: el dólar físico, en mano',
        body: 'El tipo BILLETE es la cotización del dólar en efectivo, los billetes físicos que retirás o entregás en la casa de cambio. Es la modalidad clásica para quien viaja o guarda efectivo. Como implica manejar, custodiar y trasladar dinero físico, suele tener un spread algo mayor que las operaciones electrónicas. Si tu plan es llevarte dólares en el bolsillo, BILLETE es la cotización que te aplica.',
      },
      {
        heading: 'TRANSFERENCIA: dólares que se mueven entre cuentas',
        body: 'La cotización TRANSFERENCIA aplica cuando la operación se hace por movimiento electrónico de fondos, sin billetes de por medio: acreditás o debitás dólares de una cuenta. Al no haber manejo de efectivo, suele ofrecer condiciones más afinadas que el billete. Es la modalidad típica para quien opera montos medianos o altos y prefiere no mover dinero físico.',
      },
      {
        heading: 'CABLE: dólares hacia o desde el exterior',
        body: 'CABLE se refiere a los dólares transferidos internacionalmente, es decir fondos que entran o salen del sistema financiero uruguayo hacia el exterior. El nombre es histórico (las transferencias "por cable"). Por los costos y tiempos de las operaciones transfronterizas, su precio puede diferir del dólar local. Es la cotización relevante cuando enviás o recibís dinero de afuera del país.',
      },
      {
        heading: 'eBROU: el dólar de la plataforma del BROU',
        body: 'eBROU hace referencia a operar a través de la plataforma digital del Banco República (BROU). Suele ofrecer cotizaciones competitivas para quienes tienen cuenta y operan en línea, evitando ir a una sucursal. Tené presente que para usar esta modalidad normalmente necesitás una cuenta habilitada en el banco; es una condición de la operación, no una "trampa" del precio.',
      },
      {
        heading: 'INTERBANCARIO: una referencia, no un precio para el público',
        body: 'El tipo INTERBANCARIO es la cotización mayorista a la que operan los bancos entre sí. Es una referencia de mercado muy útil para entender hacia dónde va el dólar, pero no es un precio al que vos, como persona, puedas comprar o vender. Lo mostramos como termómetro del mercado, no como una opción de operación. Para tus transacciones reales, mirá BILLETE, TRANSFERENCIA o CABLE según el caso.',
      },
      {
        heading: 'Cómo elegir el tipo correcto para tu operación',
        body: 'La regla práctica es simple: si vas a manejar efectivo, mirá BILLETE; si movés saldos entre cuentas dentro del país, mirá TRANSFERENCIA; si enviás o recibís fondos del exterior, mirá CABLE; y si operás por la plataforma del BROU, mirá eBROU. Usá INTERBANCARIO solo como contexto. Comparar el mismo tipo entre las más de 40 casas de cambio del comparador es la forma de encontrar realmente el mejor precio para lo que necesitás.',
      },
    ],
  },
  {
    slug: 'comprar-dolares-mejor-precio',
    title: 'Si comprás dólares, mirá la venta',
    description:
      'Si comprás, lo que te cuesta es la venta de la casa, no su compra. Compará la venta entre más de 40 casas, mirá el spread y evitá el aeropuerto.',
    tag: 'PRECIO',
    updatedAt: '2026-06-16',
    sections: [
      {
        heading: 'El mejor precio empieza por comparar',
        body: 'En Uruguay no existe un único precio del dólar: cada casa de cambio fija el suyo y la diferencia entre la mejor y la peor puede ser significativa. El primer hábito que ahorra dinero es comparar antes de operar. Cambio Uruguay reúne más de 40 casas de cambio con datos del BCU actualizados aproximadamente cada 10 minutos, así que en pocos segundos ves dónde está la cotización de venta más baja para comprar dólares.',
      },
      {
        heading: 'Mirá la venta, no la compra (si estás comprando)',
        body: 'Cuando vos comprás dólares, la casa te los vende: por eso el número que te importa es el precio de venta de la casa, no el de compra. Es un detalle que confunde a mucha gente y lleva a comparar la columna equivocada. Filtrá y ordená por el precio de venta más bajo para tu monto, y vas a estar mirando exactamente lo que te va a costar la operación.',
      },
      {
        heading: 'Entendé el spread antes de elegir',
        body: 'El spread —la brecha entre compra y venta— te dice cuánto se queda la casa en cada operación. Dos casas pueden tener una cotización parecida pero spreads distintos; la de menor spread suele dejarte mejor parado. Mirar el spread te protege de elegir un lugar que parece barato en un número pero te castiga en el otro lado de la operación.',
      },
      {
        heading: 'Elegí el canal adecuado: billete, transferencia o cable',
        body: 'El mismo dólar cuesta distinto según el canal. El billete físico suele tener un spread mayor por el manejo de efectivo; la transferencia entre cuentas suele ser más afinada; el cable aplica para operaciones con el exterior. Plataformas digitales como eBROU pueden ofrecer condiciones preferenciales si tenés cuenta. Elegir el canal correcto para tu necesidad puede ahorrarte más que cambiar de casa de cambio.',
      },
      {
        heading: 'Cuidado con comisiones, mínimos y zonas turísticas',
        body: 'Un buen precio nominal puede esfumarse con comisiones, montos mínimos poco convenientes o condiciones especiales. Antes de cerrar, confirmá que la cotización que viste sea la que efectivamente te aplican para tu monto y modalidad. Y evitá cambiar en aeropuertos o zonas turísticas: la comodidad se paga con un precio claramente peor. Operar en una casa comparada del mercado formal casi siempre rinde mejor.',
      },
      {
        heading: 'Para montos grandes, conviene negociar',
        body: 'En operaciones importantes muchas casas mejoran la cotización si se la pedís directamente, sobre todo por transferencia. No está de más consultar: el peor escenario es que te mantengan el precio publicado. Llevar como referencia el mejor precio que viste en el comparador te da un argumento concreto para negociar y te evita aceptar la primera cifra.',
      },
      {
        heading: 'Tu rutina de compra en tres pasos',
        body: 'Resumiendo: primero compará en Cambio Uruguay y quedate con la venta más baja para tu monto; segundo, revisá el spread y elegí el canal (billete, transferencia, cable o eBROU) que corresponde a tu caso; tercero, confirmá comisiones y, si el monto es alto, negociá. Con esa rutina simple comprás dólares al mejor precio disponible sin depender de la suerte ni del primer lugar que encontrás.',
      },
    ],
    steps: [
      {
        name: 'Compará entre casas de cambio',
        text: 'Entrá al comparador de Cambio Uruguay y mirá el precio de venta del dólar en más de 40 casas de cambio.',
      },
      {
        name: 'Quedate con la venta más baja',
        text: 'Si estás comprando, lo que te importa es el precio de venta: elegí la casa con el menor para tu monto.',
      },
      {
        name: 'Revisá el spread y elegí el canal',
        text: 'Fijate el spread (diferencia entre compra y venta) y elegí billete, transferencia, cable o eBROU según tu operación.',
      },
      {
        name: 'Evitá comisiones y zonas turísticas',
        text: 'Confirmá que no haya comisiones ni montos mínimos, y evitá cambiar en aeropuertos o zonas turísticas.',
      },
      {
        name: 'Operá (y negociá si el monto es alto)',
        text: 'Hacé la operación en la casa con el mejor precio; para sumas grandes, consultá si te mejoran la cotización.',
      },
    ],
  },
  {
    slug: 'mejor-momento-cambiar-divisas',
    title: 'Cambiá en día hábil y horario de mercado',
    description:
      'Fuera del día hábil y el horario bancario los precios quedan congelados en la última referencia y operan menos casas. Adivinar el piso falla: escaloná.',
    tag: 'TIMING',
    updatedAt: '2026-06-16',
    sections: [
      {
        heading: 'Dos preguntas distintas: cuándo en el día y cuándo en el mes',
        body: 'El "mejor momento" tiene dos capas. Una es operativa: a qué hora y qué día conviene operar para tener buenos precios y casas abiertas. La otra es estratégica: si conviene esperar a que el dólar baje o comprar ya. La primera tiene respuestas bastante claras; la segunda depende de pronosticar el mercado, algo que ni los profesionales hacen con certeza. Separarlas evita frustraciones.',
      },
      {
        heading: 'Horarios y días hábiles: el mercado tiene su ritmo',
        body: 'El mercado cambiario uruguayo se mueve principalmente en días hábiles y en horario bancario. Durante esas horas las cotizaciones se actualizan con más frecuencia y reflejan mejor la oferta y demanda. Fuera de ese horario, en fines de semana o feriados, los precios suelen quedar "congelados" en la última referencia y hay menos casas operando. Si podés elegir, operar en pleno día hábil te da el mercado más representativo.',
      },
      {
        heading: 'Volatilidad: cuándo el precio se mueve más',
        body: 'Hay momentos de mayor movimiento: aperturas de mercado, días con datos económicos relevantes o noticias que afectan al peso y al dólar. En esos tramos el precio puede oscilar más, lo que es oportunidad y riesgo a la vez. Si no seguís el mercado de cerca, no necesitás cronometrar estos momentos; alcanza con comparar bien cuando vayas a operar y evitar decidir en caliente apenas salta una noticia.',
      },
      {
        heading: 'Por qué intentar "adivinar el piso" suele fallar',
        body: 'Esperar el mínimo perfecto es tentador pero costoso: si te equivocás, el ahorro potencial se transforma en pérdida, y el estrés de vigilar el precio todos los días rara vez se justifica. Para la mayoría de las personas, el momento de cambiar lo define la necesidad real (un viaje, un pago, un ahorro), no un pronóstico. Aceptar que no se puede temporizar el mercado con precisión es, paradójicamente, la decisión más rentable.',
      },
      {
        heading: 'Compras escalonadas: bajar el riesgo del timing',
        body: 'Si ahorrás en dólares de forma recurrente, una estrategia simple y efectiva es comprar de a poco y en distintos momentos en lugar de todo de una vez. Así promediás el precio y reducís el riesgo de haber comprado todo en un mal día. Esta táctica —comprar por tramos— le quita peso a la pregunta del "mejor momento", porque ya no apostás todo a una sola fecha.',
      },
      {
        heading: 'La regla práctica para la mayoría',
        body: 'Si tu necesidad no es urgente, operá en día hábil y horario de mercado, compará en Cambio Uruguay para quedarte con el mejor precio y, si el monto es grande o recurrente, escaloná las compras. Mirá el histórico para tener contexto, pero no dejes que el deseo de adivinar el piso te paralice. El mejor momento para la mayoría es el momento en que ya comparaste y tu necesidad lo pide.',
      },
    ],
  },
  {
    slug: 'comprar-online-exterior-impuestos',
    title: 'Compras del exterior: USD 800 al año o 60 %',
    description:
      'USD 800 al año y 3 envíos de franquicia; por fuera, el 60 % del régimen simplificado. Y un piso de USD 20 de IVA por envío que a una compra chica le pesa.',
    tag: 'IMPORTACIÓN',
    updatedAt: '2026-08-15',
    sections: [
      {
        heading: 'El régimen de envíos postales: la vía habitual para compras online',
        body: 'Cuando comprás en una tienda del exterior y te lo envían "puerta a puerta", la operación entra por el régimen de envíos postales internacionales. Es el camino más común para compras personales sin fines comerciales, y tiene reglas propias distintas a la importación formal. Conocerlas antes de comprar evita sorpresas al momento de recibir el paquete y pagar para liberarlo.',
      },
      {
        heading: 'Da igual si llega por el Correo o por un courier',
        body: 'Mucha gente cree que hay dos regímenes distintos según quién te traiga el paquete. No los hay: el Decreto 50/026 regula en su artículo 1 los envíos en los que intervienen los operadores postales "públicos o privados", así que el Correo Uruguayo y un courier privado comparten el mismo régimen, el mismo tope anual y el mismo contador de franquicia, que es único por persona y se consulta en la web de la Aduana. Sí conviene saber cómo llega tu paquete, porque cambia el precio, el plazo y el trámite: los envíos exprés son únicamente los EMS (Express Mail Service y Casilla Mía), con seguimiento que empieza con E; los no exprés son las modalidades PP y SIMPLE, con seguimiento de dos letras + nueve números + dos letras. Si llega por el Correo, la declaración la hacés vos en la web del Correo; si llega por un courier privado, la gestiona el courier.',
        links: [
          { label: 'Comparar couriers de Uruguay', to: '/couriers-uruguay' },
          { label: 'Franquicia y aduana: las reglas', to: '/franquicia-aduana-uruguay' },
        ],
      },
      {
        heading: 'Cuidado con los topes por envío que todavía circulan',
        body: 'Hasta el 30 de abril de 2026 el tope dependía de la modalidad: USD 50 por envío si llegaba por correo no exprés y USD 200 si era exprés, según los artículos 3 y 4 del Decreto 356/014. Ese decreto quedó derogado por el artículo 19 del Decreto 50/026, y la tabla oficial del MEF ubica esos dos números en la columna "hasta 30/04/2026". El problema es que siguen publicados: la página del Correo Uruguayo donde declarás tu compra los repite en su paso 3 y después se contradice en el paso 4, y la página de "Encomiendas Postales" de la Aduana suma un mínimo de USD 10 que también quedó viejo. Si al declarar te niegan la franquicia por uno de esos topes, reclamá citando el Decreto 50/026 y la guía del MEF del 24 de abril de 2026.',
      },
      {
        heading: 'La franquicia anual de USD 800',
        body: 'Desde mayo de 2026 rige una franquicia anual de hasta USD 800 por persona, que se puede usar hasta 3 veces al año, con un máximo de 20 kg por envío. Lo que entra dentro de la franquicia queda exento de aranceles, pero igual paga IVA: 22% para la mayoría de los productos, 10% para los que están en la tasa mínima (los medicamentos, por ejemplo) y nada para los que están exonerados, como los libros y el material educativo, que por el artículo 41 del Título 10 y el artículo 8 literal C de la Ley 15.913 están libres de todo tributo nacional, gravámenes aduaneros y tasas consulares. A eso se suman dos casos exentos de todo tributo: las compras de origen estadounidense de hasta USD 200 (acuerdo TIFA), siempre que el vendedor que factura figure en el registro de empresas extranjeras de la Aduana, y los obsequios familiares. Ojo con el piso, porque cambia la cuenta: el IVA de un envío postal no puede ser inferior a USD 20 por envío (Título 10 del T.O. 2023, art. 13 literal B, inciso agregado por el art. 660 de la Ley 20.446, y RG DNA 11/2026), salvo que el envío esté integrado exclusivamente por bienes exonerados. O sea que con franquicia una compra chica no paga "22% y listo": por debajo de USD 90,91 a la tasa básica —o de USD 200 a la mínima— pagás igual los USD 20. Hay que decirlo con todas las letras porque ni el MEF ni la Aduana lo mencionan al explicar la franquicia en sus preguntas frecuentes: ahí el mínimo aparece sólo asociado al 60%. La franquicia exige además ser mayor de edad, con documento uruguayo, para uso personal y pagando con una tarjeta internacional o dinero electrónico cuyo titular seas vos y que además seas el destinatario. Y no todo consume cupo: los libros y los medicamentos de uso personal —estos últimos, con la debida autorización del Ministerio de Salud Pública— quedan fuera del tope de USD 800 y de los 3 envíos (Decreto 50/026 art. 4 y RG DNA 11/2026 num. 26). Eso no sale solo: la declaración lleva un campo de tipo de envío y los libros van por el código J/01, "Material al amparo de la Ley N.º 15.913/87" (RG DNA 11/2026 num. 28 lit. c), mientras que lo que marca el operador por defecto es la franquicia. Y preparate para pelearla, porque la excepción no aparece en las preguntas frecuentes del MEF ni en las de la Aduana, y una noticia oficial de la propia Aduana de abril de 2026 dice, sin mencionarla, que todos los envíos de franquicia consumen tanto el cupo en dólares como el de los 3 envíos. La clave es que es anual: conviene administrarla y no agotarla en una compra chica si pensás traer más cosas.',
      },
      {
        heading: 'El régimen simplificado: 60% sobre el valor',
        body: 'Para los envíos que no van por la franquicia está el régimen simplificado o prestación única, que aplica una tasa única del 60% sobre el valor de la compra, con un mínimo de USD 20 por envío. No es un castigo automático: la Ley 20.446 (art. 627) dice que el titular "podrá optar" por pagarla, y lo que está exonerado por ley —los libros y el material educativo— no pasa a pagar 60% por no usar la franquicia. Es un cálculo sencillo: si traés algo por fuera de la franquicia, multiplicá el valor por 0,60 para estimar el impuesto, y si da menos de USD 20, pagás USD 20. Ese piso de USD 20 no es exclusivo de este régimen: desde 2026 el IVA de un envío postal tiene un mínimo del mismo monto, así que en compras chicas el "ahorro" de usar la franquicia es menor de lo que parece. Se aplica al envío entero, nunca al excedente, y no se le suma IVA aparte. A diferencia de la franquicia, no tiene límite de veces al año y sí admite mercadería para revender. A ese costo hay que sumarle el flete y los cargos del courier.',
      },
      {
        heading: 'Cómo estimar el costo total antes de comprar',
        body: 'El costo final de una compra online no es solo el precio del producto: sumá el envío, los impuestos que correspondan y los cargos del courier. Hacer la cuenta antes de comprar te dice si realmente conviene traerlo del exterior o si conseguís algo similar en plaza a un precio competitivo una vez cargados todos los costos.',
      },
      {
        heading: 'Usá la calculadora de impuestos de importación',
        body: 'Para no hacer las cuentas a mano, nuestra calculadora de impuestos de importación te permite ingresar el valor, elegir si aplicás la franquicia y ver el impuesto y el costo total estimado, tanto para el régimen courier como para el general. Si traés varias cosas de una, el carrito de importación hace la cuenta del envío completo. Recordá que son valores de referencia: verificá siempre las condiciones vigentes con Aduanas y tu courier antes de comprar.',
        links: [
          {
            label: 'Calculadora de impuestos de importación',
            to: '/herramientas/calculadora-impuestos-importacion',
          },
          { label: 'Carrito de importación', to: '/herramientas/carrito-importacion' },
        ],
      },
    ],
    related: [
      { label: 'Franquicia y aduana: ¿pagás IVA?', to: '/franquicia-aduana-uruguay' },
      { label: 'Couriers de Uruguay', to: '/couriers-uruguay' },
      { label: 'Problemas con la aduana', to: '/problemas-con-la-aduana-uruguay' },
      {
        label: 'Cómo importar de AliExpress',
        to: '/guias/importar-de-aliexpress-a-uruguay',
      },
      { label: 'Comprar en Amazon desde Uruguay', to: '/guias/comprar-en-amazon-desde-uruguay' },
    ],
    faqs: [
      {
        q: '¿El flete y el seguro cuentan para el tope de USD 800?',
        a: 'Cuentan si figuran en el comprobante de compra. El Correo Uruguayo lo dice expresamente: si el flete aparece descrito en la factura comercial, se cuenta dentro del monto considerado para el uso de la franquicia, y lo mismo con el seguro. El flete que un courier te factura por separado no integra ese valor: se suma a tu costo total, pero no a la base sobre la que se calculan los impuestos.',
      },
      {
        q: '¿Qué pasa si el vendedor manda mi compra en varios paquetes?',
        a: 'Cada paquete necesita su propia declaración, aunque compartan la misma factura, y cada uno cuenta como un envío. Es decir que una sola compra dividida en tres paquetes puede consumirte los tres usos de franquicia del año. Si podés, pedile al vendedor que lo despache junto.',
      },
      {
        q: '¿Qué no puedo traer por este régimen?',
        a: 'Nada gravado por IMESI: bebidas alcohólicas, bebidas concentradas sin alcohol y suplementos concentrados, tabaco y cigarrillos, aceites y grasas lubricantes, vehículos, perfumería, cosméticos como el maquillaje y máquinas de afeitar (Decreto 96/990, art. 27). Cuidado con meter toda la cosmética en la misma bolsa: ese mismo artículo deja expresamente fuera del IMESI al jabón de tocador, la pasta dentífrica, el desodorante, el talco, el champú, el agua colonia y el protector solar registrado ante el MSP, así que esos productos no quedan afuera del régimen postal por ese motivo. Tampoco podés traer por correo semillas, plantas, frutas y verduras frescas, animales vivos, alimentos de origen animal, fertilizantes ni plaguicidas: la Resolución MGAP 1.720/021 los prohíbe en encomienda o correo, sin franja de uso personal y sin ningún trámite que una persona física pueda hacer para habilitarlos. Sumá lo prohibido por seguridad (inflamables, gases comprimidos, explosivos, corrosivos) y las armas, que según la Aduana no entran por este canal. Las baterías de litio sueltas son otra cosa: no hay prohibición aduanera uruguaya, es una restricción del transporte aéreo (IATA/OACI) y una política propia del Correo Uruguayo, que no las admite en envíos internacionales. Y hay casos con trámite previo: los lentes de sol se limitan a dos unidades por única vez, con trámite pago en VUCE y declaración jurada de un técnico óptico habilitado. Por encima de 20 kg o de USD 800 el envío sale del régimen y necesita despachante de aduana.',
      },
      {
        q: '¿Qué pasa si no declaro o no pago?',
        a: 'El envío queda retenido por la Aduana y se te acumulan demoras y costo de depósito. Pasados 30 días de retenido, el Correo advierte que se declara en abandono; la Ley 20.446 (art. 631) fija 30 días desde el ingreso cuando hubo incumplimiento y no pagaste los tributos, y 90 días si simplemente no lo retiraste. La mercadería abandonada se remata. Y declarar mal el valor o el origen tiene sanción propia: multa del doble de los tributos que correspondían (art. 632).',
      },
    ],
    sources: [
      {
        label:
          'Decreto 50/026 — art. 1 (operadores postales públicos o privados), art. 3 (franquicia, obsequio familiar), art. 5 (valor de factura), art. 19 (deroga el 356/014)',
        url: 'https://www.impo.com.uy/bases/decretos/50-2026',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 20.446 art. 627 — prestación única del 60%, mínimo USD 20, sin despachante',
        url: 'https://www.impo.com.uy/bases/leyes/20446-2025/627',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 20.446 art. 660 — agrega al art. 13 del Título 10 el mínimo de USD 20 de IVA por envío postal, salvo envío integrado exclusivamente por bienes exonerados',
        url: 'https://www.impo.com.uy/bases/leyes/20446-2025/660',
        publisher: 'IMPO',
      },
      {
        label:
          'Título 10 del T.O. 2023 art. 41 — importación de material educativo y obras, exonerada de todo tributo nacional',
        url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/41_T10',
        publisher: 'IMPO',
      },
      {
        label:
          'RG DNA 11/2026 — num. 26 (libros y medicamentos fuera del cupo), num. 27 (mínimo de USD 20 de IVA) y num. 28 (códigos de tipo de envío: H prestación única, lit. a; G franquicia, lit. b; J exceptuados, lit. c)',
        url: 'https://www.aduanas.gub.uy/innovaportal/file/28447/1/rg-11_2026.pdf',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label:
          'RG DNA 26/2026 — registro de empresas extranjeras de EE.UU.: alta de oficio y a pedido del operador postal, lista publicada por la DNA (vigente desde el 5/10/2026)',
        url: 'https://www.aduanas.gub.uy/innovaportal/file/28724/1/rg-26-2026-exoneracion-iva-encomiendas-postales.pdf',
        publisher: 'Dirección Nacional de Aduanas',
      },
      {
        label:
          'Decreto 96/990 art. 27 — grava cosméticos, perfumería y máquinas de afeitar; no grava jabón de tocador, dentífrico, desodorante, champú ni protector solar registrado',
        url: 'https://www.impo.com.uy/bases/decretos/96-1990/27',
        publisher: 'IMPO',
      },
      {
        label:
          'Resolución MGAP 1.720/021 — nómina de productos que no pueden ingresar por encomienda o correo',
        url: 'https://www.gub.uy/ministerio-ganaderia-agricultura-pesca/comunicacion/publicaciones/nomina-productos-autorizados-ingresar-pais',
        publisher: 'MGAP',
      },
      {
        label: 'Guía de preguntas frecuentes del régimen de envíos postales y franquicias',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/guia-preguntas-frecuentes-sobre-regimen-envios-postales-franquicias',
        publisher: 'MEF',
      },
      {
        label:
          'Preguntas frecuentes sobre encomiendas internacionales: obsequio familiar, IMESI, flete y seguro, varios paquetes, medio de pago',
        url: 'https://www.correo.com.uy/sobre-encomiendas-internacionales',
        publisher: 'Correo Uruguayo',
      },
      {
        label:
          'Cómo declarar su compra u obsequio (ojo: su paso 3 todavía publica los topes derogados de USD 50 y USD 200 por envío)',
        url: 'https://www.correo.com.uy/como-declarar-su-compra-u-obsequio',
        publisher: 'Correo Uruguayo',
      },
    ],
  },
  {
    slug: 'enviar-recibir-dinero-exterior',
    title: 'Cobrar del exterior: el costo es al retirar',
    description:
      'Recibir casi no cuesta; sacarlo sí: Payoneer 1,2 % a 4 % al banco, Wise USD 22,37 por USD 1.000, PayPal $ 200 y las plataformas de contrato (16/9/2026).',
    tag: 'COBRAR',
    updatedAt: '2026-09-16',
    // Los dos socios que la guía compara por nombre y con tarifas públicas. Sin URL en
    // runtimeConfig no se dibuja nada (utils/affiliates.ts).
    affiliateIds: ['payoneer', 'wise'],
    sections: [
      {
        heading: 'Las tres vías por las que te llega la plata',
        body: 'Cuando una empresa o un cliente del exterior te paga, el dinero puede entrar por tres caminos y el costo cambia muchísimo entre ellos. El primero es la transferencia bancaria internacional por la red SWIFT, directo a tu cuenta uruguaya: es la única vía que te puede dejar dólares en una caja de ahorro, y también la que suma comisiones de bancos que vos no elegiste. El segundo es una cuenta receptora en una plataforma, Payoneer, Wise o PayPal, donde el dinero queda en dólares o euros y el costo real recién aparece cuando lo bajás a Uruguay. El tercero es la plataforma de contrato, tipo Deel, Remote u Ontop, que suele pagar por transferencia local y te ahorra el problema, salvo que pidas cobrar en otra moneda. Prex no es una cuarta vía: no recibe nada del exterior, es el último salto de las otras.',
      },
      {
        heading: 'La comparativa, en una tabla',
        body: 'La tabla junta las seis vías con lo que cada proveedor publica al 16 de setiembre de 2026. Leéla mirando dos columnas a la vez, porque el error clásico es quedarse en una: casi ninguna vía te cobra fuerte al recibir y casi todas te cobran al sacar. Payoneer no cobra nada por acreditarte en la misma moneda y después se lleva hasta el 4 % en el retiro; Wise es al revés, recibir es gratis y todo el costo está en el envío hacia acá. Donde dice no publica no es un olvido nuestro: es que la cifra no está en la web del proveedor y sale recién del cotizador o de la pantalla de confirmación. Y falta una columna que no se puede tabular, el tipo de cambio con el que te convierten, que más abajo tiene su propia sección.',
        table: {
          headers: [
            'Vía',
            'Qué te cobran por recibir',
            'Qué te cobran por sacarlo',
            'En qué moneda te queda',
            'Cuánto demora',
          ],
          rows: [
            [
              'Payoneer',
              'gratis en la misma moneda de tu cuenta receptora; 1 % (mínimo USD 1) si la moneda es distinta; de un marketplace, varía según el marketplace',
              '1,2 % a 4 % a banco local (mínimo de hasta USD 20); 2 % a Prex (mínimo USD 10); USD 3,15 más la comisión del cajero',
              'pesos al banco uruguayo y a Prex; dólares sólo eligiendo la moneda en el cajero',
              'instantáneo a Prex; 1 a 3 días hábiles al banco',
            ],
            [
              'Wise',
              'gratis recibir en tus datos de cuenta propios en USD, EUR o GBP',
              'USD 22,37 por cada USD 1.000 enviados a Uruguay pagando con saldo; USD 28,70 por transferencia bancaria',
              'pesos uruguayos: Wise no acredita dólares en un banco de acá',
              '74 % en menos de 20 segundos; 95 % en menos de un día',
            ],
            [
              'Prex',
              'no recibe transferencias del exterior: entra por retiro de Payoneer o de PayPal',
              '2 % (mínimo USD 10) desde Payoneer; USD 4 más IVA desde PayPal',
              'siempre pesos, aunque la cuenta sea bimoneda',
              'instantáneo',
            ],
            [
              'Banco por SWIFT',
              'cambia según el banco: un mínimo fijo alto, un tope, y lo que descuenten los corresponsales (los números, en la guía de bancos)',
              'nada si la dejás quieta: el costo aparece al pasar los dólares a pesos',
              'la moneda de la cuenta: con caja de ahorro en dólares te quedan dólares',
              '1 a 5 días hábiles, según los corresponsales',
            ],
            [
              'PayPal',
              '3,5 % de conversión al recibir en otra moneda (tarifa de las Américas)',
              '200 pesos fijos por retiro a un banco uruguayo; USD 4 más IVA si lo pasás a Prex',
              'pesos',
              '1 a 7 días hábiles al banco; instantáneo a Prex',
            ],
            [
              'Plataforma de contrato (Deel, Remote, Ontop)',
              'Deel no cobra la transferencia bancaria local; por SWIFT aparecen corresponsales de USD 20 a USD 50 que la plataforma no controla',
              'Deel cobra 1 % a Payoneer y 2,5 % (mínimo USD 0,25) a PayPal; Ontop no publica su comisión',
              'pesos por transferencia local; dólares sólo si la plataforma tiene billetera propia',
              '1 a 5 días hábiles la local; 5 a 7 el SWIFT',
            ],
          ],
        },
        links: [
          {
            label: 'Cuánto cobra cada banco por recibir',
            to: '/guias/recibir-transferencia-del-exterior-uruguay',
          },
        ],
      },
      {
        heading: 'Payoneer: barato al recibir, caro al bajar',
        body: 'Payoneer es el estándar de los marketplaces, de Upwork a Amazon, porque la cuenta receptora ya viene integrada en el pago. Su tarifario publica que recibir de una empresa o de un cliente directo es gratis si te pagan en la misma moneda de esa cuenta, y 1 % con un mínimo de USD 1 si la moneda es distinta; lo que cobra un marketplace varía según el marketplace y no tiene porcentaje general publicado. El costo fuerte llega al bajar la plata: retirar a un banco local en una moneda distinta a la de tu saldo cuesta entre 1,2 % y 4 %, con un mínimo de hasta USD 20, y los relevamientos de terceros ubican el caso uruguayo cerca del 3 %. Por cajero son USD 3,15 de Payoneer más alrededor de USD 1,40 del cajero, según esos mismos relevamientos. La tarjeta cuesta USD 29,95 al año y exige haber recibido USD 100 antes.',
      },
      {
        heading: 'Wise: sí funciona acá, pero sólo te entrega pesos',
        body: 'Wise habilita a Uruguay: el país figura en su lista oficial de lugares donde se puede abrir un saldo, sin el asterisco de restricción que llevan otros, así que podés tener cuenta y guardar dólares o euros adentro. Y acá está el dato que decide el caso, el que casi nadie cuenta: cuando el dinero sale de Wise hacia una cuenta bancaria uruguaya, llega en pesos. Lo dice su propia página de envíos a Uruguay. No hay opción de acreditar dólares en un banco de acá, así que si lo que buscás son dólares, esta vía no te sirve y la única forma de conservarlos es dejar el saldo adentro de Wise. Si te sirven los pesos, en cambio, es de lo más barato medido en porcentaje y sin sorpresas de corresponsalía. Lo demás que hace y que no hace Wise acá está en la guía de al lado.',
        links: [
          {
            label: 'Wise en Uruguay, en detalle',
            to: '/guias/recibir-transferencia-del-exterior-uruguay',
          },
        ],
      },
      {
        heading: 'Prex: no recibe del exterior, es el último salto',
        body: 'Prex aparece en todas las conversaciones porque tiene cuenta bimoneda y tarjeta internacional sin costo de mantenimiento, pero conviene tener claro qué no hace: no recibe transferencias bancarias del exterior ni una SWIFT directa. Lo que sí hace es ser el puente barato desde Payoneer o desde PayPal. Retirar de Payoneer a Prex cuesta 2 %, con un mínimo de USD 10, es instantáneo y tiene topes de USD 2.000 por retiro, USD 10.000 por mes y USD 30.000 por año. Retirar de PayPal a Prex cuesta USD 4 más IVA, con topes de USD 2.000 diarios y USD 3.000 mensuales. El detalle que sorprende: esos retiros se acreditan siempre en pesos, aunque tu cuenta sea bimoneda. La comisión de Prex nunca es la única que pagás, se suma a la que ya se llevó el primer salto.',
        links: [{ label: 'Cotización de Prex', to: '/casa/prex' }],
      },
      {
        heading: 'El banco por SWIFT: por qué el monto decide',
        body: 'La SWIFT al banco es la única vía que te puede dejar dólares en tu propia caja de ahorro, y ahí está su valor. Cuánto te cuesta depende de con quién tengas la cuenta: el BROU, el Itaú, el Santander y el BBVA publican tarifario y sus estructuras no se parecen entre sí, así que el pago que sale barato en uno sale caro en otro. Para elegir vía alcanza con la regla: la comisión del banco arranca en un mínimo fijo y termina en un tope, o sea que castiga los pagos chicos y perdona los grandes, justo al revés que una plataforma. Aparte, los bancos intermediarios descuentan lo suyo en el camino y eso no lo controla nadie. Un detalle antes de dar una cuenta: el tarifario del BBVA publica para los pagos más chicos un porcentaje muy superior al del resto de la plaza, así que confirmalo con el banco. Los números banco por banco están en la guía de al lado.',
        links: [
          {
            label: 'Cuánto cobra cada banco por recibir',
            to: '/guias/recibir-transferencia-del-exterior-uruguay',
          },
        ],
      },
      {
        heading: 'El costo que no se ve: el tipo de cambio',
        body: 'La comisión se publica; la cotización con la que te convierten, no siempre, y suele pesar más que la comisión. El spread entre lo que una plataforma compra y lo que vende se aplica sobre todo el monto y no figura en ninguna tabla de costos, así que una vía con comisión baja y cotización mala te puede dejar menos plata que otra con comisión visible y buen precio. Acá no te vamos a dejar un número congelado, porque envejece en horas y sigue pareciendo creíble: el dato hay que mirarlo el día que liquidás. Medimos en vivo la cotización propia de Prex y la de más de cuarenta casas de cambio, así que la pregunta honesta, cuántos pesos te quedan en la mano al final con todo descontado, se puede contestar con el precio de hoy y no con el de la nota.',
        links: [
          { label: 'Comparar plataformas y casas', to: '/comparar-plataformas-dolar-uruguay' },
          { label: 'Cotización de Prex, en vivo', to: '/casa/prex' },
          { label: 'La pizarra del día', to: '/pizarra' },
        ],
      },
      {
        heading: 'El lado impositivo, como regla general',
        body: 'Esto es la regla, no un consejo para tu caso: para eso está un contador. La DGI publica que no están gravadas por IVA las exportaciones de servicios que determinó el Poder Ejecutivo en el artículo 34 del Decreto 220/998, y esa lista es cerrada: que el cliente esté afuera no alcanza por sí solo. La exoneración de IRAE por exportación de servicios es otra cosa, con requisitos propios, y no viene junto con la del IVA. Sobre dónde queda la plata, el criterio de la ley es dónde se presta el servicio y no dónde queda depositado el dinero: la fórmula del principio de la fuente habla de rentas provenientes de actividades desarrolladas en la República. Y el monotributo casi nunca encaja acá: el BPS lo acota a actividades en la vía pública o en locales de hasta 15 metros cuadrados.',
        links: [
          { label: 'Facturar en monotributo', to: '/facturar-en-monotributo-uruguay' },
          {
            label: 'Trabajar para el exterior',
            to: '/guias/trabajar-para-el-exterior-desde-uruguay',
          },
        ],
      },
      {
        heading: 'Mandar plata afuera y las remesas familiares',
        body: 'Del otro lado del mostrador valen las mismas familias: el banco por SWIFT, un servicio de remesas o una plataforma. Un servicio puede anunciar envío gratis y aplicarte una cotización peor, y terminar más caro que otro con comisión explícita: la única cifra que importa es cuánto recibe efectivamente la persona del otro lado, con todo descontado. Si las remesas te llegan de forma recurrente, las diferencias chicas de cotización se acumulan a lo largo del año, así que tené a mano la referencia del mejor precio del día y liquidá donde te convenga cuando puedas elegir. Y si la remesa entra por SWIFT a tu banco vale la misma regla de arriba: el mínimo fijo de la comisión vuelve carísima una transferencia chica, así que juntar dos meses en un envío suele salir mejor que mandar todos los meses.',
      },
    ],
    faqs: [
      {
        q: '¿Cuál es la forma más barata de cobrar del exterior?',
        a: 'Depende del monto y de en qué moneda querés quedarte. Para cobros chicos y recurrentes de un marketplace, Payoneer con retiro a Prex sale 2 %, con un mínimo de USD 10. Si tu cliente puede pagar por Wise, mandar USD 1.000 a una cuenta uruguaya cuesta entre USD 22,37 y USD 28,70. Para montos grandes suele ganar la SWIFT al banco, porque su comisión tiene tope.',
      },
      {
        q: '¿Wise funciona en Uruguay?',
        a: 'Sí, con una limitación grande. Uruguay está en la lista oficial de países donde se puede abrir un saldo Wise, sin asterisco de restricción, así que podés tener cuenta y guardar dólares o euros. Pero cuando Wise manda el dinero a una cuenta bancaria uruguaya lo entrega en pesos: no hay forma de acreditar dólares en un banco de acá por esa vía.',
      },
      {
        q: '¿Me conviene Payoneer o que me manden un SWIFT al banco?',
        a: 'Mirá el monto. Payoneer cobra poco al recibir y hasta 4 % al bajar la plata: es porcentual y no tiene techo. La comisión del banco va al revés, arranca en un mínimo fijo alto y termina en un tope, así que le pega fuerte al pago chico y se vuelve conveniente en el grande. Para cobros chicos suele ganar la plataforma; para un pago grande, el banco.',
      },
      {
        q: '¿Puedo quedarme con los dólares sin convertir?',
        a: 'Por SWIFT a una caja de ahorro en dólares, sí: la transferencia se acredita en la moneda de la cuenta. Por Wise no, porque hacia Uruguay sólo entrega pesos. Payoneer no publica un circuito de retiro en dólares a un banco uruguayo, y los retiros a Prex se acreditan siempre en pesos aunque la cuenta sea bimoneda.',
      },
      {
        q: '¿Tengo que facturar lo que cobro de afuera?',
        a: 'La regla general es que un ingreso por trabajo prestado desde Uruguay se declara acá, y para cobrarle a una empresa del exterior vas a necesitar emitir factura de exportación de servicios. Cómo te conviene formalizarte, entre unipersonal y sociedad, depende de cuánto facturás y de cómo trabajás: es una conversación con un contador, no una regla de tabla.',
      },
      {
        q: '¿El banco me va a pedir papeles?',
        a: 'Puede pedirlos. El nombre del beneficiario tiene que coincidir con el titular de la cuenta, y los bancos están obligados a justificar el origen de los fondos, así que a partir de cierto monto te van a pedir facturas o documentación de respaldo. No hay un umbral único publicado a partir del cual todos piden la factura: depende de cada banco y de si el movimiento es recurrente.',
      },
      {
        q: '¿Sirve el monotributo para cobrar del exterior?',
        a: 'En general no, para este perfil. El BPS acota el monotributo a actividades en la vía pública y en espacios públicos, o en locales de hasta 15 metros cuadrados, con un dependiente como máximo. Un desarrollador o un diseñador que trabaja online para un cliente de afuera no encaja en ese objeto, salvo que su actividad concreta esté en el listado.',
      },
    ],
    sources: [
      {
        label: 'Tarifas de Payoneer: recibir, convertir y retirar a un banco local',
        url: 'https://www.payoneer.com/pricing/',
        publisher: 'Payoneer',
      },
      {
        label: 'Costo y plazo de un envío de Wise a Uruguay (entrega en pesos)',
        url: 'https://wise.com/us/send-money/send-money-to-uruguay',
        publisher: 'Wise',
      },
      {
        label: 'Países donde se puede abrir un saldo Wise, con Uruguay en la lista',
        url: 'https://wise.com/help/articles/2813542/where-can-i-open-a-wise-balance',
        publisher: 'Wise',
      },
      {
        label: 'Qué cuesta retirar a Prex desde PayPal y desde Payoneer',
        url: 'https://www.prexcard.com.ar/centro-de-ayuda/prex-uruguay/cargas-transferencias-y-retiros/que-costo-tiene-retirar-plata-desde-paypal-y-payoneer',
        publisher: 'Prex',
      },
      {
        label: 'Recibir transferencias del exterior: comisión, mínimos y requisitos',
        url: 'https://www.brou.com.uy/personas/servicios/giros-transferencias/recibir-exterior',
        publisher: 'BROU',
      },
      {
        label: 'Tarifario, sección 8.1: órdenes de pago recibidas del exterior y corresponsalía',
        url: 'https://www.itau.com.uy/inst/aci/docs/tarifario.pdf',
        publisher: 'Itaú (versión del 1 de setiembre de 2026)',
      },
      {
        label: 'Manual de tarifas: comisión por transferencias recibidas del exterior',
        url: 'https://www.santander.com.uy/tarifas-cartillas-y-formularios',
        publisher: 'Santander (versión del 15 de setiembre de 2026)',
      },
      {
        label: 'Tarifario, sección 21.2: transferencias recibidas del exterior',
        url: 'https://www.bbva.com.uy/content/dam/public-web/uruguay/documents/NuevoTarifario2024.pdf',
        publisher: 'BBVA',
      },
      {
        label: 'Comisiones de PayPal en Uruguay: retiro a banco y conversión de moneda',
        url: 'https://www.paypal.com/uy/webapps/mpp/paypal-fees',
        publisher: 'PayPal',
      },
      {
        label: 'Opciones de cobro y retiro para contractors, con sus costos',
        url: 'https://www.deel.com/blog/contractor-payment-withdrawal-options-on-deel/',
        publisher: 'Deel',
      },
      {
        label: 'Exportación de servicios no gravada por IVA: artículo 34 del Decreto 220/998',
        url: 'https://www.impo.com.uy/bases/decretos/220-1998/34',
        publisher: 'IMPO',
      },
      {
        label: 'Principio de la fuente: rentas de actividades desarrolladas en la República',
        url: 'https://www.impo.com.uy/bases/leyes-originales/18083-2006/9',
        publisher: 'IMPO',
      },
      {
        label: 'Actividades incluidas en el monotributo',
        url: 'https://www.bps.gub.uy/10442/actividades-incluidas.html',
        publisher: 'BPS',
      },
    ],
    related: [
      {
        label: 'Cuánto cobra cada banco por recibir',
        to: '/guias/recibir-transferencia-del-exterior-uruguay',
      },
      { label: 'Ser contractor en Uruguay', to: '/contractor-en-uruguay' },
      { label: 'Comisiones de transferencia', to: '/comisiones-de-transferencia-uruguay' },
      { label: 'Comparar plataformas de dólar', to: '/comparar-plataformas-dolar-uruguay' },
      { label: 'Facturar en monotributo', to: '/facturar-en-monotributo-uruguay' },
      { label: 'Cobrar en dólares y gastar en pesos', to: '/cobrar-en-dolares-gastar-en-pesos' },
      { label: 'Comisiones de Mercado Pago', to: '/comisiones-mercado-pago-uruguay' },
    ],
  },
  {
    slug: 'dolares-para-viajar',
    title: 'Cuántos dólares llevar: primero el gasto',
    description:
      'Estimá días por gasto diario y recién después mirá el tipo de cambio. Mezclá efectivo y tarjeta, comprá con anticipación y no cambies en el aeropuerto.',
    tag: 'VIAJES',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'Primero el presupuesto, después la moneda',
        body: 'Antes de pensar en el tipo de cambio, estimá tu gasto: días de viaje, gasto diario promedio (alojamiento, comida, transporte) y un extra para imprevistos. Con ese número total sabés cuántos dólares (o euros, o reales) necesitás llevar. Planificar el presupuesto evita tanto quedarte corto como cambiar de más y tener que revender divisas a peor precio al volver.',
      },
      {
        heading: 'Billete, tarjeta o una mezcla',
        body: 'Llevar todo en efectivo es riesgoso; pagar todo con tarjeta puede tener recargos. La estrategia más usada es una mezcla: algo de efectivo para gastos chicos y propinas, y tarjeta para el resto, sabiendo qué tipo de cambio y comisiones te aplican. Para el efectivo, el dólar billete es la cotización relevante; compará entre casas antes de comprarlo.',
      },
      {
        heading: 'Dónde conseguir el mejor precio',
        body: 'El peor lugar para cambiar suele ser el aeropuerto o las zonas turísticas: la comodidad se paga con un precio claramente peor. Comprá tus divisas con anticipación comparando casas de cambio, y evitá dejarlo para último momento. Unos pesos de diferencia por dólar, multiplicados por el total del viaje, son dinero real.',
      },
      {
        heading: 'No intentes cronometrar el dólar',
        body: 'Si tu viaje es pronto, esperar a que el dólar baje rara vez vale la pena: el riesgo de equivocarte supera al ahorro de acertar por unos centésimos. Si el viaje es a varios meses y ahorrás en pesos, podés comprar de a poco para promediar el precio. Definí tu horizonte y actuá en consecuencia.',
      },
      {
        heading: 'Planificá con nuestras herramientas',
        body: 'Usá la calculadora de presupuesto de viaje para estimar cuántos dólares llevar y el conversor para verlo en pesos con la cotización en vivo. Después, compará casas de cambio para comprar al mejor precio. Viajar tranquilo empieza por hacer bien las cuentas antes de salir.',
      },
    ],
  },
  {
    slug: 'ahorrar-en-dolares-o-pesos',
    title: 'Dólares o pesos: la moneda de tu gasto',
    description:
      'Ventajas y riesgos de ahorrar en dólares o en pesos en Uruguay: inflación, tasas de plazo fijo, unidad indexada y cómo elegir según tus gastos futuros.',
    tag: 'AHORRO',
    updatedAt: '2026-11-06',
    sections: [
      {
        heading: 'La pregunta clave: ¿en qué vas a gastar?',
        body: 'La mejor moneda para ahorrar depende sobre todo de en qué planeás gastar ese dinero. Si tu objetivo está en dólares (un viaje, un auto, un inmueble valuado en dólares), ahorrar en dólares te cubre del riesgo cambiario. Si tus gastos futuros son en pesos, ahorrar en pesos —o en instrumentos indexados— puede tener más sentido. Alinear la moneda del ahorro con la del gasto es la regla más sólida.',
      },
      {
        heading: 'Pesos: rinden más, pero pierden con la inflación',
        body: 'Los plazos fijos en pesos suelen pagar tasas más altas que los de dólares para compensar la inflación. El punto es que esa tasa tiene que superar a la inflación para que ganes poder de compra real. Si la inflación se come buena parte del interés, el rendimiento real es bajo. Mirá siempre la tasa frente a la inflación esperada, no en abstracto.',
        links: [
          { label: 'Calculadora de plazo fijo', to: '/herramientas/calculadora-plazo-fijo' },
          { label: 'Inflación, UI, UR y tasas', to: '/indicadores' },
        ],
      },
      {
        heading: 'Dólares: estabilidad, pero menor tasa',
        body: 'Ahorrar en dólares protege frente a la pérdida de valor del peso y aporta previsibilidad, especialmente para metas de largo plazo. A cambio, las tasas de interés en dólares suelen ser más bajas. Es la opción de quien prioriza preservar valor por sobre maximizar el rendimiento nominal.',
      },
      {
        heading: 'La opción indexada: Unidad Indexada (UI)',
        body: 'Entre ambos extremos están los instrumentos en Unidad Indexada, que ajustan su valor por la inflación (IPC). Permiten ahorrar en pesos sin perder poder de compra frente a la suba de precios. Son una alternativa interesante para quien quiere mantener valor real sin asumir riesgo cambiario.',
        links: [{ label: 'Qué es la Unidad Indexada', to: '/guias/unidad-indexada-explicada' }],
      },
      {
        heading: 'Diversificar suele ser lo más prudente',
        body: 'No tenés que elegir todo o nada. Muchos ahorristas reparten entre pesos, dólares e instrumentos indexados según sus metas y horizonte. Lo importante es decidir con criterio y no por impulso. Y cuando compres o vendas dólares, compará en Cambio Uruguay para hacerlo al mejor precio.',
        links: [{ label: 'Comparar el dólar entre casas de cambio', to: '/comparar' }],
      },
    ],
    related: [{ label: 'Dónde invertir en Uruguay', to: '/inversiones-uruguay' }],
  },
  {
    slug: 'cambiar-pesos-argentinos-uruguay',
    title: 'Cambiar pesos argentinos: spread más ancho',
    description:
      'Cómo y dónde cambiar pesos argentinos en Uruguay, por qué su cotización es volátil y tiene spreads amplios, y consejos para zonas de frontera y turismo.',
    tag: 'FRONTERA',
    updatedAt: '2026-11-06',
    sections: [
      {
        heading: 'Una moneda volátil y de spread amplio',
        body: 'El peso argentino es una de las monedas más volátiles que se operan en Uruguay por la historia inflacionaria y cambiaria del país vecino. Eso se traduce en cotizaciones que varían mucho entre casas de cambio y en spreads (brecha compra-venta) más amplios que los del dólar. Comparar antes de operar es todavía más importante con esta moneda.',
        links: [
          { label: 'Dólar blue y la brecha con el oficial', to: '/dolar-blue-hoy' },
          { label: 'El dólar en Argentina y la región', to: '/cotizaciones-de-la-region' },
        ],
      },
      {
        heading: 'Dónde se cambia mejor',
        body: 'La oferta de cambio de pesos argentinos se concentra en zonas de frontera y de turismo. En esos lugares hay más casas operando esta moneda y, por la competencia, podés encontrar mejores precios que en sitios donde casi no se demanda. Aun así, las diferencias entre casas pueden ser grandes: no asumas que todas pagan parecido.',
      },
      {
        heading: 'Cuidado con el momento y el monto',
        body: 'Como la cotización puede moverse marcadamente en poco tiempo, evitá quedarte con grandes cantidades de pesos argentinos si no los vas a usar pronto. Para montos altos, consultá directamente: algunas casas mejoran el precio. Y tené presente que la cotización de hoy puede no ser la de mañana.',
      },
      {
        heading: 'Compará en Cambio Uruguay',
        body: 'Antes de cambiar pesos argentinos, mirá la cotización de la moneda en las casas de cambio relevadas y quedate con la que más te convenga según vayas a comprar o vender. Tener una referencia clara del mercado te protege de aceptar un precio muy por debajo del disponible.',
        links: [
          {
            label: 'Cotización del peso argentino, casa por casa',
            to: '/cotizacion/peso-argentino',
          },
        ],
      },
    ],
    related: [{ label: 'La pizarra: dólar, euro, real y peso argentino', to: '/pizarra' }],
  },
  {
    slug: 'euros-reales-donde-cambiar',
    title: 'El euro y el real se mueven con el dólar',
    description:
      'Su precio sale por arbitraje: la cotización internacional de cada moneda frente al dólar más el dólar/peso local. Al operarse menos, el spread se ensancha.',
    tag: 'DIVISAS',
    updatedAt: '2026-11-05',
    sections: [
      {
        heading: 'Por qué euros y reales se mueven con el dólar',
        body: 'En el mercado uruguayo, el precio del euro y del real en pesos suele calcularse por arbitraje: se combina la cotización internacional de cada moneda frente al dólar con el dólar/peso local. Por eso, cuando se mueve el dólar, también se mueven el euro y el real, aunque la noticia no los mencione. Entender esto ayuda a interpretar por qué cambian sus precios.',
      },
      {
        heading: 'Spreads más amplios que el dólar',
        body: 'Al ser monedas menos operadas que el dólar, el euro y el real tienden a tener spreads (brecha compra-venta) más amplios y mayor variación entre casas de cambio. Eso significa que comparar rinde aún más: la diferencia entre la mejor y la peor cotización puede ser significativa.',
      },
      {
        heading: 'El real y la frontera',
        body: 'El real brasileño tiene más demanda en zonas de frontera y turismo, donde solés encontrar mejores condiciones para cambiarlo. Si viajás a Brasil o recibís reales, compará especialmente en esas localidades, sin dejar de revisar las casas online relevadas.',
      },
      {
        heading: 'Compará antes de operar',
        body: 'Tanto para euros como para reales, mirá la cotización de la moneda que te importa en las casas de cambio relevadas y elegí según vayas a comprar o vender: si comprás mirás la venta más baja, y si vendés la compra más alta. Una buena comparación te asegura que no estás dejando dinero sobre la mesa con monedas que, por su menor liquidez, pueden tener precios muy dispares.',
        links: [
          { label: 'Cotización del euro, casa por casa', to: '/cotizacion/euro' },
          { label: 'Cotización del real, casa por casa', to: '/cotizacion/real' },
        ],
      },
    ],
    related: [{ label: 'La pizarra: dólar, euro, real y peso argentino', to: '/pizarra' }],
  },
  {
    slug: 'casas-de-cambio-vs-bancos',
    title: 'Tu banco no siempre da el mejor cambio',
    description:
      'El banco no da automáticamente el mejor precio: en montos chicos la comodidad puede justificar una diferencia, y en efectivo la referencia son las casas.',
    tag: 'COMPARATIVA',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'No siempre tu banco da el mejor precio',
        body: 'Un error frecuente es asumir que el banco propio ofrece automáticamente la mejor cotización. No siempre es así: las casas de cambio compiten entre sí y, para muchas operaciones, ofrecen precios mejores. La única forma de saberlo es comparar la cotización del banco con la de varias casas antes de operar.',
      },
      {
        heading: 'La comodidad del banco tiene un valor',
        body: 'Operar con tu banco —sobre todo por home banking o plataformas como eBROU— es cómodo: no tenés que trasladarte ni manejar efectivo, y el dinero queda acreditado en tu cuenta. Esa comodidad puede justificar una pequeña diferencia de precio para montos chicos o medianos, especialmente si valorás la seguridad de no mover billetes.',
      },
      {
        heading: 'Las casas de cambio y el efectivo',
        body: 'Para operaciones en efectivo (dólar billete), las casas de cambio suelen ser la referencia, con muchas opciones y precios competitivos. Para montos grandes, muchas mejoran la cotización si la negociás, sobre todo por transferencia. La contra es que implica trasladarte y, a veces, manejar dinero físico.',
      },
      {
        heading: 'La regla práctica',
        body: 'Compará siempre: mirá la cotización de tu banco y la de las casas de cambio relevadas en Cambio Uruguay para tu tipo de operación (billete, transferencia, cable). Elegí según el equilibrio entre precio y comodidad que más te sirva. Para montos altos, la diferencia de precio suele inclinar la balanza hacia comparar bien.',
      },
    ],
    related: [
      { label: 'Si comprás dólares, mirá la venta', to: '/guias/comprar-dolares-mejor-precio' },
    ],
  },
  {
    slug: 'como-leer-cotizacion-dolar',
    title: 'Leer la cotización: la compra te la pagan',
    description:
      'Los dos números son de la casa: compra es lo que te paga y venta lo que te cobra. El spread es la brecha, y el interbancario no es un precio al público.',
    tag: 'BÁSICOS',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'Compra y venta: desde la óptica de la casa',
        body: 'La cotización siempre tiene dos números: compra y venta, definidos desde el punto de vista de la casa de cambio. "Compra" es lo que la casa te paga si le vendés dólares; "venta" es lo que te cobra si le comprás. Por eso, si vos comprás dólares, mirás el precio de venta de la casa; si vos vendés, mirás el de compra. Confundir las columnas es el error más común.',
      },
      {
        heading: 'El spread te dice cuánto se queda la casa',
        body: 'La diferencia entre venta y compra es el spread. Cuanto más chico, mejor para vos, porque la casa se queda con menos en cada operación. Dos casas con una cotización parecida pueden tener spreads distintos: la de menor spread suele dejarte mejor parado. Mirar el spread, y no solo un número aislado, afina la comparación.',
      },
      {
        heading: 'Identificá el tipo de operación',
        body: 'El mismo dólar tiene varios precios según cómo se mueva el dinero: billete (efectivo), transferencia (entre cuentas), cable (con el exterior) y eBROU (plataforma del BROU). El interbancario es solo una referencia mayorista, no un precio para el público. Asegurate de comparar el mismo tipo entre casas: es la única forma de comparar peras con peras.',
      },
      {
        heading: 'Cómo encontrar el mejor precio rápido',
        body: 'En Cambio Uruguay podés ordenar y filtrar las casas para tu operación. Si comprás, buscá la venta más baja; si vendés, la compra más alta. Sumá una mirada al spread y, si no tenés apuro, al histórico para tener contexto. Con esos pasos leés la cotización como un experto y operás con datos.',
      },
    ],
  },
  {
    slug: 'unidad-indexada-explicada',
    title: 'Unidad Indexada: ajusta por el IPC',
    description:
      'La UI se ajusta todos los días por el IPC y el BCU publica su valor: multiplicás las UI por el del día. No es la UR, que ajusta por salarios.',
    tag: 'INDEXACIÓN',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'Qué es la Unidad Indexada',
        body: 'La Unidad Indexada (UI) es una unidad de valor cuyo precio en pesos se ajusta diariamente según la inflación, medida por el Índice de Precios al Consumo (IPC). Su objetivo es mantener el poder de compra en el tiempo: cuando los precios suben, el valor de la UI también, de modo que una cantidad de UI conserva su valor real.',
      },
      {
        heading: 'Por qué se usa',
        body: 'En contextos con inflación, fijar montos en pesos a largo plazo los deja desactualizados. Por eso muchos contratos —alquileres, préstamos, ahorros— se expresan en UI: así ambas partes se protegen de la pérdida de valor del peso. Es una forma de "atar" el dinero al costo de vida en lugar de a un número fijo.',
      },
      {
        heading: 'Dónde la vas a encontrar',
        body: 'La UI aparece en contratos de alquiler, préstamos hipotecarios, instrumentos de ahorro y algunas tarifas. Si firmás algo en UI, conviene tener presente que el monto en pesos a pagar o cobrar irá variando con la inflación, a diferencia de un monto fijo en pesos. No es lo mismo que la Unidad Reajustable (UR), que ajusta por salarios.',
      },
      {
        heading: 'Cómo convertir UI a pesos',
        body: 'Convertir UI a pesos es directo: multiplicás la cantidad de UI por el valor del día, que publica el Banco Central. Para hacerlo sin buscar el número a mano, usá nuestro conversor de Unidad Indexada: ingresás las UI (o los pesos) y obtenés la equivalencia al valor vigente. Ideal para entender cuánto representa un alquiler o una cuota en pesos de hoy.',
      },
    ],
  },
  {
    slug: 'inflacion-y-dolar-uruguay',
    title: 'Inflación y dólar no van siempre juntos',
    description:
      'No se mueven juntos ni en la misma magnitud: el dólar también sube o baja por oferta y demanda, la región y el BCU. La inflación la mide el IPC del INE.',
    tag: 'ECONOMÍA',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'Inflación: el peso pierde poder de compra',
        body: 'La inflación es la suba sostenida y generalizada de los precios. Cuando hay inflación, la misma cantidad de pesos compra menos cosas con el paso del tiempo. En Uruguay se mide con el IPC, que publica mensualmente el INE. Es el telón de fondo de muchas decisiones financieras de las familias.',
      },
      {
        heading: 'Por qué muchos miran al dólar',
        body: 'Ante la pérdida de valor del peso, una parte de los ahorristas elige el dólar como refugio, buscando preservar poder de compra. Esta dolarización del ahorro tiene una larga historia en el país. No es la única estrategia —también están los instrumentos indexados—, pero explica por qué la cotización del dólar es seguida tan de cerca.',
      },
      {
        heading: 'La relación no es automática',
        body: 'Inflación y tipo de cambio se influyen, pero no se mueven siempre juntos ni en la misma magnitud. El dólar puede subir o bajar por factores propios del mercado cambiario (oferta y demanda, contexto regional, intervenciones del BCU) más allá de la inflación del mes. Por eso conviene mirar ambos indicadores y no asumir que uno predice exactamente al otro.',
      },
      {
        heading: 'Qué hacer con esta información',
        body: 'Si te preocupa la inflación, evaluá repartir tu ahorro entre pesos, dólares e instrumentos indexados según tus metas. Y cuando decidas comprar o vender dólares, hacelo al mejor precio comparando en Cambio Uruguay. Entender el contexto te ayuda a decidir con cabeza fría, no con titulares.',
      },
    ],
  },
  {
    slug: 'evitar-comisiones-cambio',
    title: 'La comisión se esconde en la cotización',
    description:
      'Un lugar sin comisión puede salir más caro por la cotización: pedí el total a pagar o a recibir, y en montos altos pedí que te mejoren el precio.',
    tag: 'COSTOS',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'El costo no siempre se ve a primera vista',
        body: 'Al cambiar divisas, el costo real no está solo en una "comisión" explícita: muchas veces se esconde en una cotización peor. Un lugar puede no cobrar comisión pero aplicarte un tipo de cambio desfavorable, y terminar siendo más caro que otro con comisión y mejor precio. Comparar solo la comisión es insuficiente.',
      },
      {
        heading: 'Mirá el monto final, no las etiquetas',
        body: 'La forma honesta de comparar es preguntar cuántos pesos recibís (o pagás) al final, con todo incluido. Esa cifra final es la única que importa. Pedí siempre el "total a pagar" o "total a recibir" antes de cerrar la operación, y compará ese número entre opciones.',
      },
      {
        heading: 'Cuidado con mínimos y zonas turísticas',
        body: 'Algunas casas tienen montos mínimos o condiciones especiales que afectan el precio efectivo para operaciones chicas. Y los aeropuertos y zonas turísticas suelen ofrecer cotizaciones claramente peores a cambio de comodidad. Operar en el mercado formal comparado casi siempre rinde mejor.',
      },
      {
        heading: 'Negociá si el monto es alto',
        body: 'En operaciones grandes, muchas casas mejoran la cotización si la pedís, sobre todo por transferencia. Llevar como referencia el mejor precio que viste en Cambio Uruguay te da argumentos para negociar. El peor escenario es que mantengan el precio publicado; muchas veces, lo mejoran.',
      },
    ],
    steps: [
      {
        name: 'Mirá el monto final, no las etiquetas',
        text: 'Compará cuántos pesos recibís o pagás en total, con todo incluido, no solo la cotización o la comisión anunciada.',
      },
      {
        name: 'Detectá comisiones y montos mínimos',
        text: 'Preguntá si hay comisión por operar o un monto mínimo que encarezca el cambio para operaciones chicas.',
      },
      {
        name: 'Evitá aeropuertos y zonas turísticas',
        text: 'En esos lugares la cotización suele ser claramente peor; cambiá en casas de cambio del centro.',
      },
      {
        name: 'Compará el costo real en Cambio Uruguay',
        text: 'Usá el comparador para ver en qué casa el precio final de tu operación es el mejor.',
      },
      {
        name: 'Negociá si el monto es alto',
        text: 'Para sumas grandes, pedí que te mejoren la cotización usando como referencia el mejor precio que viste.',
      },
    ],
    related: [
      { label: 'Si comprás dólares, mirá la venta', to: '/guias/comprar-dolares-mejor-precio' },
    ],
  },
  {
    slug: 'glosario-terminos-cambiarios',
    // 49 → 36 caracteres (66 → 53 con la marca) el 2026-11-10. Lo que se soltó es relleno: «rápido»
    // y «en Uruguay», que la marca del título ya repite. Medido contra el propio buscador del sitio
    // antes de tocarlo, porque la razón anotada seis veces para NO tocarlo era que un título de 43
    // perdería las consultas que esta guía gana: con este texto gana «terminos cambiarios» con 80
    // en vez de 62 (sigue primera, ahora con margen), conserva los 136 de «glosario terminos
    // cambiarios» y los 92 de «glosario cambiario», y en «glosario» sigue segunda detrás de
    // `/glosario`, que es la que corresponde. No hay consulta perdida: el bloqueo era redactar un
    // título que ABRIERA por un término —y cada término ya lo gana su ficha—, no recortar el relleno.
    title: 'Términos cambiarios: glosario rápido',
    description:
      'Los términos clave del mercado cambiario uruguayo explicados en simple: cotización, spread, billete, cable, transferencia, interbancario y más.',
    tag: 'GLOSARIO',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'Cotización, compra y venta',
        body: 'La cotización es el precio de una moneda. Siempre tiene dos caras: compra (lo que la casa te paga por la divisa) y venta (lo que te cobra). Si comprás dólares, mirás la venta; si vendés, la compra. Cada casa fija su propia cotización, por eso conviene comparar.',
      },
      {
        heading: 'Spread y brecha',
        body: 'El spread es la diferencia entre venta y compra: cuanto más chico, mejor para vos. La brecha cambiaria, en cambio, es la diferencia porcentual entre dos cotizaciones distintas de una misma moneda (por ejemplo, oficial y paralela). Uruguay tiene mercado libre, así que no presenta grandes brechas.',
      },
      {
        heading: 'Billete, transferencia, cable y eBROU',
        body: 'El dólar tiene varios precios según cómo se mueva el dinero: billete (efectivo), transferencia (entre cuentas), cable (con el exterior) y eBROU (plataforma del BROU). Elegí el tipo que corresponde a tu operación para comparar correctamente entre casas.',
      },
      {
        heading: 'Interbancario: solo referencia',
        body: 'El dólar interbancario es la cotización mayorista a la que operan los bancos entre sí. Es un buen termómetro del mercado, pero no es un precio al que el público pueda comprar o vender. Para tus operaciones reales, usá billete, transferencia o cable.',
      },
      {
        heading: 'Profundizá en el glosario completo',
        body: 'Este es un repaso rápido. Si querés definiciones más completas —con ejemplos uruguayos y términos como UI, BPC, IRPF, IVA o tasa consular— visitá nuestro glosario financiero, pensado para entender el mercado y los impuestos del país en lenguaje claro.',
      },
    ],
  },
  {
    slug: 'como-afecta-la-fed-al-dolar',
    title: 'Fed: más tasa tiende a un dólar más fuerte',
    description:
      'Si la Fed sube la tasa, invertir en dólares rinde más y el dólar global tiende a fortalecerse; si la baja, a debilitarse. Acá se mezcla con el BCU.',
    tag: 'GLOBAL',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'Qué es la Fed y por qué importa',
        body: 'La Reserva Federal (Fed) es el banco central de Estados Unidos. Sus decisiones sobre la tasa de interés en dólares influyen en el valor del dólar frente a otras monedas en todo el mundo. Como el dólar es la moneda de referencia global, lo que hace la Fed se siente lejos de Washington, incluido Uruguay.',
      },
      {
        heading: 'Tasas más altas, dólar más fuerte (en general)',
        body: 'Cuando la Fed sube las tasas, invertir en dólares rinde más, lo que tiende a fortalecer al dólar a nivel global. Cuando las baja, suele debilitarlo. No es una regla matemática —influyen muchos factores—, pero es la tendencia de fondo que conviene tener presente al leer noticias internacionales.',
      },
      {
        heading: 'Cómo llega eso a Uruguay',
        body: 'Un dólar global más fuerte o más débil influye en el tipo de cambio local, junto con factores propios de Uruguay (inflación, exportaciones, contexto regional, decisiones del BCU). Por eso, una noticia sobre la Fed puede anticipar movimientos, aunque el dólar en Uruguay tiene su propia dinámica de oferta y demanda.',
      },
      {
        heading: 'Qué mirar como ahorrista',
        body: 'No necesitás seguir cada reunión de la Fed para tomar buenas decisiones. Alcanza con entender el contexto, no apurarte por una sola noticia y, cuando vayas a operar, comparar el mejor precio. Seguimos estos temas a diario en nuestro blog del dólar, con foco en lo que significan para Uruguay.',
      },
    ],
  },
  {
    slug: 'proteger-ahorros-de-la-inflacion',
    title: 'Contra la inflación: dólares o indexados',
    description:
      'El dólar conviene si tus metas son en dólares; si gastás en pesos suma riesgo de cambio. Los instrumentos en UI ajustan por inflación y ahorran en pesos.',
    tag: 'AHORRO',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'El enemigo silencioso: la inflación',
        body: 'Guardar pesos "bajo el colchón" implica perder poder de compra cada año por la inflación. El primer paso para protegerte es ser consciente de ese costo y buscar opciones que, al menos, mantengan el valor real de tu dinero en el tiempo.',
      },
      {
        heading: 'Dólares: refugio clásico',
        body: 'Ahorrar en dólares es la estrategia más usada en Uruguay para preservar valor frente a la pérdida del peso. Tiene sentido sobre todo si tus metas son en dólares. La contra es la menor tasa de interés y el riesgo cambiario si tus gastos son en pesos. Cuando compres, hacelo al mejor precio comparando casas de cambio.',
      },
      {
        heading: 'Unidad Indexada: ahorrar en pesos sin perder',
        body: 'Los instrumentos en Unidad Indexada (UI) ajustan su valor por la inflación, por lo que permiten ahorrar en pesos sin perder poder de compra. Son una alternativa interesante para quien no quiere asumir riesgo cambiario pero tampoco quedar expuesto a la suba de precios.',
      },
      {
        heading: 'Diversificar y usar herramientas',
        body: 'La prudencia suele estar en repartir: una parte en dólares, otra en instrumentos indexados, según tus metas y horizonte. Usá nuestra calculadora de inflación para dimensionar el impacto en el tiempo y el conversor para operar con datos. La clave es decidir con criterio, no por impulso.',
      },
    ],
  },
  {
    slug: 'comprar-dolares-online-uruguay',
    title: 'Comprar dólares online: eBROU pide cuenta',
    description:
      'Guía para comprar y vender dólares por internet en Uruguay: plataformas como eBROU, transferencia entre cuentas, requisitos y ventajas frente al efectivo.',
    tag: 'DIGITAL',
    updatedAt: '2026-06-17',
    sections: [
      {
        heading: 'Operar dólares sin ir a la sucursal',
        body: 'Cada vez más uruguayos compran y venden dólares por internet, sin manejar efectivo ni trasladarse. Las plataformas digitales de los bancos y algunas casas de cambio permiten operar desde el celular, acreditando los fondos directamente en tu cuenta.',
      },
      {
        heading: 'eBROU y la cotización por transferencia',
        body: 'eBROU es la plataforma del Banco República para operar en línea, con cotizaciones competitivas para quienes tienen cuenta. En general, la cotización por transferencia (entre cuentas) suele ser más afinada que la del billete físico, porque no hay costos de manejo de efectivo.',
      },
      {
        heading: 'Requisitos y a tener en cuenta',
        body: 'Para operar online normalmente necesitás una cuenta habilitada en el banco o plataforma. No es un costo oculto, sino una condición de la operación. Revisá límites, horarios (el mercado se mueve en días hábiles) y si hay comisiones según el monto.',
      },
      {
        heading: 'Compará igual que con el efectivo',
        body: 'Operar online no te exime de comparar. Mirá la cotización de tu banco o plataforma frente a la de las casas de cambio relevadas en Cambio Uruguay para tu tipo de operación. Para montos altos, la diferencia puede ser significativa, así que vale la pena revisar antes de confirmar.',
      },
    ],
  },
  {
    slug: 'precio-del-oro-en-uruguay',
    title: 'Precio del oro: la onza troy es 31,1035 g',
    description:
      'El gramo sale de dividir la onza entre 31,1035 y ajustar por pureza: el 18k es 75 % de oro y el 14k cerca del 58 %. En pesos lo mueven el oro y el dólar.',
    tag: 'ORO',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'El oro se cotiza por onza troy, no por gramo',
        body: 'A diferencia del dólar o el euro, el oro no se mide por unidad sino por peso, y la referencia internacional es la onza troy: 31,1035 gramos de oro puro. Cuando ves un precio del oro, casi siempre es el valor de una onza troy de oro 24 quilates (oro puro). Para saber cuánto vale un gramo, hay que dividir ese precio entre 31,1035; y para joyería de 18k o 14k, ajustar además por la pureza.',
      },
      {
        heading: 'De la onza al gramo y por quilates',
        body: 'El oro 24k es oro puro. El 18k tiene un 75 % de oro (18/24) y el 14k aproximadamente un 58 % (14/24). Por eso un gramo de oro 18k vale alrededor de tres cuartas partes de un gramo de 24k, y el 14k bastante menos. Si vas a vender una cadena o un anillo, te conviene saber sus quilates: el precio que te paguen va a partir del valor del gramo puro ajustado por esa pureza, menos el margen de quien compra.',
      },
      {
        heading: 'Qué mueve el precio del oro',
        body: 'El precio del oro en pesos uruguayos depende de dos cosas: la cotización internacional del oro (en dólares por onza) y el tipo de cambio del dólar en Uruguay. Cuando sube el dólar o sube el oro en el mundo, sube el precio en pesos. El oro suele fortalecerse en momentos de incertidumbre económica o inflación alta, por eso se lo considera un activo de refugio.',
      },
      {
        heading: 'Dónde comprar o vender oro en Uruguay',
        body: 'En Uruguay, el Banco República y algunas casas de cambio publican precios de compra y venta del oro. Como en cualquier operación cambiaria, hay un spread entre lo que te pagan al vender y lo que te cobran al comprar, y ese margen varía de un lugar a otro. Para joyería usada, además, el comprador descuenta su costo de fundición y refinado. Comparar antes de operar es la única forma de no dejar dinero sobre la mesa.',
      },
      {
        heading: 'Cómo usar Cambio Uruguay para el oro',
        body: 'En la página de cotización del oro mostramos el precio de compra y venta por onza troy de las casas que lo publican, actualizado automáticamente, y calculamos el valor aproximado por gramo en 24k, 18k y 14k a partir del mejor precio disponible. Es un punto de partida para estimar cuánto podrías pagar o recibir, siempre teniendo en cuenta que el precio final lo define cada casa según la forma y pureza del oro.',
      },
    ],
    related: [
      { label: 'Cotización del oro hoy', to: '/cotizacion/oro' },
      { label: 'Cotización del dólar', to: '/cotizacion/dolar' },
      { label: 'Proteger ahorros de la inflación', to: '/guias/proteger-ahorros-de-la-inflacion' },
    ],
  },
  {
    slug: 'ui-ur-bpc-diferencias',
    title: 'UI diaria, UR mensual, BPC: la diferencia',
    description:
      'La UI se ajusta todos los días por el IPC, la UR una vez al mes por los salarios y la BPC una vez al año por decreto. Para qué se usa cada una.',
    tag: 'INDICADORES',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'Tres unidades que no son lo mismo',
        body: 'En Uruguay conviven varias unidades de valor que se usan para expresar montos en contratos, impuestos y prestaciones. Las tres más comunes son la Unidad Indexada (UI), la Unidad Reajustable (UR) y la Base de Prestaciones y Contribuciones (BPC). Se parecen en que ninguna es dinero contante, sino una referencia que se convierte a pesos, pero se ajustan por motivos distintos y conviene no confundirlas.',
      },
      {
        heading: 'La UI sigue a la inflación, todos los días',
        body: 'La Unidad Indexada se ajusta a diario según el Índice de Precios al Consumo (IPC), es decir, según la inflación. Su objetivo es mantener el poder de compra: un monto en UI conserva su valor real aunque pasen los años. Por eso se usa mucho en alquileres ajustados por inflación, préstamos hipotecarios, depósitos y contratos de largo plazo.',
      },
      {
        heading: 'La UR sigue a los salarios, mes a mes',
        body: 'La Unidad Reajustable se ajusta una vez al mes según el Índice Medio de Salarios. A diferencia de la UI, que sigue a los precios, la UR sigue a la evolución de los sueldos. Se utiliza sobre todo en alquileres con ajuste anual y en préstamos del Banco Hipotecario (BHU), donde interesa acompañar la capacidad de pago de las personas.',
      },
      {
        heading: 'La BPC es un valor anual del Estado',
        body: 'La Base de Prestaciones y Contribuciones se fija una vez al año, con vigencia desde el 1° de enero, por decreto. Se usa como unidad de referencia en tributos, multas, prestaciones sociales y, muy especialmente, en las franjas del IRPF, que se expresan en cantidades de BPC. Al actualizarse el valor cada año, esos montos se ajustan automáticamente sin necesidad de reescribir cada norma.',
      },
      {
        heading: 'Cómo convertirlas a pesos',
        body: 'Convertir cualquiera de estas unidades a pesos es una multiplicación: cantidad por el valor vigente de la unidad. La UI y la UR cambian seguido, así que conviene tomar el valor del día; la BPC se mantiene todo el año. En Cambio Uruguay publicamos el valor actualizado de la UI y la UR tomado del Banco Central, junto con la BPC vigente, y un conversor para pasar cualquier cantidad a pesos en segundos.',
      },
    ],
    related: [
      { label: 'Valor de la UI hoy', to: '/indicadores/unidad-indexada' },
      { label: 'Valor de la UR hoy', to: '/indicadores/unidad-reajustable' },
      { label: 'Valor de la BPC', to: '/indicadores/bpc' },
    ],
  },
  {
    slug: 'cambiar-monedas-poco-comunes-uruguay',
    title: 'Cambiar yen, franco o guaraní: más spread',
    description:
      'Cuanto menos se opera una moneda, menos casas la cotizan y más grande es el spread. Con yen, franco, guaraní o peso chileno, llamá antes por el efectivo.',
    tag: 'MONEDAS',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'No solo de dólares vive el cambio',
        body: 'El dólar, el euro, el real y el peso argentino concentran la mayoría de las operaciones en Uruguay, pero no son las únicas monedas que se pueden cambiar. Para viajes, estudios, negocios o herencias también aparece la necesidad de operar yenes, francos suizos, guaraníes, pesos chilenos o dólares canadienses, entre otras. La oferta es más acotada, así que saber dónde buscar marca la diferencia.',
      },
      {
        heading: 'Por qué hay menos oferta y más spread',
        body: 'Cuanto menos se opera una moneda, menos casas la cotizan y mayor suele ser el spread entre compra y venta. Es lógico: manejar una divisa con poca demanda implica más costo y riesgo para la casa de cambio. Por eso, con monedas poco comunes conviene comparar especialmente bien y, si el monto es importante, llamar antes para confirmar disponibilidad de efectivo.',
      },
      {
        heading: 'Monedas de la región: guaraní y peso chileno',
        body: 'El guaraní paraguayo y el peso chileno tienen demanda sobre todo por turismo y comercio de frontera. Ambos tienen un valor unitario bajo frente al peso uruguayo, así que sus cotizaciones se expresan con varios decimales y conviene mirarlas con atención al cambiar montos grandes. Cerca de la frontera suele haber más oferta que en el resto del país.',
      },
      {
        heading: 'Monedas internacionales: yen, franco y dólares de otros países',
        body: 'El yen japonés, el franco suizo, el dólar canadiense y el dólar australiano aparecen sobre todo por viajes, estudios o inmigración. El franco suizo, además, es visto como moneda refugio. No todas las casas las ofrecen, pero algunas plazas grandes sí; revisar dónde están disponibles evita recorrer la ciudad sin éxito.',
      },
      {
        heading: 'Compará antes de operar',
        body: 'Para cada una de estas monedas, en Cambio Uruguay podés ver qué casas de cambio la cotizan y a qué precio de compra y venta, actualizado automáticamente. Aunque haya pocas opciones, comparar te dice rápido dónde te conviene operar y te evita aceptar el primer precio que encontrás, que no siempre es el mejor.',
      },
    ],
    related: [
      { label: 'Todas las cotizaciones', to: '/cotizacion' },
      { label: 'Cotización del yen', to: '/cotizacion/yen' },
      { label: 'Cotización del franco suizo', to: '/cotizacion/franco-suizo' },
      { label: 'Cotización del guaraní', to: '/cotizacion/guarani' },
    ],
  },
  {
    slug: 'dolar-cripto-usdt-uruguay',
    title: 'Dólar cripto: USDT ≈ USD 1, no es billete',
    description:
      'El USDT no es efectivo ni un depósito: es un activo digital sin garantía bancaria, y su precio en pesos suma el spread y la comisión de la plataforma.',
    tag: 'CRIPTO',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: '¿Qué es el "dólar cripto"?',
        body: 'Se llama "dólar cripto" a la compra de dólares a través de criptomonedas estables, principalmente el USDT. La expresión se popularizó en Argentina, donde las restricciones cambiarias llevaron a mucha gente a conseguir dólares por esta vía. En Uruguay, con un mercado cambiario libre y unificado, no hay esa necesidad de esquivar controles, pero el interés por las criptomonedas igual viene creciendo.',
      },
      {
        heading: 'Qué es el USDT (y por qué vale ~1 dólar)',
        body: 'El USDT (Tether) es una stablecoin: una criptomoneda diseñada para mantener su valor cercano a un dólar estadounidense, respaldada —según su emisor— por reservas en dólares y activos equivalentes. Por eso 1 USDT suele cotizar muy cerca de USD 1. A diferencia del Bitcoin, cuya cotización es muy volátil, el USDT busca estabilidad, y por eso se usa como forma de "tener dólares" dentro del mundo cripto.',
      },
      {
        heading: 'USDT frente al dólar billete y el dólar de las casas de cambio',
        body: 'El USDT no es lo mismo que un dólar billete: es un activo digital que representa un dólar, no efectivo ni un depósito bancario. Su precio en pesos uruguayos depende de la cotización del dólar más el spread y las comisiones de la plataforma donde lo compres. Conviene comparar siempre ese precio final contra la cotización del dólar en las casas de cambio relevadas en Cambio Uruguay, porque no siempre el camino cripto resulta más barato.',
      },
      {
        heading: 'Para qué se usa y quién lo usa',
        body: 'El USDT se usa para ahorrar en una unidad estable, mover fondos rápido entre plataformas o países, y operar dentro de exchanges de criptomonedas sin exponerse a la volatilidad del Bitcoin. En Uruguay lo utilizan sobre todo personas familiarizadas con el ecosistema cripto. Para alguien que solo quiere comprar dólares para ahorrar o viajar, el dólar tradicional de las casas de cambio sigue siendo el camino más simple y directo.',
      },
      {
        heading: 'Riesgos y aspectos a tener en cuenta',
        body: 'Operar con USDT implica riesgos distintos a los del dólar tradicional: riesgo de la plataforma o exchange (custodia, seguridad, posibilidad de fraude), riesgo de que la stablecoin se aleje de su paridad con el dólar, y un marco regulatorio que sigue evolucionando en Uruguay y la región. No es dinero de curso legal y no está cubierto por las garantías del sistema bancario. Antes de operar, conviene informarse bien, usar plataformas serias y no volcar más de lo que estás dispuesto a arriesgar.',
      },
    ],
    related: [
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
      { label: 'Glosario: USDT (Tether)', to: '/glosario/usdt' },
      { label: 'Glosario: stablecoin', to: '/glosario/stablecoin' },
      { label: 'Proteger ahorros de la inflación', to: '/guias/proteger-ahorros-de-la-inflacion' },
    ],
  },
  {
    slug: 'moneda-de-uruguay',
    title: 'La moneda de Uruguay es el peso (UYU)',
    description:
      'De curso legal y emitido por el BCU: en cualquier comercio podés pagar en pesos. El dólar se usa mucho para ahorrar, pero acá no hay «dólar blue».',
    tag: 'MONEDA',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'La moneda oficial es el peso uruguayo',
        body: 'La moneda oficial de Uruguay es el peso uruguayo, cuyo código internacional es UYU y se representa con el símbolo $ (a veces $U para distinguirlo del dólar). Lo emite el Banco Central del Uruguay (BCU) y se divide en 100 centésimos, aunque en la práctica los centésimos ya casi no se usan. El peso uruguayo actual existe desde 1993, cuando reemplazó al "nuevo peso" quitándole tres ceros. Es la moneda de curso legal: todos los precios, sueldos e impuestos se expresan en pesos, y siempre podés pagar en pesos en cualquier comercio del país.',
      },
      {
        heading: 'Billetes y monedas que circulan',
        body: 'Los billetes en circulación son de 20, 50, 100, 200, 500, 1.000 y 2.000 pesos uruguayos. Las monedas son de 1, 2, 5, 10 y 50 pesos. Los billetes de mayor valor (1.000 y 2.000) llevan medidas de seguridad modernas como hilo de seguridad, marca de agua y tintas que cambian de color. Para montos chicos del día a día alcanzan los billetes de 100, 200 y 500; para pagos grandes o cambio de divisas conviene la tarjeta o la transferencia.',
      },
      {
        heading: 'El dólar en Uruguay: muy usado, pero no es la moneda local',
        body: 'Aunque la moneda es el peso, el dólar estadounidense tiene un peso enorme en la economía uruguaya: se usa para ahorrar, fijar el precio de alquileres e inmuebles y cerrar operaciones grandes. Muchos comercios de zonas turísticas aceptan dólares, pero a un tipo de cambio propio que suele ser peor que el de una casa de cambio. Por eso, para gastar en el día a día conviene pagar en pesos y cambiar los dólares donde te den el mejor precio.',
      },
      {
        heading: 'En Uruguay no hay "dólar blue"',
        body: 'A diferencia de Argentina, Uruguay tiene un mercado cambiario libre y unificado: no existe un mercado paralelo ni un "dólar blue". El dólar se compra y se vende abiertamente en casas de cambio y bancos al precio de mercado, y la diferencia entre lugares es solo de competencia, no de cotizaciones legales distintas. Eso hace que comparar entre casas sea la única forma de "ganar" unos pesos por dólar.',
      },
      {
        heading: 'Cómo saber cuánto vale el dólar hoy',
        body: 'En Cambio Uruguay podés ver, en tiempo real, a cuánto compran y venden el dólar más de 40 casas de cambio del país, con datos basados en el registro del Banco Central. Así sabés cuántos pesos uruguayos equivalen a tus dólares y dónde te conviene cambiarlos, sin depender de un único mostrador.',
      },
    ],
    related: [
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
      { label: 'Billetes y monedas de Uruguay', to: '/guias/billetes-y-monedas-de-uruguay' },
      { label: '¿Pagar en dólares o en pesos?', to: '/guias/pagar-en-dolares-o-pesos-uruguay' },
      { label: 'Glosario: peso uruguayo', to: '/glosario/peso-uruguayo' },
    ],
  },
  {
    slug: 'pagar-en-dolares-o-pesos-uruguay',
    title: 'Casi siempre conviene pagar en pesos',
    description:
      'El comercio turístico acepta dólares a su propio cambio, peor que el de una casa de cambio. Cambiá el efectivo y pagá en pesos; en el posnet, elegí pesos.',
    tag: 'TURISMO',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'Casi siempre conviene pagar en pesos',
        body: 'En Uruguay la moneda de curso legal es el peso uruguayo, y para los gastos del día a día casi siempre conviene pagar en pesos. Muchos hoteles, restaurantes y comercios de zonas turísticas aceptan dólares estadounidenses, pero aplican su propio tipo de cambio, que suele ser bastante menos favorable que el de una casa de cambio. En la práctica, pagar un café o una cena en dólares significa, casi siempre, recibir un cambio peor del que conseguirías cambiando esos mismos dólares en una casa de cambio y pagando en pesos.',
      },
      {
        heading: 'Cuándo sí puede tener sentido pagar en dólares',
        body: 'Pagar directamente en dólares puede ser cómodo para montos puntuales en lugares muy turísticos, cuando no querés cambiar efectivo o no tenés pesos a mano. Pero conviene preguntar siempre qué tipo de cambio aplican antes de aceptar: si está muy por debajo del precio de mercado, te conviene pagar en pesos o con tarjeta. Para compras grandes (electrónica, hospedaje, excursiones) suele ser mejor la tarjeta, que usa un tipo de cambio más cercano al oficial.',
      },
      {
        heading: 'Efectivo en dólares: cambialo, no lo gastes directo',
        body: 'Si llegás con dólares en efectivo, la mejor estrategia suele ser cambiarlos en una casa de cambio —comparando dónde te dan más— y usar pesos para gastar. En Cambio Uruguay ves en tiempo real qué casa paga mejor por tus dólares, lo que puede representar varios pesos de diferencia por cada dólar. Evitá cambiar en aeropuertos o lugares muy turísticos, donde la cotización suele ser peor.',
      },
      {
        heading: 'Tarjeta o efectivo: cada una tiene su lugar',
        body: 'La tarjeta es práctica y segura para compras medianas y grandes, y muchos posnet permiten incluso elegir la moneda; conviene pagar en pesos para que el tipo de cambio lo haga tu banco y no el comercio. El efectivo en pesos es útil para ferias, taxis, propinas y comercios chicos. Llevar un poco de ambas cosas —algo de efectivo en pesos y una tarjeta— es lo más cómodo para moverse por Uruguay.',
      },
    ],
    related: [
      { label: '¿Cuál es la moneda de Uruguay?', to: '/guias/moneda-de-uruguay' },
      {
        label: 'Cajeros automáticos para turistas',
        to: '/guias/cajeros-automaticos-uruguay-turistas',
      },
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
    ],
  },
  {
    slug: 'devolucion-iva-turistas-uruguay',
    title: 'Hoteles sin IVA para turistas y Tax Free',
    description:
      'El hotel va sin IVA todo el año pagando con tarjeta del exterior, nunca en efectivo, y la gastronomía lleva nueve puntos menos hasta el 30/04/2027.',
    tag: 'IMPUESTOS',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'Qué beneficios de IVA tienen los turistas',
        body: 'Los turistas no residentes en Uruguay acceden a beneficios de IVA siempre que paguen con una tarjeta (débito o crédito) emitida en el exterior o con una transferencia desde el exterior; el pago en efectivo no califica. Hay tres beneficios distintos: el alojamiento en hoteles está exonerado del IVA durante todo el año; la gastronomía (restaurantes, bares y cafés independientes del hospedaje) tiene una reducción del IVA que rige por temporada; y en la compra de bienes se puede pedir la devolución "Tax Free" de parte del IVA al salir del país. Conviene conocer cada uno por separado, porque las condiciones y la vigencia cambian.',
      },
      {
        heading: 'Hoteles: sin IVA durante todo el año',
        body: 'El hospedaje en hoteles y alojamientos para turistas no residentes está exonerado del IVA de forma permanente, durante todo el año. En la práctica, la factura se emite directamente sin el impuesto cuando se paga con medios electrónicos del exterior, así que no hay que pedir ninguna devolución posterior: el beneficio se aplica solo. Es uno de los incentivos turísticos más estables de Uruguay.',
      },
      {
        heading: 'Gastronomía: reducción general y beneficios de temporada',
        body: 'En los servicios gastronómicos comprendidos, independientes del hospedaje, la reducción general de nueve puntos de IVA alcanza a residentes y no residentes hasta el 30 de abril de 2027 (Decreto 235/026; guía DGI del 02/10/2026 consultada el 23/10/2026). Exige consumo final y pago con tarjeta de crédito, débito, dinero electrónico o instrumento análogo cuyo titular sea una persona física; si el pago es parcial, la reducción es proporcional. Es distinta de una exoneración total de temporada para no residentes: consultá a la DGI por esa posibilidad según las fechas del viaje.',
      },
      {
        heading: 'Tax Free: devolución del IVA en compras de bienes',
        body: 'En la compra de bienes (no de servicios como hoteles o restaurantes) existe el sistema "Tax Free": al salir del país, el turista puede recuperar una parte del IVA pagado, gestionándolo en los puntos de salida como el Aeropuerto de Carrasco, Laguna del Sauce, puertos y pasos de frontera. Suele requerir un monto mínimo de compra por factura y presentar los comprobantes. No aplica a restaurantes, hoteles, combustible ni peajes.',
      },
      {
        heading: 'Requisito clave: pagar con tarjeta del exterior',
        body: 'El hilo común de todos estos beneficios es el medio de pago: hay que pagar con una tarjeta emitida fuera de Uruguay o con dinero electrónico/transferencia del exterior. Pagar en efectivo —en pesos o en dólares— deja afuera la exoneración. Por eso, para aprovechar el IVA cero en hoteles y la reducción en gastronomía, conviene usar la tarjeta extranjera y conservar las facturas.',
      },
    ],
    related: [
      { label: 'Calculadora de IVA', to: '/herramientas/calculadora-iva' },
      {
        label: 'Cambiar dólares en el aeropuerto de Carrasco',
        to: '/guias/cambiar-dolares-aeropuerto-carrasco',
      },
      { label: '¿Pagar en dólares o en pesos?', to: '/guias/pagar-en-dolares-o-pesos-uruguay' },
    ],
    steps: [
      {
        name: 'Pagá con tarjeta del exterior',
        text: 'Usá una tarjeta de débito o crédito emitida fuera de Uruguay (o transferencia del exterior); el pago en efectivo no accede a los beneficios.',
      },
      {
        name: 'Hospedate en hoteles sin IVA',
        text: 'El alojamiento en hoteles para no residentes se factura sin IVA durante todo el año, de forma automática.',
      },
      {
        name: 'Verificá el beneficio en gastronomía',
        text: 'La reducción de IVA en restaurantes rige por temporada y cambia por decreto; confirmá si está vigente en las fechas de tu viaje.',
      },
      {
        name: 'Pedí Tax Free en compras de bienes',
        text: 'Al comprar bienes, conservá las facturas y gestioná la devolución de parte del IVA en el punto de salida del país.',
      },
    ],
  },
  {
    slug: 'cambiar-dolares-aeropuerto-carrasco',
    title: 'Dólares en Carrasco: cambiá sólo lo justo',
    description:
      'En el aeropuerto la cotización suele ser peor que en el centro: cambiá lo justo para el traslado y las primeras horas, y el grueso en una casa de cambio.',
    tag: 'AEROPUERTO',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'En el aeropuerto cambiás peor',
        body: 'Cambiar dólares en el Aeropuerto Internacional de Carrasco (Montevideo) es cómodo y está disponible casi a toda hora, pero casi siempre te dan una cotización peor que en las casas de cambio del centro de la ciudad. Es lo habitual en aeropuertos de todo el mundo: la conveniencia se paga con un tipo de cambio menos favorable y, a veces, comisiones. La recomendación práctica es cambiar en el aeropuerto solo lo justo para llegar a tu alojamiento y moverte las primeras horas, y dejar el grueso del cambio para una casa de cambio del centro, donde vas a conseguir más pesos por cada dólar.',
      },
      {
        heading: 'Cuánto conviene cambiar al llegar',
        body: 'Una estrategia sensata es cambiar en el aeropuerto un monto chico —lo necesario para el traslado, una comida y algún imprevisto— y el resto cambiarlo después, ya en Montevideo o tu destino, comparando entre casas. Llegar con algo de pesos uruguayos en el bolsillo evita pagar el traslado a un cambio malo, pero cambiar todo el viaje en el aeropuerto suele salir caro.',
      },
      {
        heading: 'Alternativas al cambio del aeropuerto',
        body: 'Si tu tarjeta no cobra comisiones altas por extracción, sacar algo de pesos en un cajero del aeropuerto puede ser una alternativa, aunque también tiene límites y costos. Otra opción es pagar el traslado con tarjeta y cambiar el efectivo más tarde. Lo importante es no sentir la presión de cambiar todo apenas aterrizás: tenés tiempo para buscar una mejor cotización.',
      },
      {
        heading: 'Compará antes de cambiar el grueso',
        body: 'Antes de cambiar montos importantes, mirá en Cambio Uruguay qué casa de cambio ofrece el mejor precio para tu operación. La diferencia entre el mostrador del aeropuerto y la mejor casa del centro puede ser de varios pesos por dólar, que en un cambio grande se vuelve dinero real. Comparar te toma un minuto y te puede ahorrar bastante.',
      },
    ],
    related: [
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
      { label: 'Sucursales de casas de cambio', to: '/sucursales' },
      { label: 'Devolución de IVA y Tax Free', to: '/guias/devolucion-iva-turistas-uruguay' },
    ],
    steps: [
      {
        name: 'Cambiá solo lo justo en el aeropuerto',
        text: 'En Carrasco cambiá lo necesario para el traslado y las primeras horas; la cotización del aeropuerto suele ser peor que la del centro.',
      },
      {
        name: 'Llegá con algo de pesos',
        text: 'Tener algo de pesos uruguayos a mano evita pagar el traslado a un cambio desfavorable.',
      },
      {
        name: 'Compará antes de cambiar el grueso',
        text: 'Mirá en Cambio Uruguay qué casa de cambio ofrece el mejor precio para tu operación antes de cambiar montos grandes.',
      },
      {
        name: 'Cambiá el resto en una casa del centro',
        text: 'Operá el grueso de tu cambio en una casa de cambio de Montevideo o tu destino, donde conseguís más pesos por dólar.',
      },
    ],
  },
  {
    slug: 'cajeros-automaticos-uruguay-turistas',
    title: 'Cajeros para turistas: pagás dos comisiones',
    description:
      'Con tarjeta del exterior pagás dos comisiones: la del cajero y la de tu banco. Las redes son RedBROU y Banred y los billetes suelen salir de 100 en 100.',
    tag: 'CAJEROS',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'Dos redes de cajeros: Banred y RedBROU',
        body: 'En Uruguay hay dos grandes redes de cajeros automáticos: RedBROU (del Banco República, con logo azul) y Banred (que agrupa a la banca privada, con logo verde). Ambas aceptan tarjetas internacionales Visa, Mastercard y otras. La mayoría de los cajeros entregan pesos uruguayos, y muchos también permiten retirar dólares. Los billetes suelen dispensarse en múltiplos de 100, así que no esperes recibir cifras "exactas" al centavo.',
      },
      {
        heading: 'Límites por extracción para tarjetas del exterior',
        body: 'Con tarjeta extranjera, los cajeros uruguayos suelen tener un tope por extracción relativamente bajo —del orden de unos pocos miles de pesos cuando entregan pesos, o unos cientos de dólares cuando entregan dólares—, y a veces un máximo diario. Esto significa que para necesidades de efectivo grandes puede que tengas que hacer varias extracciones (con su comisión cada una) o, directamente, cambiar billetes en una casa de cambio.',
      },
      {
        heading: 'Comisiones: las del cajero y las de tu banco',
        body: 'Al sacar plata con tarjeta del exterior pagás, por lo general, dos costos: una comisión del cajero/red uruguaya por la operación y, además, lo que cobre tu propio banco por usar la tarjeta en el extranjero (más el tipo de cambio que aplique). Por eso, para montos importantes muchas veces conviene comparar: cambiar billetes en una casa de cambio puede salir más barato que varias extracciones de cajero.',
      },
      {
        heading: 'Cajero o casa de cambio: cuándo conviene cada uno',
        body: 'El cajero es práctico para conseguir algo de efectivo rápido, sobre todo al llegar o fuera de horario. Pero si traés dólares en efectivo y necesitás bastante plata local, casi siempre te conviene cambiarlos en una casa de cambio, comparando dónde te dan más. En Cambio Uruguay podés ver el mejor precio del dólar antes de decidir entre sacar del cajero o cambiar billetes.',
      },
    ],
    related: [
      { label: '¿Pagar en dólares o en pesos?', to: '/guias/pagar-en-dolares-o-pesos-uruguay' },
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
      {
        label: 'Documentos para cambiar dólares',
        to: '/guias/documentos-para-cambiar-dolares-uruguay',
      },
    ],
  },
  {
    slug: 'documentos-para-cambiar-dolares-uruguay',
    title: 'Cambiar dólares: qué documento llevar',
    description:
      'Llevá cédula o pasaporte. No asumas cambio sin documento: la excepción hasta USD 3.000 tiene condiciones. Aduanas: declarar por más de USD 10.000.',
    tag: 'TRÁMITES',
    updatedAt: '2026-11-05',
    sections: [
      {
        heading: 'Llevá tu documento, aunque cambies un monto chico',
        body: 'Para cambiar dólares en Uruguay, llevá cédula o pasaporte y consultá qué documento acepta la casa de cambio, especialmente si sos turista. No cuentes con poder operar sin identificación sólo porque el monto sea pequeño. La normativa del Banco Central exige identificar a clientes habituales y ocasionales, con una excepción limitada para ciertas operaciones de clientes ocasionales. Esa excepción no garantiza que cualquier casa atienda sin documento.',
      },
      {
        heading: 'La excepción de USD 3.000 es por operación individual',
        body: 'El artículo 296 de la Recopilación de Normas de Regulación y Control del Sistema Financiero permite exceptuar de la identificación a clientes ocasionales cuando el importe individual no supera USD 3.000 o su equivalente en otras monedas: incluye exactamente USD 3.000. No es un cupo diario. La excepción no abarca transferencias de fondos ni se aplica si se intenta fraccionar una operación para eludir la identificación. Si hay indicios o sospecha de lavado de activos u otros delitos contemplados por la norma, corresponde identificar al cliente cualquiera sea el monto.',
      },
      {
        heading: 'Qué información pueden pedirte',
        body: 'Cuando corresponde identificar a una persona física como cliente ocasional, el artículo 297 contempla nombre y apellido, copia del documento o constancia de su consulta o verificación en una fuente oficial, domicilio y teléfono. Otros requisitos dependen del tipo de cliente y de la operación. Antes de ir, consultá qué documentación y respaldo sobre el origen de los fondos te pedirán; no conviene asumir que alcanza con una declaración jurada genérica. Si actuás por otra persona, avisalo al consultar.',
      },
      {
        heading: 'Viajar con más de USD 10.000: declarar en Aduanas',
        body: 'La declaración al cruzar la frontera es una obligación distinta de la identificación en la casa de cambio. Para un viajero, el artículo 29 de la Ley 19.574 exige declarar ante la Dirección Nacional de Aduanas el transporte de efectivo, metales preciosos u otros instrumentos monetarios por un monto superior a USD 10.000 o su equivalente en otras monedas. El texto vigente dice superior, no igual o superior. Aplica al entrar o salir de Uruguay; verificá también las reglas del otro país de tu viaje.',
      },
    ],
    sources: [
      {
        label:
          'Identificación y excepción para clientes ocasionales: artículos 294, 296 y 297. PDF consolidado con última circular 2512 del 4/9/2026, consultado el 5/11/2026',
        url: 'https://www.bcu.gub.uy/Acerca-de-BCU/Normativa/Documents/Reordenamiento%20de%20la%20Recopilaci%C3%B3n/Sistema%20Financiero/RNRCSF.pdf',
        publisher: 'Banco Central del Uruguay',
      },
      {
        label:
          'Ley 19.574, artículo 29: declaración de dinero y otros valores al cruzar la frontera. Texto actualizado, consultado el 5/11/2026',
        url: 'https://www.impo.com.uy/bases/leyes/19574-2017/29',
        publisher: 'IMPO',
      },
    ],
    related: [
      {
        label: 'Cajeros automáticos para turistas',
        to: '/guias/cajeros-automaticos-uruguay-turistas',
      },
      { label: 'Glosario: casa de cambio', to: '/glosario/casa-de-cambio' },
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
    ],
  },
  {
    slug: 'propinas-en-uruguay',
    title: 'Propinas en Uruguay: cuánto dejar (≈ 10 %)',
    description:
      'De propina, alrededor del 10 % en restaurantes, y ninguna ley la obliga ni la incluye. El cubierto no es propina, y al cuidacoches le toca $ 20 a $ 50.',
    tag: 'PROPINAS',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'La propina no es obligatoria, pero se acostumbra ~10%',
        body: 'En Uruguay la propina no es obligatoria ni está incluida por ley, pero existe la costumbre de dejar alrededor del 10% en restaurantes y bares cuando el servicio fue bueno. No es una regla rígida: podés dejar algo menos o más según tu experiencia. Cada vez más posnet permiten agregar la propina al pagar con tarjeta, así que no hace falta tener efectivo. En lugares muy turísticos a veces ya aparece un cargo por servicio en la cuenta; en ese caso, la propina adicional es opcional.',
      },
      {
        heading: 'Ojo con el "cubierto": no es propina',
        body: 'En muchos restaurantes uruguayos vas a ver en la cuenta un ítem llamado "cubierto". Es un cargo fijo por persona que cubre el pan, los grisines y el servicio de mesa, y no tiene nada que ver con la propina: es parte del precio de la comida. Por eso, el cubierto no reemplaza a la propina; si el servicio te gustó, la propina del ~10% va aparte.',
      },
      {
        heading: 'Taxis, maleteros y cuidacoches',
        body: 'En los taxis no se acostumbra dejar propina; como mucho se redondea el importe hacia arriba. A los maleteros de hoteles o del aeropuerto, y a los cuidacoches (las personas que cuidan el auto en la calle), se les suele dar unos pocos pesos: del orden de $ 20 a $ 50 según el caso, un poco más de noche. No es obligatorio, pero es un gesto habitual y bien recibido.',
      },
      {
        heading: 'En cafés, mostradores y delivery',
        body: 'En cafeterías donde pedís en el mostrador, en heladerías o en compras rápidas, la propina es totalmente opcional y la mayoría de la gente no deja. En el delivery, dejar algo para el repartidor es un gesto valorado pero tampoco obligatorio. La pauta general en Uruguay es relajada: la propina es un agradecimiento por un buen servicio, no una obligación.',
      },
    ],
    related: [
      { label: 'Calculadora de propinas', to: '/herramientas/calculadora-propinas' },
      { label: '¿Pagar en dólares o en pesos?', to: '/guias/pagar-en-dolares-o-pesos-uruguay' },
      { label: 'Presupuesto de viaje', to: '/herramientas/calculadora-presupuesto-viaje' },
    ],
  },
  {
    slug: 'billetes-y-monedas-de-uruguay',
    title: 'Billetes de $ 20 a $ 2.000 y monedas 1 a 50',
    description:
      'Qué billetes (20 a 2.000 pesos) y monedas (1 a 50 pesos) circulan en Uruguay, sus características de seguridad y consejos para reconocer billetes falsos.',
    tag: 'BILLETES',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'Qué billetes y monedas circulan',
        body: 'En Uruguay circulan billetes de 20, 50, 100, 200, 500, 1.000 y 2.000 pesos uruguayos, y monedas de 1, 2, 5, 10 y 50 pesos. Los billetes los emite el Banco Central del Uruguay y llevan retratos de figuras de la cultura y la historia uruguaya. Para los gastos cotidianos lo más práctico son los billetes de 100, 200 y 500; los de 1.000 y 2.000 son cómodos para montos altos, aunque a veces cuesta que en comercios chicos tengan cambio.',
      },
      {
        heading: 'Medidas de seguridad de los billetes',
        body: 'Los billetes uruguayos, sobre todo los de mayor valor, incluyen varias medidas de seguridad: marca de agua visible al trasluz, hilo de seguridad incrustado, números o motivos que se completan perfectamente al mirar el billete contra la luz, tintas que cambian de color al inclinarlo y relieves que se sienten al tacto. El billete de 2.000 pesos de las series más nuevas suma elementos holográficos y de color cambiante. Conocer estas marcas ayuda a identificar un billete genuino.',
      },
      {
        heading: 'Cómo reconocer un billete falso',
        body: 'La regla básica es "tocar, mirar y girar": tocá el billete para sentir los relieves del papel (el papel moneda tiene una textura particular), miralo al trasluz para ver la marca de agua y el hilo de seguridad, y giralo o inclinalo para ver las tintas que cambian de color. Desconfiá de billetes con colores apagados, superficie demasiado lisa o brillante, o marcas de agua que se ven impresas en vez de aparecer al trasluz. Ante la duda, no aceptes el billete.',
      },
      {
        heading: 'Consejo al cambiar o recibir efectivo',
        body: 'Al cambiar dólares en una casa de cambio recibís billetes en buen estado y verificados, lo que reduce el riesgo de recibir uno falso frente a operar con desconocidos. Si te dan vuelto en un comercio, dedicá un segundo a revisar los billetes grandes. Y si vas a manejar mucho efectivo, dividilo y guardalo en lugares distintos por seguridad.',
      },
    ],
    related: [
      { label: '¿Cuál es la moneda de Uruguay?', to: '/guias/moneda-de-uruguay' },
      { label: 'Glosario: peso uruguayo', to: '/glosario/peso-uruguayo' },
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
    ],
  },
  {
    slug: 'horarios-casas-de-cambio-uruguay',
    title: 'Casas de cambio: domingo casi todas cierran',
    description:
      'En general de 9:00 a 18:00 o 19:00 de lunes a viernes, el sábado medio día y el domingo casi todas cerradas: el precio del viernes rige hasta el lunes.',
    tag: 'HORARIOS',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'Horarios típicos de las casas de cambio',
        body: 'La mayoría de las casas de cambio en Uruguay abren de lunes a viernes en horario comercial, en general aproximadamente de 9:00 a 18:00 o 19:00, y los sábados con horario reducido (muchas hasta el mediodía o primeras horas de la tarde). Los domingos, la mayoría permanece cerrada. Estos horarios son orientativos: cada casa fija el suyo y puede variar según la sucursal, la ciudad y la época del año, sobre todo en zonas turísticas durante la temporada de verano. El mercado cambiario, además, se mueve en días hábiles, por lo que los fines de semana y feriados no hay actualización de cotizaciones.',
      },
      {
        heading: 'Sábados, domingos y feriados',
        body: 'Los sábados muchas casas de cambio abren solo medio día, y los domingos y feriados la mayoría cierra. En esos días, las opciones para cambiar suelen reducirse a los puntos de mayor demanda turística (aeropuerto, terminales y algunos shoppings). Como en fin de semana no hay operativa bancaria ni actualización de cotizaciones, el precio que veas el viernes es, en general, la referencia hasta el lunes.',
      },
      {
        heading: 'Cambiar fuera de hora: aeropuerto y terminales',
        body: 'Para cambiar fuera del horario comercial, las alternativas más habituales son el Aeropuerto Internacional de Carrasco, donde hay servicio de cambio prácticamente las 24 horas, y la Terminal Tres Cruces de Montevideo, con horario extendido. La contracara es que la cotización en aeropuertos y terminales suele ser menos favorable que en una casa de cambio del centro, así que conviene cambiar ahí solo lo necesario y dejar el grueso para el horario y el lugar donde consigas mejor precio.',
      },
      {
        heading: 'Shoppings y zonas turísticas',
        body: 'Las casas de cambio ubicadas dentro de shoppings o centros comerciales suelen seguir el horario del centro comercial, que es más amplio e incluye tardes, sábados y a veces domingos. En zonas turísticas como Punta del Este, los horarios se extienden durante la temporada alta y se reducen fuera de ella. Si dependés de cambiar en un día u horario puntual, conviene confirmar de antemano.',
      },
      {
        heading: 'Verificá la sucursal y aprovechá el horario online',
        body: 'Como los horarios varían, antes de ir conviene confirmar el de la sucursal específica. En Cambio Uruguay podés ver las sucursales de las casas de cambio y comparar precios sin moverte. Y si tenés cuenta, operar en línea (por ejemplo a través de eBROU) te permite cambiar sin depender del horario del mostrador, dentro de los días hábiles del mercado.',
      },
    ],
    related: [
      { label: 'Sucursales de casas de cambio', to: '/sucursales' },
      {
        label: 'Cambiar dólares en el aeropuerto de Carrasco',
        to: '/guias/cambiar-dolares-aeropuerto-carrasco',
      },
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
    ],
  },
  {
    slug: 'tipo-de-cambio-fiscal-dgi-uruguay',
    title: 'Dólar fiscal: compra del BROU, día anterior',
    description:
      'El tipo de cambio para facturar es la COMPRA del BROU del día hábil anterior, no la venta ni la del día: con esa convertís a pesos el IVA y el IRPF.',
    tag: 'FACTURACIÓN',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'El "dólar fiscal" es la compra del BROU del día hábil anterior',
        body: 'Para convertir a pesos una operación en moneda extranjera —facturar en dólares, liquidar IVA o calcular IRPF— en Uruguay no se usa cualquier cotización ni necesariamente la del día: la regla general de la DGI es tomar el tipo de cambio comprador (de compra) del Banco República (BROU) del día hábil anterior al de la operación. Por eso se lo conoce como "dólar fiscal" o "tipo de cambio para facturar". Es independiente del precio al que vos hayas comprado o vendido los dólares: a efectos impositivos vale esa referencia.',
      },
      {
        heading: 'Compra, no venta: un detalle que cambia el número',
        body: 'Un error frecuente es usar la cotización de venta o un promedio. La referencia fiscal es la de compra (comprador) del BROU, que es más baja que la de venta. Confundirlas hace que el monto en pesos —y por lo tanto el IVA o el IRPF calculado— quede mal. Si facturás o declarás en moneda extranjera, asegurate de mirar la columna de compra del Banco República.',
      },
      {
        heading: 'Por qué "el día hábil anterior"',
        body: 'La conversión se hace con la cotización del día hábil anterior al hecho gravado, no con la del mismo día. Si ese día anterior no fue hábil o no hubo cotización (fines de semana, feriados), se toma la del último día hábil con cotización disponible. El sistema de comprobantes fiscales electrónicos (eFactura) de la DGI controla justamente que el tipo de cambio declarado en un CFE en moneda extranjera respete esta referencia.',
      },
      {
        heading: 'Dónde encontrar la cotización de compra del BROU',
        body: 'En Cambio Uruguay podés ver la cotización de compra del BROU dentro del comparador de cotización del dólar, y su evolución en el histórico por casa de cambio. Para el cálculo fiscal necesitás el valor de compra del día hábil anterior; tenelo a mano al emitir la factura o al armar la declaración, porque es el dato que la DGI espera.',
      },
      {
        heading: 'Cuándo conviene consultar a un contador',
        body: 'La regla del día hábil anterior es general, pero hay matices: en el IRPF de servicios personales, por ejemplo, la renta se convierte cuando se devenga y puede recalcularse al cobrar, generando diferencias de cambio. Y algunos regímenes o tipos de operación tienen reglas propias. Si tu situación no es una factura simple, conviene confirmar el criterio con tu contador para no arrastrar errores en la liquidación.',
      },
    ],
    related: [
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
      { label: 'Histórico de cotizaciones', to: '/historico' },
      { label: 'Calculadora de IVA', to: '/herramientas/calculadora-iva' },
      { label: 'Calculadora de IRPF', to: '/herramientas/calculadora-irpf' },
    ],
    steps: [
      {
        name: 'Identificá el día hábil anterior',
        text: 'Tomá el último día hábil anterior a la fecha de tu operación; si fue feriado o fin de semana, retrocedé al último día con cotización.',
      },
      {
        name: 'Buscá la cotización de compra del BROU',
        text: 'Usá el valor de compra (comprador) del Banco República de ese día, no el de venta ni un promedio.',
      },
      {
        name: 'Convertí el monto a pesos',
        text: 'Multiplicá el importe en dólares por esa cotización de compra para obtener la base en pesos del IVA o del IRPF.',
      },
      {
        name: 'Ante dudas, confirmá con tu contador',
        text: 'Para regímenes especiales o el IRPF de servicios personales, verificá el criterio exacto con un profesional.',
      },
    ],
  },
  {
    slug: 'criptomonedas-regulacion-impuestos-uruguay',
    title: 'Criptomonedas: activos, no moneda legal',
    description:
      'No hay norma que diga cómo tributan, así que acá no hay porcentaje: la Ley 20.345 de activos virtuales regula a los exchanges ante el BCU, no tu ganancia.',
    tag: 'CRIPTO',
    updatedAt: '2026-07-12',
    sections: [
      {
        heading: 'Las criptomonedas no son moneda de curso legal',
        body: 'En Uruguay, la única moneda de curso legal es el peso uruguayo: las criptomonedas (Bitcoin, USDT y demás) no son dinero en sentido legal, sino activos. Eso no las hace ilegales —comprarlas, tenerlas y operarlas es legal—, pero sí significa que nadie está obligado a aceptarlas como pago y que, jurídicamente, no se las trata como una divisa. El tratamiento impositivo es otra cosa, y es justamente lo que todavía no está resuelto: lo vemos más abajo.',
      },
      {
        heading: 'La Ley de Activos Virtuales y el rol del Banco Central',
        body: 'Uruguay aprobó una Ley de Activos Virtuales (Ley N.º 20.345) que incorpora a los proveedores de servicios de activos virtuales (los llamados PSAV: exchanges, plataformas, custodios) bajo la órbita de supervisión del Banco Central del Uruguay (BCU). El objetivo es dar un marco a la actividad —registro, requisitos, prevención de lavado— para quienes prestan estos servicios en el país. Es un marco relativamente nuevo y en desarrollo, así que conviene seguir su reglamentación.',
      },
      {
        heading: 'Impuestos: no está resuelto, y hay que decirlo así',
        body: 'No existe una norma tributaria específica que diga cómo tributan las criptomonedas en Uruguay. Por eso acá no vas a encontrar un porcentaje: cualquier tabla que te dé una tasa exacta para cripto se está adelantando a la norma. La única posición oficial conocida de la DGI es la Consulta N.º 6.419 (2021), que —según fuentes secundarias, no accedimos a su texto primario— trataría a las criptomonedas como un bien mueble incorporal; no es una ley ni una resolución general. La Ley 20.345 de activos virtuales tampoco cambió la tributación: regula a los proveedores (PSAV) y su supervisión por el BCU. Y la reforma de 2026 no lo aclaró: ni el Decreto 95/026 ni la Resolución DGI 1517/2026 mencionan la cripto, así que ni siquiera está definido si una ganancia en cripto se considera renta de fuente uruguaya o del exterior. Si operás montos relevantes o de forma habitual, consultá a un contador.',
      },
      {
        heading: 'USDT y "dólar cripto": estable, pero no es un dólar bancario',
        body: 'El USDT y otras stablecoins buscan mantener su valor cerca de un dólar, y por eso se usan como forma de "tener dólares" dentro del mundo cripto. Pero un USDT no es un dólar billete ni un depósito bancario: depende de la plataforma donde lo tengas y del respaldo de su emisor. Para comprar dólares de forma simple y regulada, las casas de cambio siguen siendo el camino más directo; el USDT es una herramienta del ecosistema cripto, con sus propias ventajas y riesgos.',
      },
      {
        heading: 'Antes de operar, informate y asesorate',
        body: 'Esta guía es informativa y no constituye asesoramiento legal ni fiscal. La regulación de activos virtuales en Uruguay es reciente y puede cambiar, y el tratamiento impositivo depende de tu situación particular. Antes de operar montos importantes, usá plataformas serias, entendé los riesgos y, si corresponde, consultá con un profesional para cumplir con la normativa vigente.',
      },
    ],
    related: [
      {
        label: 'Impuestos sobre inversiones en Uruguay',
        to: '/impuestos-inversiones-uruguay',
      },
      { label: 'Dólar cripto y USDT en Uruguay', to: '/guias/dolar-cripto-usdt-uruguay' },
      { label: 'Glosario: USDT (Tether)', to: '/glosario/usdt' },
      { label: 'Glosario: stablecoin', to: '/glosario/stablecoin' },
      { label: 'Glosario: criptomoneda', to: '/glosario/criptomoneda' },
    ],
  },
  {
    slug: 'dolares-deteriorados-billetes-rechazados-uruguay',
    title: 'Dólares rotos pagan menos; la cara chica no',
    description:
      'Lo que baja el precio es el deterioro, no el diseño: acá toda emisión es de curso legal. Algunos bancos reciben el billete roto cobrando comisión.',
    tag: 'BILLETES',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'No todos los billetes de dólar se reciben igual',
        body: 'Aunque un billete de dólar sea auténtico, una casa de cambio o un banco en Uruguay puede rechazarlo o pagarte un poco menos si está muy deteriorado: roto, manchado, escrito, con cinta, muy gastado o de una serie antigua. No es un capricho: estos billetes son más difíciles de reinsertar en el circuito internacional, y por eso a veces se descuenta una comisión o directamente no se aceptan. Conviene revisar el estado de tus dólares antes de ir a cambiar.',
      },
      {
        heading: 'Por qué pasa esto',
        body: 'Las casas de cambio y los bancos terminan exportando o redepositando los billetes que reciben, y para ese circuito los dólares deben estar en buen estado y, muchas veces, ser de series recientes. Un billete deteriorado implica costos extra (verificación, canje, logística) que la institución traslada con una comisión o no asume. Por eso un mismo dólar puede valerte un poco menos si está feo, aunque su valor legal sea idéntico.',
      },
      {
        heading: 'El mito de la "cara chica" y la "cara grande"',
        body: 'Es común escuchar que los billetes de "cara chica" (diseños más viejos) valen menos que los de "cara grande" (rediseñados). Ese fenómeno es sobre todo del circuito informal argentino; en Uruguay, donde el mercado cambiario es libre y formal, todas las emisiones de dólar son de curso legal y valen lo mismo. Lo que sí puede bajar el precio no es el diseño en sí, sino el estado del billete (deterioro) o, en algún caso, series muy antiguas que ciertas casas prefieren no manejar.',
      },
      {
        heading: 'Cómo evitar problemas al cambiar',
        body: 'Para no quedarte con billetes "rechazables": al comprar dólares, pedí billetes en buen estado y de series recientes, y revisalos en el momento. Si vas a vender, llevá los billetes lo más prolijos posible y, si tenés alguno deteriorado, preguntá de antemano si lo toman y a qué precio. Comparar entre casas también ayuda: algunas son más flexibles que otras con el estado de los billetes.',
      },
      {
        heading: 'Si te quedó un billete deteriorado',
        body: 'Si ya tenés un dólar roto o muy gastado que no te aceptan, no lo tires: algunos bancos lo reciben con una comisión por billete deteriorado, y los billetes a los que les falta poca superficie suelen poder canjearse. Consultá en tu banco o en una casa de cambio grande cuáles son las condiciones; el valor legal del billete sigue existiendo aunque su aspecto complique la operación.',
      },
    ],
    related: [
      { label: 'Billetes y monedas de Uruguay', to: '/guias/billetes-y-monedas-de-uruguay' },
      { label: 'Glosario: dólar billete', to: '/glosario/dolar-billete' },
      { label: 'Cotización del dólar hoy', to: '/cotizacion/dolar' },
    ],
  },
  {
    slug: 'proyeccion-dolar-uruguay-se-puede-predecir',
    title: '¿A cuánto llega el dólar? Nadie lo predice',
    description:
      'El dólar flota y nadie lo predice. La referencia que hay es la mediana de la Encuesta de Expectativas del BCU, que se ajusta mes a mes y no es garantía.',
    tag: 'PROYECCIÓN',
    updatedAt: '2026-06-20',
    sections: [
      {
        heading: 'La verdad incómoda: nadie predice el dólar con certeza',
        body: 'La pregunta "¿a cuánto va a llegar el dólar?" no tiene una respuesta confiable, y conviene desconfiar de quien asegure lo contrario. En Uruguay el dólar flota: su precio lo determina el mercado, con intervenciones puntuales del Banco Central. Depende de tantos factores —decisiones de la Reserva Federal de EE.UU., la situación de Argentina y Brasil, los precios de exportación, la oferta y la demanda local— que ningún pronóstico es seguro. Lo que sí podés hacer es entender las referencias disponibles y decidir con una estrategia en lugar de una corazonada.',
      },
      {
        heading: 'Las expectativas del mercado y la encuesta del BCU',
        body: 'Una referencia útil son las expectativas del mercado. El Banco Central del Uruguay publica periódicamente una Encuesta de Expectativas Económicas, donde analistas estiman, entre otras variables, hacia dónde podría ir el tipo de cambio. Esa proyección mediana no es una garantía —se ajusta mes a mes según cambian las condiciones— pero da una idea de qué espera el mercado. Tomala como un termómetro de consenso, no como una promesa.',
      },
      {
        heading: 'Qué mueve realmente al dólar',
        body: 'El dólar en Uruguay se mueve por una combinación de factores: la política monetaria de la Reserva Federal (cuando suben las tasas en EE.UU., el dólar tiende a fortalecerse en el mundo), las condiciones de la región —en especial Argentina y Brasil—, los flujos de comercio exterior, el precio de los commodities y las decisiones del Banco Central. Por eso el precio puede moverse con noticias internacionales, no solo locales. Entender estos motores ayuda más que buscar un número mágico.',
      },
      {
        heading: 'Por qué "adivinar el piso" suele fallar',
        body: 'Mucha gente espera "el mejor momento" para comprar dólares, pero intentar cronometrar el mercado rara vez funciona: el costo de equivocarse suele superar al ahorro de acertar por unos centésimos. Si necesitás los dólares pronto, la decisión es de necesidad, no de timing. Y si ahorrás a largo plazo, el ruido diario importa poco. Esperar indefinidamente "a que baje" muchas veces termina en comprar más caro.',
      },
      {
        heading: 'Una estrategia mejor que pronosticar',
        body: 'En lugar de adivinar, definí tu horizonte y comprá de forma escalonada: dividir la compra en el tiempo promedia el precio y baja el riesgo de comprar todo en un mal momento. Mirá el histórico para ubicar si el precio de hoy está alto o bajo respecto de las últimas semanas, compará entre casas para conseguir el mejor precio y seguí las noticias del dólar para tener contexto. Con horizonte, comparación y compras escalonadas decidís mejor que con cualquier pronóstico.',
      },
    ],
    related: [
      { label: 'Histórico de cotizaciones', to: '/historico' },
      { label: 'Noticias del dólar', to: '/noticias' },
      {
        label: '¿Cuál es el mejor momento para cambiar?',
        to: '/guias/mejor-momento-cambiar-divisas',
      },
      { label: 'Cómo afecta la Fed al dólar', to: '/guias/como-afecta-la-fed-al-dolar' },
    ],
  },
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
export function guideCanonicalPath(slug: string): string {
  return getGuide(slug)?.consolidatedInto ?? `/guias/${slug}`
}

/** True cuando la guía cedió su señal a una página raíz (ver {@link Guide.consolidatedInto}). */
export function isGuideConsolidated(slug: string): boolean {
  return Boolean(getGuide(slug)?.consolidatedInto)
}
