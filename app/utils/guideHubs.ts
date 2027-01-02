// Topic hubs: SEO landing pages that organise the whole site into intuitive,
// interconnected themes (hub-and-spoke). Each hub is one page at `/temas/{slug}`
// that introduces a theme, links every guide in it and points to the related
// tools and pages elsewhere on the site. Together they are the tidy directory of
// everything Cambio Uruguay offers, grouped by what the user is trying to do.
//
// PURE module (no Vue/Nuxt runtime, relative imports only) so it can be unit
// tested and reused by the page, the sitemap route and the search index. The
// hub → guide relationship is validated by `guideHubs.test.ts`: every
// `guideSlugs` entry must resolve to a real guide, no guide belongs to two hubs,
// and every Reddit-mined guide belongs to exactly one hub.
import addedGuides from '../contenido/temas.json'
import { getGuide, type Guide } from './guides'

/** A link from a hub to another page or tool on the site, with a short blurb. */
export interface HubResource {
  label: string
  description: string
  /** App-relative path (passed through `localePath`). */
  to: string
}

/** One thematic hub grouping guides plus the related tools and pages. */
export interface GuideHub {
  /** URL-safe id, unique across {@link guideHubs} (addressable at `/temas/{slug}`). */
  slug: string
  /** H1 / on-page title. */
  title: string
  /** `<title>` and OG title (a touch longer / more keyworded than {@link title}). */
  seoTitle: string
  /** Meta description / OG subtitle. */
  description: string
  /** Short uppercase label shown on cards and the OG image. */
  tag: string
  /**
   * Short sentence-case name for filters and row metadata («Deudas y crédito»). Unlike
   * {@link tag} it is unique per hub: two hubs share the tag VIVIENDA.
   */
  label: string
  /** MDI icon for the hub card. */
  icon: string
  /** Lead paragraph(s), plain prose (rendered verbatim). */
  intro: string
  /** Slugs of the guides in this hub, in reading order. */
  guideSlugs: readonly string[]
  /** Related tools / pages elsewhere on the site, shown as a "seguí en" section. */
  resources?: readonly HubResource[]
  /** Sibling hub slugs, for cross-hub navigation. */
  relatedHubs?: readonly string[]
  /**
   * Glossary slugs (`utils/glossary.ts`) that belong to this theme. The hub page lists them, and
   * `utils/temaVecinos.ts` links each term back to the theme and its pages.
   */
  terms?: readonly string[]
}

const hubs: readonly GuideHub[] = [
  {
    slug: 'dolar-y-casas-de-cambio-uruguay',
    title: 'Dólar y casas de cambio en Uruguay',
    seoTitle: 'Dólar en Uruguay: comparar casas de cambio',
    description:
      'Comparar el dólar entre más de 40 casas de cambio, entender BILLETE, CABLE y TRANSFERENCIA, y cambiar donde más te paguen, con el comparador en vivo.',
    tag: 'DÓLAR',
    label: 'Dólar y cambio',
    icon: 'mdi-cash-multiple',
    intro:
      'El corazón de Cambio Uruguay: encontrar el mejor precio del dólar y las divisas. Acá reunimos el comparador en vivo de más de 40 casas de cambio, el histórico, el mapa de sucursales y las guías que explican cómo leer una cotización, qué significan los tipos de operación y cuándo conviene cambiar. Si querés comprar o vender dólares, euros o reales sin dejar plata en el camino, empezá por acá.',
    guideSlugs: [
      'conviene-comprar-dolares-hoy',
      'comprar-dolares-mejor-precio',
      'billete-cable-transferencia',
      'comprar-dolares-online-uruguay',
      'mejor-momento-cambiar-divisas',
      'como-leer-cotizacion-dolar',
      'glosario-terminos-cambiarios',
      'casas-de-cambio-vs-bancos',
      'evitar-comisiones-cambio',
      'euros-reales-donde-cambiar',
      'cambiar-pesos-argentinos-uruguay',
      'cambiar-monedas-poco-comunes-uruguay',
      'billetes-y-monedas-de-uruguay',
      'billete-roto-o-manchado-uruguay',
      'dolares-deteriorados-billetes-rechazados-uruguay',
      'moneda-de-uruguay',
      'pagar-en-dolares-o-pesos-uruguay',
      'documentos-para-cambiar-dolares-uruguay',
      'horarios-casas-de-cambio-uruguay',
      'cambiar-dolares-aeropuerto-carrasco',
      // Las dos del visitante que llega con plata de afuera. Entran acá y no al hub de bancos
      // porque el lector de las dos no tiene cuenta uruguaya: su alternativa al cajero ES la casa
      // de cambio, y el beneficio de IVA se pierde justamente si paga en efectivo. Los TRES
      // enlaces de contenido que recibían salían de este hub (`pagar-en-dolares-o-pesos-uruguay`,
      // `documentos-para-cambiar-dolares-uruguay` y `cambiar-dolares-aeropuerto-carrasco`).
      'cajeros-automaticos-uruguay-turistas',
      'devolucion-iva-turistas-uruguay',
      'dolares-para-viajar',
    ],
    resources: [
      {
        label: 'Dólar hoy',
        description: 'La cotización del día y su evolución.',
        to: '/dolar-hoy',
      },
      {
        label: 'Pizarra del dólar',
        description: 'Dólar, euro, real y peso argentino: compra y venta de todas las casas.',
        to: '/pizarra',
      },
      {
        label: 'Casas de cambio',
        description: 'Directorio y reputación de las casas.',
        to: '/casas-de-cambio',
      },
      {
        label: 'Comparador de cotizaciones',
        description: 'El dólar en más de 40 casas de cambio, en vivo.',
        to: '/comparar',
      },
      {
        label: 'La mejor casa de cambio',
        description:
          'Qué casa paga mejor hoy según lo que quieras hacer: comprar, vender, billete o transferencia.',
        to: '/mejor-casa-de-cambio',
      },
      {
        label: 'Histórico del dólar',
        description: 'La cotización de cada día desde 2022, casa por casa, para ver cómo se movió.',
        to: '/historico',
      },
      {
        label: 'Cotizaciones de la región',
        description:
          'El dólar en Argentina, Brasil, Paraguay, Chile y Bolivia al lado del uruguayo.',
        to: '/cotizaciones-de-la-region',
      },
      {
        label: 'Analíticas del dólar',
        description: 'Cómo se mueve el dólar en el día y entre casas, con los datos que relevamos.',
        to: '/analiticas',
      },
      {
        label: 'Últimos cambios de cotización',
        description: 'Qué casa movió su precio, en vivo.',
        to: '/ultimos-cambios',
      },
      {
        label: 'Por qué sube el dólar',
        description: 'Las razones detrás del precio.',
        to: '/por-que-sube-el-dolar',
      },
      {
        label: 'Casa de cambio cerca de mí',
        description: 'La mejor opción según dónde estás.',
        to: '/casa-de-cambio-cerca-de-mi',
      },
      { label: 'Mapa de sucursales', description: 'Dónde cambiar, en el mapa.', to: '/mapa' },
      {
        label: '¿Banco o casa de cambio?',
        description: 'Dónde conviene cambiar según el monto y la operación.',
        to: '/banco-o-casa-de-cambio-uruguay',
      },
      {
        label: 'Dólar blue hoy',
        description: 'El dólar paralelo argentino y la brecha con el oficial.',
        to: '/dolar-blue-hoy',
      },
      {
        label: 'Conversor de monedas',
        description: 'Convertí montos al instante.',
        to: '/herramientas/conversor-de-monedas',
      },
      {
        label: 'Calculadora de spread',
        description: 'Cuánto te cuesta el diferencial.',
        to: '/herramientas/calculadora-spread',
      },
      {
        label: 'Casas abiertas el fin de semana',
        description: 'Qué casas de cambio atienden sábado y domingo.',
        to: '/casas-de-cambio-abiertas-fin-de-semana',
      },
      {
        label: 'Casas de cambio en el interior',
        description: 'Quién tiene mostrador en cada departamento, y quién no sale de Montevideo.',
        to: '/casas-de-cambio-en-el-interior-uruguay',
      },
      {
        label: 'Casas habilitadas por el BCU',
        description: 'El registro del Banco Central entero, con las que no publican su cotización.',
        to: '/casas-de-cambio-habilitadas-bcu',
      },
      {
        label: 'Dónde conseguir monedas',
        // «y qué cobran» prometía un precio que la página no publica porque no existe: nadie cobra
        // por darte sencillo, lo que decide es el stock de moneda fraccionaria de cada sucursal y
        // de cada día. La tarjeta decía lo que el lector querría oír y no lo que va a encontrar.
        description: 'Qué depende de cada sucursal y qué no te va a servir.',
        to: '/donde-conseguir-monedas-uruguay',
      },
      {
        label: '¿Dólares o reales para Brasil?',
        description: 'Qué moneda conviene llevar a Brasil y dónde cambiarla.',
        to: '/llevar-dolares-o-reales-a-brasil',
      },
      {
        label: 'Comparar plataformas de cotizaciones',
        description:
          'Cambio Uruguay, DólarAhora, Dólar Uruguay y cotizacion.uy, criterio por criterio.',
        to: '/comparar-plataformas-dolar-uruguay',
      },
    ],
    terms: [
      'cotizacion',
      'tipo-de-cambio',
      'spread-cambiario',
      'casa-de-cambio',
      'dolar-billete',
      'dolar-transferencia',
      'dolar-cable',
      'dolar-interbancario',
      'dolar-ebrou',
      'divisa',
      'arbitraje',
      'mercado-cambiario',
      'brecha-cambiaria',
      'dolar-blue',
      'dolar-mep',
      'peso-argentino',
      'peso-uruguayo',
    ],
    relatedHubs: ['economia-y-mercado-uruguay', 'ahorrar-e-invertir-uruguay'],
  },
  {
    slug: 'importaciones-y-aduana-uruguay',
    title: 'Importar y aduana en Uruguay',
    seoTitle: 'Importar a Uruguay: courier y franquicia',
    description:
      'Courier, franquicia y aduana: qué impuestos paga una compra del exterior, cuánto queda exonerado, la franquicia del viajero y el costo final.',
    tag: 'ADUANA',
    label: 'Importar y aduana',
    icon: 'mdi-package-variant-closed',
    intro:
      'Comprar afuera y traerlo a Uruguay tiene reglas que conviene entender antes de pagar: el régimen de courier y la franquicia, los impuestos que se aplican, qué podés traer del viaje y qué hacer si un paquete queda trabado en la aduana. Reunimos las páginas y calculadoras que te dicen, de antemano, cuánto vas a pagar de verdad por tu compra internacional.',
    guideSlugs: [
      'comprar-online-exterior-impuestos',
      'impuesto-temu-uruguay',
      'importar-de-aliexpress-a-uruguay',
      'comprar-en-amazon-desde-uruguay',
      'comprar-en-shein-desde-uruguay',
    ],
    resources: [
      {
        // El nombre con el que la gente busca este régimen. La guía homónima del catálogo lo
        // EXPLICA; esta página lo CALCULA (cuatro compras resueltas por el mismo motor que la
        // calculadora), así que las etiquetas se separan a propósito.
        label: 'Impuesto Temu',
        description: 'Cuatro compras calculadas y el mínimo de US$ 20 de IVA por envío postal.',
        to: '/impuesto-temu-uruguay',
      },
      {
        label: 'Declarar una compra del exterior',
        description: 'Correo, courier, Amazon Global, Temu y régimen general.',
        to: '/declarar-compra-exterior-uruguay',
      },
      {
        label: 'Couriers de Uruguay',
        description: 'Comparativa de servicios puerta a puerta.',
        to: '/couriers-uruguay',
      },
      {
        label: 'Franquicia de aduana',
        description: 'Qué podés importar sin pagar de más.',
        to: '/franquicia-aduana-uruguay',
      },
      {
        // Quién puede usar esa franquicia, que es la pregunta que la página de al lado no contesta:
        // el Decreto 50/026 pide documento nacional uruguayo, así que un DNI, un CPF o un pasaporte
        // identifican ante el operador pero no habilitan la franquicia.
        label: 'Importar siendo extranjero',
        description: 'Sin cédula uruguaya podés recibir el envío, pero no usar la franquicia.',
        to: '/importar-a-uruguay-siendo-extranjero',
      },
      {
        label: 'Recibir regalos del exterior',
        description: 'Obsequios sin pagar IVA y la carta adentro del paquete.',
        to: '/recibir-regalos-del-exterior-uruguay',
      },
      {
        label: 'Franquicia del viajero',
        description: 'Qué traer del exterior sin impuestos.',
        to: '/franquicia-viajero-uruguay',
      },
      {
        // El otro mostrador del mismo cruce: la franquicia del viajero mide lo que traés en la
        // valija y esto mide la plata que llevás encima. Desde la redacción de 2026 del art. 29 de
        // la Ley 19.574 el deber de declarar alcanza también los cruces terrestres, no sólo Carrasco.
        label: 'Declarar efectivo en la Aduana',
        description: 'Hasta US$ 10.000 no se declara; por encima, en cualquier frontera.',
        to: '/declarar-dinero-en-efectivo-uruguay',
      },
      {
        label: 'Problemas con la aduana',
        description: 'Qué hacer si tu paquete queda trabado.',
        to: '/problemas-con-la-aduana-uruguay',
      },
      {
        label: 'Calculadora de impuestos de importación',
        description: 'El costo final de tu compra.',
        to: '/herramientas/calculadora-impuestos-importacion',
      },
      {
        label: 'Carrito de importación',
        description: 'Estimá el costo puesto en Uruguay.',
        to: '/herramientas/carrito-importacion',
      },
      {
        label: 'Precio de celulares',
        description:
          'Cuánto sale cada modelo en Uruguay y cuánto costaría traerlo de Estados Unidos.',
        to: '/celulares-uruguay',
      },
      {
        label: 'Consolas',
        description:
          'PlayStation, Xbox y Nintendo, nuevas y usadas, con lo que se pide por cada una.',
        to: '/consolas-uruguay',
      },
      {
        label: 'Tablets',
        description: 'iPad, Galaxy Tab y otras, nuevas y usadas, por modelo y memoria.',
        to: '/tablets-uruguay',
      },
      {
        label: 'Monitores',
        description: 'Por pulgadas, Hz y resolución, nuevos y usados.',
        to: '/monitores-uruguay',
      },
      {
        label: 'Smartwatches',
        description: 'Apple Watch, Galaxy Watch, Garmin y otros, nuevos y usados.',
        to: '/smartwatches-uruguay',
      },
      {
        label: 'Lectores de libros',
        description: 'Kindle, Kobo y otros, con el precio de cada aviso.',
        to: '/lectores-de-libros-uruguay',
      },
      {
        label: 'Proyectores',
        description: 'Para cine en casa y oficina, y miniproyectores.',
        to: '/proyectores-uruguay',
      },
      {
        label: 'Computadoras usadas',
        description: 'Notebooks, PCs y piezas usadas, contra lo que salen hoy sus mismas piezas.',
        to: '/computadoras-usadas-uruguay',
      },
      {
        label: 'Laptops usadas',
        description: 'Las notebooks de Facebook y Mercado Libre, contra lo que piden por iguales.',
        to: '/laptops-usadas-uruguay',
      },
      {
        label: 'Armar una PC',
        description: 'Con tu presupuesto y ofertas de hoy, con piezas que entran entre sí.',
        to: '/armar-pc-uruguay',
      },
      {
        label: 'Componentes de PC',
        description: 'Piezas nuevas y usadas a la venta, contra la mediana de cada modelo.',
        to: '/componentes-pc-uruguay',
      },
      {
        label: '¿Armar una PC o comprarla armada?',
        description: 'Qué rinde más por dólar y qué piezas conviene comprar usadas.',
        to: '/analisis-computadoras-uruguay',
      },
      {
        label: 'Precios de componentes de PC',
        description:
          'Procesadores, placas de video y RAM, nuevos y usados, y cuánto sale armar una PC.',
        to: '/precios-componentes-pc-uruguay',
      },
      {
        label: 'Oportunidades en computadoras usadas',
        description: 'Las que piden bastante menos que sus iguales o sus piezas, y por qué.',
        to: '/oportunidades-computadoras-usadas-uruguay',
      },
      {
        label: 'Precios de notebooks usadas',
        description: 'Por marca, procesador, generación, RAM y chip de MacBook.',
        to: '/precios-notebooks-usadas-uruguay',
      },
      {
        label: 'Tiendas online',
        description: 'Señales fechadas de cada tienda que vende a Uruguay, antes de comprarle.',
        to: '/tiendas-online-uruguay',
      },
      {
        label: '¿Envío directo o casillero?',
        description: 'Qué conviene según el peso, la tienda y la franquicia.',
        to: '/envio-directo-o-casillero-uruguay',
      },
      {
        label: 'Importar para revender',
        description: 'Qué cambia cuando lo que traés no es para vos.',
        to: '/importar-para-revender-uruguay',
      },
      {
        label: 'Dónde te entregan el paquete',
        description: 'Qué pasa con el envío cuando llega a Uruguay y dónde retirarlo.',
        to: '/donde-te-entregan-el-paquete-uruguay',
      },
      {
        label: 'Preguntas frecuentes de aduana',
        description: 'Las dudas más comunes sobre franquicias, impuestos y envíos.',
        to: '/preguntas-frecuentes-aduana-uruguay',
      },
    ],
    terms: [
      'franquicia-courier',
      'impuestos-importacion',
      'arancel-aduanero',
      'tasa-consular',
      'despachante-de-aduana',
      'tax-free',
      'iva',
      'imesi',
    ],
    relatedHubs: ['dolar-y-casas-de-cambio-uruguay', 'economia-y-mercado-uruguay'],
  },
  {
    slug: 'economia-y-mercado-uruguay',
    title: 'Economía y mercado en Uruguay',
    seoTitle: 'Economía de Uruguay: dólar, inflación y UI',
    description:
      'Por qué sube el dólar, qué es la inflación y cómo la mide el INE, qué valen la UI, la UR y la BPC, y cómo proteger tus ahorros cuando los precios suben.',
    tag: 'ECONOMÍA',
    label: 'Economía',
    icon: 'mdi-chart-areaspline',
    intro:
      '¿Por qué sube el dólar? ¿Qué pasa con la inflación y cómo afecta tus ahorros? Este tema reúne las páginas y guías que explican el contexto económico uruguayo sin tecnicismos: los indicadores que mueven todo (UI, UR, BPC), las noticias, la relación entre inflación y dólar, y qué mirar para no perder poder de compra. Entender el mercado es el primer paso para tomar mejores decisiones con tu plata.',
    guideSlugs: [
      'inflacion-y-dolar-uruguay',
      'como-afecta-la-fed-al-dolar',
      'proyeccion-dolar-uruguay-se-puede-predecir',
      'proteger-ahorros-de-la-inflacion',
      'unidad-indexada-explicada',
      'ui-ur-bpc-diferencias',
      'tasa-de-politica-monetaria-uruguay',
      'linea-de-pobreza-uruguay',
    ],
    resources: [
      {
        label: 'Actualidad',
        description: 'Aumentos, leyes y servicios que cambian, con la cuenta para tu bolsillo.',
        to: '/actualidad',
      },
      {
        label: 'Termómetro del mercado',
        description: 'Si suben, bajan o no tienen tendencia clara los precios, serie por serie.',
        to: '/termometro-del-mercado-uruguay',
      },
      {
        label: 'Evolución del alquiler',
        description: 'Cómo cambia lo que se pide por alquilar, por zona y dormitorios.',
        to: '/evolucion-precio-alquileres-uruguay',
      },
      {
        label: 'Evolución del precio de las viviendas',
        description: 'Cómo cambia lo que se pide por comprar una vivienda.',
        to: '/evolucion-precio-viviendas-uruguay',
      },
      {
        label: 'Evolución del precio de los autos',
        description: 'Cómo cambia lo que se pide por un auto usado, por modelo.',
        to: '/evolucion-precio-autos-usados-uruguay',
      },
      {
        label: 'Qué bajó y qué subió de precio',
        description: 'Los avisos que cambiaron de precio, cada uno contra el suyo de ayer.',
        to: '/cambios-de-precio-uruguay',
      },
      {
        label: 'Avisos vendidos y retirados',
        description: 'Lo que dejó de ofrecerse en los directorios y cuánto pedía.',
        to: '/avisos-vendidos-uruguay',
      },
      {
        label: 'Lo más visto en cada directorio',
        description: 'Qué autos, alquileres y productos mira más la gente esta semana.',
        to: '/lo-mas-visto-uruguay',
      },
      {
        label: 'Histórico del dólar',
        description: 'La cotización de cada día, casa por casa, desde 2022.',
        to: '/historico',
      },
      {
        label: 'Precio de la nafta',
        description: 'El precio de los combustibles de ANCAP y cómo cambió.',
        to: '/precio-de-la-nafta-uruguay',
      },
      {
        label: 'Precios de supermercado',
        description: 'Los precios oficiales del SIPC, comparados local por local.',
        to: '/precios-de-supermercado-uruguay',
      },
      {
        label: 'Indicadores (UI, UR, BPC)',
        description: 'Los valores que indexan todo.',
        to: '/indicadores',
      },
      {
        label: 'Cotizaciones de la región',
        description: 'El dólar en los países vecinos, al lado del uruguayo.',
        to: '/cotizaciones-de-la-region',
      },
      {
        label: 'Economía de Uruguay',
        description: 'Noticias económicas por tema, con IA.',
        to: '/economia-uruguay',
      },
      {
        label: 'Por qué sube el dólar',
        description: 'Las razones detrás del precio.',
        to: '/por-que-sube-el-dolar',
      },
      {
        label: 'Cotización del BCU',
        description: 'Por qué la cotización oficial no es la que te dan al cambiar.',
        to: '/cotizacion-del-bcu',
      },
      {
        label: '¿Por qué el BCU quiere más pesos?',
        description: 'La política monetaria explicada con los datos del Banco Central.',
        to: '/por-que-el-bcu-quiere-mas-pesos',
      },
      { label: 'Noticias', description: 'Actualidad del dólar y la economía.', to: '/noticias' },
      {
        label: 'TikTok de Uruguay',
        description: 'Videos cortos que explican precios, trámites y trabajo.',
        to: '/videos-de-tiktok-uruguay',
      },
      {
        label: 'Advertencias del BCU',
        description: 'Entidades no autorizadas.',
        to: '/advertencias-bcu',
      },
      {
        label: 'Conversor de Unidad Indexada',
        description: 'Pasá de UI a pesos y viceversa.',
        to: '/herramientas/conversor-unidad-indexada',
      },
      {
        label: 'Lo que Uruguay busca hoy',
        description:
          'Las tendencias de búsqueda del día y los titulares de economía, releídos cada 3 horas.',
        to: '/tendencias-uruguay',
      },
      {
        label: 'De qué habla Uruguay sobre plata',
        description: 'Los temas de dinero que más se repiten en Reddit Uruguay, con los hilos.',
        to: '/temas-de-dinero-reddit',
      },
    ],
    terms: [
      'bcu',
      'inflacion',
      'ipc',
      'tasa-de-politica-monetaria',
      'base-monetaria',
      'letras-regulacion-monetaria',
      'riesgo-pais',
      'grado-inversor',
      'devaluacion',
      'apreciacion',
      'flotacion-cambiaria',
      'dolarizacion',
      'encaje-bancario',
      'indice-medio-de-salarios',
      'mercado-spot',
      'mercado-forward',
    ],
    relatedHubs: ['dolar-y-casas-de-cambio-uruguay', 'ahorrar-e-invertir-uruguay'],
  },
  {
    slug: 'alquiler-y-vivienda-uruguay',
    title: 'Alquilar en Uruguay',
    seoTitle: 'Alquilar en Uruguay: garantías y derechos',
    description:
      'Qué garantía te piden y cuánto sale, el depósito, cómo rescindir el contrato antes de tiempo, los derechos del inquilino y el alquiler de temporada.',
    tag: 'VIVIENDA',
    label: 'Alquilar',
    icon: 'mdi-home-city-outline',
    intro:
      'Alquilar en Uruguay tiene sus reglas: qué garantía elegir, cuánto depósito te pueden pedir, qué podés reclamar y cómo salir del contrato sin pagar de más.\n' +
      'Reunimos las dudas más frecuentes sobre alquiler, las mismas que aparecen una y otra vez en foros y grupos, y las respondemos con información práctica y fuentes oficiales.\n' +
      'Si estás por firmar, buscando garantía o queriendo terminar un contrato, empezá por la guía que corresponde a tu caso.',
    guideSlugs: [
      'como-rescindir-contrato-alquiler-uruguay',
      'garantias-de-alquiler-uruguay',
      'deposito-de-alquiler-uruguay',
      'alquilar-sin-garantia-uruguay',
      'derechos-del-inquilino-uruguay',
      'que-revisar-antes-de-firmar-alquiler',
      'alquiler-temporario-uruguay',
      'irpf-de-alquileres-uruguay',
    ],
    resources: [
      {
        label: 'Alquileres',
        description:
          'Los avisos de varios portales unidos por propiedad, con la garantía que acepta cada uno.',
        to: '/alquileres-uruguay',
      },
      {
        label: 'Análisis del alquiler',
        description: 'Cuánto se pide por zona, tipo y dormitorios, calculado cada semana.',
        to: '/analisis-alquileres-uruguay',
      },
      {
        label: 'Subsidio de alquiler',
        description:
          'Lo que el MVOT paga y lo que no: topes de 8 a 12 UR, llamado y sorteo, no tu contrato.',
        to: '/subsidio-de-alquiler-uruguay',
      },
      {
        label: 'Evolución del alquiler',
        description: 'Cómo cambia el precio pedido y cómo se reparte, con tu precio al lado.',
        to: '/evolucion-precio-alquileres-uruguay',
      },
      {
        label: 'Comparar barrios',
        description: 'Precio, servicios y denuncias de cada barrio de Montevideo.',
        to: '/barrios-alquileres-uruguay',
      },
      {
        label: 'Cortes de luz',
        description: 'Minutos sin luz al mes de cada barrio, medidos del mapa público de UTE.',
        to: '/cortes-de-luz-por-barrio-uruguay',
      },
      {
        label: '¿Dónde vivir?',
        description:
          'Los barrios donde alquilar o comprar entra en tu plata, con la cuota y cómo es cada uno.',
        to: '/donde-vivir-uruguay',
      },
      {
        label: 'Vivir con el salario mínimo',
        description: 'Las formas en que el mínimo alcanza, con los alquileres de hoy que entran.',
        to: '/vivir-con-el-salario-minimo-uruguay',
      },
      {
        label: 'Tu alquiler ideal',
        description: 'Qué zonas encajan con tu presupuesto y lo que necesitás.',
        to: '/alquiler-ideal-uruguay',
      },
      {
        label: 'Guía para alquilar',
        description: 'Desde conseguir techo hasta firmar.',
        to: '/alquilar-en-uruguay',
      },
      {
        label: 'Primer alquiler',
        description: 'Presupuesto de entrada, garantía CGN, UTE, OSE y tributos.',
        to: '/primer-alquiler-uruguay',
      },
      {
        // La guía homónima del catálogo (`garantias-de-alquiler-uruguay`, arriba) explica los tipos;
        // esta página es la que CALCULA el precio y convierte los topes en UR a pesos del día. Dos
        // URLs sobre el mismo nombre, y las etiquetas se separan por eso, igual que /impuesto-temu-*.
        label: 'Cuánto cuesta la garantía',
        description: '3 % del alquiler por mes a cada parte y el tope de 18 UR, en pesos de hoy.',
        to: '/garantia-de-alquiler-uruguay',
      },
      {
        label: 'Alquilar sin recibo',
        description: 'Qué garantías aceptan a independientes y cómo presentarte.',
        to: '/alquilar-sin-recibo-de-sueldo',
      },
      {
        label: 'Alquilar en el clearing',
        description: 'Sí se puede: cómo hacerlo.',
        to: '/alquilar-estando-en-clearing',
      },
      {
        label: 'Desalojo de un alquiler',
        description: 'Los plazos de los dos regímenes, con el artículo de cada uno.',
        to: '/desalojo-de-alquiler-uruguay',
      },
      {
        label: 'Pagar en efectivo',
        description: 'La obligación de cobrarlo por banco se derogó en 2020.',
        to: '/pagar-el-alquiler-en-efectivo-uruguay',
      },
      {
        label: 'Comparar portales',
        description: 'Qué portal publica qué, y cuánto se superponen.',
        to: '/comparar-portales-de-alquiler-uruguay',
      },
      {
        label: 'Oportunidades',
        description: 'Avisos pedidos por debajo de viviendas comparables.',
        to: '/oportunidades-inmobiliarias-uruguay',
      },
      {
        label: 'Inmobiliarias',
        description: 'Qué publica cada inmobiliaria, desde sus propios avisos.',
        to: '/inmobiliarias-uruguay',
      },
      {
        label: '¿Por qué no baja el alquiler?',
        description: 'Qué sostiene el precio del alquiler, con los datos del mercado.',
        to: '/por-que-no-baja-el-alquiler-uruguay',
      },
      {
        label: 'Alquiler de temporada',
        description: 'El plazo de 120 días que lo define y el desalojo de quince.',
        to: '/alquiler-de-temporada-uruguay',
      },
      {
        label: 'Reajuste de alquileres',
        description: 'El coeficiente legal de cada mes, con el decreto que lo fija.',
        to: '/coeficiente-de-reajuste-de-alquileres-uruguay',
      },
      {
        label: 'Costo de vida',
        description: 'Cuánto necesitás para vivir donde querés.',
        to: '/herramientas/costo-de-vida',
      },
      {
        label: 'Fletes y mudanzas',
        description: 'Cuánto sale mudarse y a quién contratar.',
        to: '/fletes-mudanzas-uruguay',
      },
      {
        label: 'Armadores de muebles',
        description: 'Quién arma muebles en tu barrio y cuánto cobra por cada uno.',
        to: '/armadores-de-muebles-montevideo',
      },
      {
        label: 'Equipar una casa',
        description: 'Qué sale llenar una vivienda vacía, categoría por categoría.',
        to: '/equipar-casa-uruguay',
      },
      {
        label: 'Avisos para equipar la casa',
        description:
          'Heladeras, colchones, lavarropas y más, nuevos y usados, con filtros y tu lista.',
        to: '/equipar-casa-uruguay/productos',
      },
      {
        label: 'Cuánto gastar en un sommier',
        description: 'Qué compra cada tramo de precio y cuándo pagar más ya no compra nada.',
        to: '/cuanto-gastar-en-un-sommier-uruguay',
      },
      {
        label: 'Cortadoras de césped',
        description:
          'Tractores, cortadoras y robots nuevos y usados, con el precio típico de cada tipo.',
        to: '/cortadoras-de-cesped-uruguay',
      },
      {
        label: 'Productos que te cambian la vida',
        description: 'Lo que nombró r/uruguay, con lo que piden hoy en Mercado Libre.',
        to: '/productos-que-te-cambian-la-vida-uruguay',
      },
      {
        label: 'Pensiones estudiantiles',
        description: 'Alternativas de alojamiento para estudiantes y cuánto cuestan.',
        to: '/pensiones-estudiantiles-uruguay',
      },
      {
        label: 'Alquiler turístico',
        description:
          'Si alquilás por Airbnb o Booking: qué servicio te obliga a registrarte, el trámite, el plazo y la multa.',
        to: '/registro-alquiler-turistico-uruguay',
      },
      {
        label: 'Antes de firmar',
        description:
          'La lista para la visita, el inventario, las cláusulas que no valen y quién paga cada arreglo.',
        to: '/contrato-de-alquiler-uruguay',
      },
      {
        label: 'Mejores garantías',
        description: 'Trece garantías puntuadas por precio, requisitos, aceptación y cómo se sale.',
        to: '/mejores-garantias-de-alquiler-uruguay',
      },
      {
        label: 'Tributos domiciliarios de Montevideo',
        description:
          'Qué paga el que vive en la casa, qué paga el dueño y cómo ver si quedó deuda del inquilino anterior.',
        to: '/tributos-domiciliarios-montevideo',
      },
      {
        label: 'Web para tu casa de temporada',
        description: 'Una página propia para la casa que alquilás en verano, con recorrido 3D.',
        to: '/web-para-tu-casa-uruguay',
      },
    ],
    terms: ['ipc', 'unidad-reajustable', 'ui', 'inflacion'],
    relatedHubs: ['comprar-vivienda-uruguay', 'deudas-y-credito-uruguay'],
  },
  {
    slug: 'comprar-vivienda-uruguay',
    title: 'Comprar vivienda en Uruguay',
    seoTitle: 'Comprar casa en Uruguay: hipotecario y BHU',
    description:
      'Cómo comprar tu casa en Uruguay paso a paso: crédito hipotecario, BHU, costos de escrituración e ITP, promesa de compraventa y compra de terrenos.',
    tag: 'VIVIENDA',
    label: 'Comprar vivienda',
    icon: 'mdi-home-search-outline',
    intro:
      'Comprar vivienda es la decisión financiera más grande de la mayoría de las familias, y en Uruguay tiene pasos y costos que conviene conocer antes de empezar.\n' +
      'Los pasos y costos son estos:\n' +
      '- El crédito hipotecario y su moneda.\n' +
      '- El papel del BHU.\n' +
      '- Los gastos de escritura y el ITP.\n' +
      '- La promesa de compraventa.\n' +
      '- Qué verificar en un terreno.\n' +
      'Estas guías desarman el proceso para que sepas dónde se va la plata y qué mirar en cada etapa, sin sorpresas en la escribanía.',
    guideSlugs: [
      'comprar-primera-vivienda-uruguay',
      'credito-hipotecario-uruguay',
      'costos-de-escrituracion-uruguay',
      'bhu-como-funciona',
      'comprar-un-terreno-uruguay',
      'promesa-de-compraventa-uruguay',
      'comision-inmobiliaria-uruguay',
      'comprar-en-remate-uruguay',
      'derechos-posesorios-uruguay',
      'certificado-unico-departamental-uruguay',
    ],
    resources: [
      {
        label: 'Venta de viviendas',
        description: 'Las viviendas en venta publicadas, una ficha por anuncio.',
        to: '/venta-viviendas-uruguay',
      },
      {
        label: 'Comprar para alquilar',
        description: 'Viviendas en venta que alquiladas dejan más que lo usual en su zona.',
        to: '/oportunidades-compra-para-alquilar-uruguay',
      },
      {
        label: 'Apartamentos en pozo',
        description: 'Cuánto piden contra uno terminado, cuándo se entregan y qué revisar.',
        to: '/apartamentos-en-pozo-uruguay',
      },
      {
        label: 'Terrenos en venta',
        description: 'Terrenos, chacras y campos, con lo que se pide por m² o por hectárea.',
        to: '/terrenos-en-venta-uruguay',
      },
      {
        label: 'Oportunidades en terrenos',
        description: 'Terrenos que piden menos que los parecidos, y por qué está cada uno.',
        to: '/oportunidades-terrenos-uruguay',
      },
      {
        label: 'Casas contenedor',
        description: 'Precios por dormitorios, qué queda fuera del precio y dónde se permiten.',
        to: '/casas-contenedor-uruguay',
      },
      {
        label: 'Contenedores en venta y alquiler',
        description: 'Cajas de 20 y 40 pies, oficinas y módulos, con sus medidas.',
        to: '/contenedores-uruguay',
      },
      {
        label: 'Depósitos y galpones en alquiler',
        description: 'Precio por m² según el tamaño y la zona, con filtros de altura y camiones.',
        to: '/depositos-y-galpones-en-alquiler-uruguay',
      },
      {
        label: 'Depósitos y galpones en venta',
        description: 'Precio por m², los que se venden con renta y qué mirar antes de señar.',
        to: '/depositos-y-galpones-en-venta-uruguay',
      },
      {
        label: 'Evolución del precio de las viviendas',
        description: 'Cómo cambia lo que se pide y cómo se reparte, con tu precio al lado.',
        to: '/evolucion-precio-viviendas-uruguay',
      },
      {
        label: 'ITP: impuesto de la escritura',
        description: 'El 2 % de cada parte, y el IRPF que paga el que vende.',
        to: '/impuesto-a-las-trasmisiones-patrimoniales-uruguay',
      },
      {
        label: '¿Comprar o alquilar?',
        description: 'La cuenta completa para decidir, con precios de hoy.',
        to: '/comprar-o-alquilar-uruguay',
      },
      {
        label: 'Oportunidades',
        description: 'Viviendas pedidas por debajo de otras comparables.',
        to: '/oportunidades-inmobiliarias-uruguay',
      },
      {
        label: 'Cooperativas de vivienda',
        description: 'El tope de ingresos del MVOT, pasado a pesos de hoy.',
        to: '/cooperativas-de-vivienda-uruguay',
      },
      {
        label: 'Préstamo hipotecario',
        description: 'Por qué la cuota se firma en UI o UR, y nunca en dólares.',
        to: '/prestamo-hipotecario-uruguay',
      },
      {
        label: 'Calculadora de préstamo',
        description: 'Simulá la cuota mensual.',
        to: '/herramientas/calculadora-prestamo',
      },
      {
        label: 'Conversor de Unidad Indexada',
        description: 'La UI/UR de tu crédito, en pesos.',
        to: '/herramientas/conversor-unidad-indexada',
      },
      {
        label: 'Mejores bancos de Uruguay',
        description: 'Dónde buscar tu hipoteca.',
        to: '/mejores-bancos-uruguay',
      },
      {
        label: 'Inmobiliarias',
        description: 'Qué publica cada inmobiliaria, desde sus propios avisos.',
        to: '/inmobiliarias-uruguay',
      },
      {
        label: 'Deuda de gastos comunes',
        description: 'Qué pasa con los gastos comunes impagos al comprar.',
        to: '/deuda-de-gastos-comunes-uruguay',
      },
      {
        label: 'Impuesto de Primaria',
        description: 'Quién lo paga, cuánto es y cómo se calcula.',
        to: '/impuesto-de-primaria-uruguay',
      },
      {
        label: 'Contribución inmobiliaria',
        description: 'La fija cada intendencia: escala, adicionales y en cuántas cuotas se paga.',
        to: '/contribucion-inmobiliaria-uruguay',
      },
      {
        label: 'Valor catastral',
        description: 'El valor del que salen los dos impuestos de arriba: la cédula es gratis.',
        to: '/valor-catastral-uruguay',
      },
      {
        label: '¿Cuánto vale mi propiedad?',
        description: 'Cuánto pedir por tu casa o apartamento, en alquiler, temporada o venta.',
        to: '/cuanto-vale-mi-propiedad-uruguay',
      },
      {
        label: 'Panel para dueños e inmobiliarias',
        description: 'Seguí tus propiedades: si están en precio y qué pasa en su zona.',
        to: '/panel-inmobiliario',
      },
    ],
    terms: [
      'ui',
      'unidad-reajustable',
      'tasa-efectiva-anual',
      'tasa-de-interes',
      'incremento-patrimonial',
    ],
    relatedHubs: ['alquiler-y-vivienda-uruguay', 'herencias-y-sucesiones-uruguay'],
  },
  {
    slug: 'herencias-y-sucesiones-uruguay',
    title: 'Herencias y sucesiones en Uruguay',
    seoTitle: 'Herencias en Uruguay: testamento y deudas',
    description:
      'Si las deudas se heredan, cómo se hace un testamento, quiénes son los herederos forzosos y qué parte es la legítima, y qué paga una sucesión.',
    tag: 'HERENCIAS',
    label: 'Herencias',
    icon: 'mdi-file-document-multiple-outline',
    intro:
      'En Uruguay no existe un impuesto a la herencia como en otros países, pero la sucesión sí tiene costos y reglas que conviene entender.\n' +
      'Las herencias generan muchas dudas y algún que otro mito. Esto es lo que conviene entender:\n' +
      '- Deudas: qué pasa con las deudas del fallecido.\n' +
      '- Beneficio de inventario: cómo protegerse con él.\n' +
      '- Herederos forzosos: quiénes son.\n' +
      '- Libertad para testar: hasta dónde llega.\n' +
      'Estas guías explican, en lenguaje claro, cómo se ordena y transmite un patrimonio, y cuándo conviene la firma de un escribano o un abogado.',
    guideSlugs: [
      'como-funciona-una-sucesion-uruguay',
      'las-deudas-se-heredan-uruguay',
      'hacer-un-testamento-uruguay',
      'legitima-y-herederos-forzosos-uruguay',
      'hay-impuesto-a-la-herencia-uruguay',
    ],
    resources: [
      {
        label: 'Costos de escrituración',
        description: 'El ITP y los gastos de transmisión.',
        to: '/guias/costos-de-escrituracion-uruguay',
      },
      {
        label: 'Saldar deudas',
        description: 'Si el fallecido dejó deudas.',
        to: '/saldar-deudas-uruguay',
      },
      {
        label: 'Salir del Clearing',
        description: 'Central de Riesgos vs Clearing.',
        to: '/salir-del-clearing',
      },
    ],
    relatedHubs: ['comprar-vivienda-uruguay', 'finanzas-personales-y-jubilacion-uruguay'],
  },
  {
    slug: 'pareja-familia-y-dinero-uruguay',
    title: 'Pareja, familia y dinero en Uruguay',
    seoTitle: 'Dinero en pareja: bienes, gastos y divorcio',
    description:
      'Régimen patrimonial y separación de bienes, unión concubinaria, cómo dividir los gastos, la cuenta conjunta y qué pasa con todo eso en un divorcio.',
    tag: 'PAREJA',
    label: 'Pareja y familia',
    icon: 'mdi-account-heart-outline',
    intro:
      'Convivir es también compartir plata, y ahí aparecen dudas legales y prácticas por igual.\n' +
      '- Matrimonio: ¿qué régimen rige el tuyo, sociedad conyugal o separación de bienes?\n' +
      '- Unión concubinaria: ¿qué derechos da?\n' +
      '- En el día a día: ¿cómo dividir los gastos, conviene una cuenta conjunta, cómo hablar de dinero sin pelear?\n' +
      'Este tema junta la parte legal y la práctica para que organicen su economía de pareja de forma clara, justa y sin sorpresas, cualquiera sea la forma de su relación.',
    guideSlugs: [
      'regimen-patrimonial-matrimonio-uruguay',
      'separacion-de-bienes-uruguay',
      'union-concubinaria-uruguay',
      'como-dividir-gastos-en-pareja-uruguay',
      'cuenta-conjunta-o-separada-pareja-uruguay',
      'hablar-de-dinero-en-pareja-uruguay',
      'division-de-bienes-en-el-divorcio-uruguay',
      'divorcio-por-sola-voluntad-uruguay',
      'proteger-tu-patrimonio-en-pareja-uruguay',
      'asignacion-familiar-doble-uruguay',
      'fertilizacion-in-vitro-fnr-uruguay',
    ],
    resources: [
      {
        label: 'Hacer un testamento',
        description: 'Ordenar la herencia respetando la legítima.',
        to: '/guias/hacer-un-testamento-uruguay',
      },
      {
        label: 'Armar un presupuesto',
        description: 'La base de las finanzas compartidas.',
        to: '/guias/armar-un-presupuesto-personal-uruguay',
      },
      {
        label: 'Abrir una cuenta bancaria',
        description: 'Para la cuenta conjunta o separada.',
        to: '/guias/abrir-una-cuenta-bancaria-uruguay',
      },
      {
        label: 'Salud financiera',
        description: 'Diagnóstico para ordenar la economía.',
        to: '/salud-financiera',
      },
      {
        label: 'Mejores bancos de Uruguay',
        description: 'Elegir dónde tener las cuentas.',
        to: '/mejores-bancos-uruguay',
      },
      {
        label: 'Pensión alimenticia',
        description: 'Cuánto corresponde y cómo se fija.',
        to: '/pension-alimenticia-uruguay',
      },
      {
        label: 'Asignación familiar',
        description: 'Quién la cobra y de cuánto es.',
        to: '/asignacion-familiar-uruguay',
      },
      {
        label: 'Licencia por maternidad y paternidad',
        description: 'Cuántos días corresponden y quién los paga.',
        to: '/licencia-por-maternidad-y-paternidad-uruguay',
      },
      {
        label: 'Uruguay Abraza',
        description: 'Quién la cobra desde 2027, cuánto paga y cuándo.',
        to: '/uruguay-abraza-asignacion-unificada',
      },
      {
        label: 'Bono escolar',
        description: 'Quién lo cobra, cuánto fue en 2026 y cómo consultar con la cédula.',
        to: '/bono-escolar-uruguay',
      },
    ],
    relatedHubs: ['herencias-y-sucesiones-uruguay', 'finanzas-personales-y-jubilacion-uruguay'],
  },
  {
    slug: 'comprar-y-mantener-auto-uruguay',
    title: 'Comprar y mantener un auto en Uruguay',
    seoTitle: 'Comprar un auto en Uruguay: 0km o usado',
    description:
      '0km o usado, crédito prendario, el costo real de tener auto (patente, SOA y seguro) y cómo transferir un vehículo sin arrastrar su deuda.',
    tag: 'VEHÍCULOS',
    label: 'Autos',
    icon: 'mdi-car-outline',
    intro:
      'El auto suele ser la segunda compra más cara después de la vivienda, y la que más costos ocultos tiene.\n' +
      'Antes de decidir entre 0km y usado, de firmar un crédito prendario o de comprar de particular, conviene saber dos cosas:\n' +
      '- Costo real: cuánto cuesta realmente tener un auto en Uruguay (patente, SOA, seguro, service).\n' +
      '- Transferencia: cómo hacerla sin heredar deudas ajenas.\n' +
      'Estas guías te ayudan a comprar con los números claros y a evitar los errores más caros.',
    guideSlugs: [
      'comprar-auto-0km-o-usado-uruguay',
      'credito-prendario-auto-uruguay',
      'costos-de-tener-auto-uruguay',
      'transferir-un-auto-uruguay',
      'pagar-patente-sucive-uruguay',
      'titulo-del-auto-uruguay',
      'dar-de-baja-un-vehiculo-uruguay',
    ],
    resources: [
      {
        label: 'Autos usados',
        description: 'Los avisos de diez fuentes, con el precio comparado contra autos iguales.',
        to: '/autos-usados-uruguay',
      },
      {
        label: 'Autos 0 km',
        description: 'Precios de autos nuevos por modelo, y cuánto menos se pide por el usado.',
        to: '/autos-0km-uruguay',
      },
      {
        label: 'Repuestos de autos',
        description:
          'Piezas usadas y nuevas y autos por partes, por marca, modelo y año, con lo que se pide.',
        to: '/repuestos-de-autos-uruguay',
      },
      {
        label: 'Desarmaderos de autos',
        description:
          'A quién llamar por una pieza usada, por departamento, con dirección y teléfono.',
        to: '/desarmaderos-de-autos-uruguay',
      },
      {
        label: 'Services oficiales de autos',
        description:
          'Los talleres que cada marca nombra como suyos, por departamento, con teléfono.',
        to: '/services-oficiales-de-autos-uruguay',
      },
      {
        label: 'El mercado de autos usados',
        description:
          'Qué se ofrece, cuánto pierde cada modelo por año y qué comprás con cada presupuesto.',
        to: '/mercado-de-autos-usados-uruguay',
      },
      {
        label: '¿Qué auto usado comprar?',
        description:
          'El modelo y el año que te alcanzan, con patente, repuestos y cuánto sale tenerlo por mes.',
        to: '/que-auto-comprar-uruguay',
      },
      {
        label: 'Comparar autos usados',
        description:
          'Dos o tres modelos lado a lado: a qué año llegás con tu plata, cuánto cuesta tenerlo y en qué gana cada uno.',
        to: '/comparar-autos-usados-uruguay',
      },
      {
        label: 'Autos usados por modelo',
        description:
          'Cuántos hay en venta de cada modelo, el más barato y cuánto se pide según el año y la versión.',
        to: '/autos-usados-uruguay/precios',
      },
      {
        label: 'Preguntas sobre autos usados',
        description:
          'Automático por menos de US$ 10.000, híbrido, eléctrico, uno u otro modelo: qué hay hoy y qué cambia si aflojás un requisito.',
        to: '/autos-usados-uruguay/preguntas',
      },
      {
        label: '¿Cuánto vale mi auto?',
        description:
          'El precio de mercado de tu auto con los avisos de hoy y, si te lo ofrecen, si está caro y cuánto cuesta tenerlo.',
        to: '/cuanto-vale-mi-auto-uruguay',
      },
      {
        label: 'Calculadora de patente',
        description:
          'La patente del año con la fórmula del SUCIVE: cada cuota y cuánto se ahorra pagando contado.',
        to: '/calculadora-de-patente-uruguay',
      },
      {
        label: 'Comparativa de tasadores',
        description:
          'Doce autos y ocho motos pasados por dos tasadores gratuitos: dónde coinciden y por qué la patente da distinto.',
        to: '/comparativa-tasadores-de-autos-uruguay',
      },
      {
        label: '¿Cuánto vale mi moto?',
        description:
          'Lo que se pide por una moto como la tuya, si está cara y lo que cuesta tenerla por mes.',
        to: '/cuanto-vale-mi-moto-uruguay',
      },
      {
        label: 'Latin NCAP: los ensayos',
        description: 'Las estrellas de cada versión ensayada, con el enlace al resultado oficial.',
        to: '/latin-ncap-uruguay',
      },
      {
        label: 'Evolución del precio de los autos',
        description: 'Cómo cambia lo que se pide por cada modelo.',
        to: '/evolucion-precio-autos-usados-uruguay',
      },
      {
        label: 'Oportunidades en autos usados',
        description: 'Autos pedidos por debajo de otros iguales, revisados en su ficha.',
        to: '/oportunidades-autos-usados-uruguay',
      },
      {
        label: 'Autos chocados y con deuda',
        description: 'Lo que el aviso declara y cuánto menos se pide por eso.',
        to: '/autos-chocados-y-con-deuda-uruguay',
      },
      {
        label: 'Comprar un auto con deuda',
        description: 'Qué revisar antes de comprar un auto con deudas o multas.',
        to: '/comprar-auto-con-deuda-uruguay',
      },
      {
        label: 'Vender mi auto',
        description: 'Cómo fijar el precio y qué pide el comprador.',
        to: '/vender-mi-auto-uruguay',
      },
      {
        label: 'Cuánto sale transferir un auto',
        description:
          'La libreta sale $1.779,52 en 2026 en todo el país (SUCIVE), y qué piden las fichas oficiales.',
        to: '/cuanto-sale-transferir-un-auto-uruguay',
      },
      {
        label: 'Multas y patente',
        description: 'Cómo consultar multas y deuda de patente de un auto.',
        to: '/multas-de-transito-y-patente-uruguay',
      },
      {
        label: 'Precio de la nafta',
        description: 'Lo que cuesta cargar combustible y cómo cambió.',
        to: '/precio-de-la-nafta-uruguay',
      },
      {
        label: 'Peajes',
        description: 'Cuánto sale cada paso según cómo se pague, y quién no paga.',
        to: '/peajes-uruguay',
      },
      {
        label: 'Precio del boleto en Montevideo',
        description: 'Las tarifas del STM, cuánto más sale en efectivo y la devolución TUS.',
        to: '/precio-del-boleto-montevideo',
      },
      {
        label: 'Llevar el auto a Brasil o Argentina',
        description: 'La carta verde del Mercosur y los seis papeles que pide la norma.',
        to: '/llevar-el-auto-a-brasil-o-argentina',
      },
      {
        label: 'IMESI a los autos eléctricos',
        description: 'Cómo cambia el impuesto a los autos eléctricos.',
        to: '/impuesto-autos-electricos-uruguay',
      },
      {
        label: 'Libreta de conducir',
        description: 'Cuánto sale y qué trámite lleva sacarla o renovarla.',
        to: '/libreta-de-conducir-uruguay',
      },
      {
        label: 'Calculadora de préstamo',
        description: 'Simulá el crédito prendario.',
        to: '/herramientas/calculadora-prestamo',
      },
      {
        label: 'Préstamos en Uruguay',
        description: 'Comparar opciones de financiación.',
        to: '/prestamos-uruguay',
      },
      {
        label: 'Estafas en Uruguay',
        description: 'Evitar fraudes al comprar de particular.',
        to: '/estafas-uruguay',
      },
      {
        label: 'Seguro obligatorio (SOA)',
        description: 'Qué cubre, a quién no le paga y el tope del artículo 8.',
        to: '/seguro-obligatorio-de-auto-uruguay',
      },
      {
        label: 'Monopatines eléctricos',
        description: 'Precio nuevo y usado, con la normativa de cada departamento.',
        to: '/monopatines-electricos-uruguay',
      },
      {
        label: 'Bicicletas eléctricas',
        description: 'Precio nuevo y usado, con la normativa de cada departamento.',
        to: '/bicicletas-electricas-uruguay',
      },
      {
        label: 'Motos usadas',
        description: 'Precios por modelo y año, con la cilindrada cuando el aviso la declara.',
        to: '/motos-usadas-uruguay',
      },
      {
        label: 'Cuatriciclos',
        description: 'Cuatriciclos, UTV e infantiles, nuevos y usados, por modelo y cilindrada.',
        to: '/cuatriciclos-uruguay',
      },
      {
        label: 'El mercado de motos usadas',
        description:
          'Qué cilindrada y qué marca se ofrece, cuánto pierde por año cada modelo y qué compra cada presupuesto.',
        to: '/motos-usadas-uruguay/mercado',
      },
      {
        label: '¿Auto, moto u ómnibus?',
        description: 'Cuánto sale por mes cada modo y en cuántos meses se paga.',
        to: '/conviene-auto-moto-o-omnibus-uruguay',
      },
      {
        label: 'Autos para revender',
        description:
          'Qué modelos conservan el precio y salen rápido, y hasta cuánto pagar uno que traés del exterior.',
        to: '/mejores-autos-para-revender-uruguay',
      },
      {
        label: 'Comparar autos eléctricos',
        description:
          'Yuan Plus, Aion V, ORA 5 y EX5 lado a lado: precio, autonomía medida, patente y lo bueno y lo malo de cada uno.',
        to: '/comparar-autos-electricos-uruguay',
      },
      {
        label: 'Qué revisar en un auto eléctrico',
        description:
          'Lista para marcar, 0 km o usado: batería, enchufe, garantía, carga en tu casa y papeles.',
        to: '/que-revisar-al-comprar-un-auto-electrico-uruguay',
      },
    ],
    terms: ['imesi', 'tasa-efectiva-anual', 'arancel-aduanero'],
    relatedHubs: ['deudas-y-credito-uruguay', 'finanzas-personales-y-jubilacion-uruguay'],
  },
  {
    slug: 'deudas-y-credito-uruguay',
    title: 'Deudas y crédito en Uruguay',
    seoTitle: 'Deudas en Uruguay: préstamos y Clearing',
    description:
      'Cómo funciona el crédito en Uruguay y cómo salir de deudas: préstamos a sola firma, entender la TEA y el CFT, refinanciar, el Clearing y ser garante.',
    tag: 'CRÉDITO',
    label: 'Deudas y crédito',
    icon: 'mdi-credit-card-clock-outline',
    intro:
      'El crédito puede ser una herramienta o una trampa, y la diferencia casi siempre está en entender el costo real.\n' +
      'Estas guías explican:\n' +
      '- TEA y CFT: cómo leerlos antes de firmar.\n' +
      '- Préstamo a sola firma: cuándo conviene y cuándo no.\n' +
      '- Ser garante: qué implica.\n' +
      '- Clearing de Informes: cómo funciona frente a la Central de Riesgos del BCU.\n' +
      '- Salir de las deudas: qué caminos existen para salir de las de tarjeta o refinanciar sin empeorar.\n' +
      'La meta es que tomes deuda con los ojos abiertos y salgas de ella con un plan.',
    guideSlugs: [
      'prestamo-a-sola-firma-uruguay',
      'entender-tea-tna-y-cft',
      'refinanciar-deudas-uruguay',
      'mejorar-historial-crediticio-uruguay',
      'ser-garante-o-codeudor-riesgos-uruguay',
      'salir-de-deudas-de-tarjeta-uruguay',
      'no-pagar-prestamo-e-irse-del-pais-uruguay',
      'elegir-tarjeta-credito-beneficios-uruguay',
      'cashback-millas-o-puntos-uruguay',
      'tarjeta-debito-vs-credito-uruguay',
      'cuando-prescribe-una-deuda-uruguay',
      'cancelar-prestamo-antes-de-tiempo-uruguay',
      'me-compraron-la-deuda-uruguay',
      'saldo-a-favor-tarjeta-de-credito-uruguay',
      'como-saber-si-tengo-deudas-uruguay',
      // La otra mitad de lo que el hub ya reúne: las quince de arriba cuentan cómo se toma y
      // cómo se sale de una deuda, y el recurso /embargo-de-sueldo-uruguay cuenta qué pueden
      // sacarte del sueldo. Lo que nadie contestaba es la pregunta siguiente de ese mismo
      // lector: si pueden quedarse con la casa, y qué figura la saca del alcance del acreedor.
      'bien-de-familia-uruguay',
    ],
    resources: [
      {
        label: 'Salir del Clearing',
        description: 'Cómo funciona y cómo salir.',
        to: '/salir-del-clearing',
      },
      {
        label: 'Saldar deudas',
        description: 'Negociar y ordenar tus deudas.',
        to: '/saldar-deudas-uruguay',
      },
      {
        label: 'Préstamos en Uruguay',
        description: 'Comparar antes de pedir.',
        to: '/prestamos-uruguay',
      },
      {
        label: 'Tarjetas de crédito',
        description: 'Ranking y beneficios reales.',
        to: '/tarjetas-de-credito-uruguay',
      },
      {
        label: 'Calculadora de préstamo',
        description: 'Cuota, TEA y costo total.',
        to: '/herramientas/calculadora-prestamo',
      },
      {
        label: 'Mejores préstamos',
        description: 'Qué préstamo cuesta menos según el monto y el plazo.',
        to: '/mejores-prestamos-uruguay',
      },
      {
        label: 'Préstamo sin recibo de sueldo',
        description: 'Qué opciones hay para independientes y cuánto cuestan.',
        to: '/prestamo-sin-recibo-de-sueldo-uruguay',
      },
      {
        label: 'Préstamos para jubilados',
        description: 'El préstamo social del BPS, el BROU y cuánto te pueden descontar.',
        to: '/prestamos-para-jubilados-uruguay',
      },
      {
        label: 'Ley de usura',
        description: 'Los topes de interés que fija la ley y cómo se calculan.',
        to: '/ley-de-usura-uruguay',
      },
      {
        label: 'Adelanto de efectivo con tarjeta',
        description: 'Cuánto cobra cada emisor y el tope legal.',
        to: '/adelanto-de-efectivo-tarjeta-de-credito',
      },
      {
        label: 'Embargo de sueldo',
        description: 'Cuánto te pueden retener y qué hacer.',
        to: '/embargo-de-sueldo-uruguay',
      },
      {
        label: 'Deudas con el Estado',
        description: 'Cuándo prescriben las deudas con organismos públicos.',
        to: '/prescripcion-de-deudas-con-el-estado-uruguay',
      },
      {
        label: 'Cuándo prescribe una deuda privada',
        description: '5 años para ejecutar, 10 para demandar y 3 si firmaste un vale.',
        to: '/prescripcion-de-deudas-privadas-uruguay',
      },
      {
        label: '¿Cuotas o contado?',
        description: 'La tasa que el comercio no te dice, contra lo que rinde la plata quieta.',
        to: '/conviene-comprar-en-cuotas',
      },
      {
        label: '¿Conviene pagar todo con crédito?',
        description: 'Lo que rinde el flote contra los puntos de IVA que resignás.',
        to: '/conviene-pagar-todo-con-credito-uruguay',
      },
      {
        label: 'Historial de tasas de préstamos',
        description: 'Cuánto cambió la tasa de cada entidad y el tope de usura, mes a mes.',
        to: '/historial-tasas-prestamos-uruguay',
      },
    ],
    terms: ['tasa-efectiva-anual', 'tasa-de-interes', 'interes-compuesto'],
    relatedHubs: [
      'sueldo-trabajo-e-impuestos-uruguay',
      'finanzas-personales-y-jubilacion-uruguay',
      'bancos-y-pagos-uruguay',
    ],
  },
  {
    slug: 'sueldo-trabajo-e-impuestos-uruguay',
    title: 'Sueldo, trabajo e impuestos en Uruguay',
    seoTitle: 'Sueldo en Uruguay: recibo, aguinaldo e IRPF',
    description:
      'Nominal contra líquido en el recibo, aguinaldo, licencia y salario vacacional, despido y liquidación, IRPF y trabajar para el exterior.',
    tag: 'TRABAJO',
    label: 'Trabajo e impuestos',
    icon: 'mdi-briefcase-outline',
    intro:
      'Estas guías explican, sin jerga, cómo se arma tu sueldo en Uruguay, qué te descuentan y por qué, cómo funciona el IRPF por franjas y qué tener en cuenta si trabajás para clientes del exterior.\n' +
      'Responden preguntas como estas:\n' +
      '- Líquido y nominal: ¿por qué tu líquido es tanto menor que el nominal?\n' +
      '- Aguinaldo, licencia y despido: ¿cómo se calcula el aguinaldo, la licencia o lo que te corresponde si te despiden?\n' +
      '- Certificación: ¿qué cobrás si te certificás?\n' +
      'Saber leer tu recibo y entender estos derechos es el primer paso para reclamar lo que corresponde y planificar mejor.',
    guideSlugs: [
      'entender-tu-recibo-de-sueldo-uruguay',
      'horas-extra-en-uruguay',
      'feriados-en-uruguay-como-se-pagan',
      'trabajar-el-24-y-31-de-diciembre-uruguay',
      'llegar-tarde-tolerancia-y-sanciones-uruguay',
      'como-se-calcula-el-aguinaldo-uruguay',
      'aguinaldo-casos-especiales-uruguay',
      'licencia-y-salario-vacacional-uruguay',
      'me-certifique-subsidio-por-enfermedad-uruguay',
      'despido-y-liquidacion-uruguay',
      'despido-por-embarazo-uruguay',
      'periodo-de-prueba-uruguay',
      'lactancia-en-el-trabajo-uruguay',
      'trabajo-en-negro-uruguay',
      'acoso-laboral-uruguay',
      'como-funciona-el-irpf-uruguay',
      'trabajar-para-el-exterior-desde-uruguay',
      'salario-minimo-uruguay-cuanto-es',
      'aumento-salarial-uruguay',
      'trabajo-domestico-uruguay',
      'cuenta-sueldo-elegir-banco-uruguay',
      'me-quede-sin-trabajo-mutualista-fonasa-uruguay',
      'como-pedir-un-aumento-de-sueldo-uruguay',
      'pedir-que-me-despidan-uruguay',
    ],
    resources: [
      {
        label: 'Conseguir trabajo',
        description: 'Qué hacer hoy, esta semana y este mes según tu caso.',
        to: '/conseguir-trabajo-uruguay',
      },
      {
        label: 'Llamados públicos abiertos',
        description: 'Los del Estado, ordenados por los estudios que piden.',
        to: '/llamados-publicos-uruguay',
      },
      {
        label: 'Dónde dejar el currículum',
        description: 'La página de empleo oficial de más de cien empresas.',
        to: '/donde-dejar-el-curriculum-uruguay',
      },
      {
        label: 'Hacer el currículum',
        description: 'Contestás unas preguntas y bajás el PDF, sin cuenta.',
        to: '/hacer-curriculum-uruguay',
      },
      {
        label: 'Programas de empleo y cursos',
        description: 'Cuáles hay, para quién son y si están abiertos.',
        to: '/programas-de-empleo-uruguay',
      },
      {
        label: 'Si te quedás sin techo',
        description: 'A quién llamar y a dónde ir hoy.',
        to: '/ayuda-si-te-quedas-sin-techo-uruguay',
      },
      {
        label: 'Cuánto me tienen que pagar',
        description:
          'Tu mínimo es el laudo de tu grupo y categoría, no el Salario Mínimo Nacional.',
        to: '/cuanto-me-tienen-que-pagar-uruguay',
      },
      {
        label: 'Salario real',
        description: '¿Los sueldos le ganan a la inflación? El índice del INE, privado y público.',
        to: '/salario-real-uruguay',
      },
      {
        label: 'Calculadora de sueldo líquido',
        description: 'Del nominal al líquido, con aportes.',
        to: '/herramientas/calculadora-sueldo-liquido',
      },
      {
        label: 'Calculadora de IRPF',
        description: 'Cuánto IRPF pagás por franjas.',
        to: '/herramientas/calculadora-irpf',
      },
      {
        label: 'Declaración de IRPF',
        description: 'Quién está obligado, desde qué sueldo retienen y qué pasa si da a pagar.',
        to: '/declaracion-de-irpf-uruguay',
      },
      {
        label: 'Crédito fiscal por alquiler',
        description: 'El 8 % del alquiler al IRPF, y el requisito que no está en la ley.',
        to: '/credito-fiscal-por-alquiler-uruguay',
      },
      {
        label: 'Devolución de FONASA',
        description: 'Quién cobra el excedente del aporte, cuánto es y desde cuándo se paga.',
        to: '/devolucion-fonasa-uruguay',
      },
      {
        label: 'Cambiar de mutualista',
        description:
          'El mes que te toca por el último dígito de la cédula, y a ASSE en cualquier momento.',
        to: '/cambiar-de-mutualista-uruguay',
      },
      {
        label: 'Fondo de Solidaridad',
        description: 'Quién aporta, cuánto por año en pesos y hasta cuándo se paga.',
        to: '/fondo-de-solidaridad-uruguay',
      },
      {
        label: 'Calculadora de aguinaldo',
        description: 'Tu SAC según lo ganado.',
        to: '/herramientas/calculadora-aguinaldo',
      },
      {
        label: 'Licencia y salario vacacional',
        description: 'Cuántos días generaste y cuánto te tienen que pagar antes de salir.',
        to: '/herramientas/calculadora-licencia-y-salario-vacacional',
      },
      {
        label: 'Subsidio por enfermedad',
        description: 'Cuánto paga el BPS por los días certificados.',
        to: '/herramientas/calculadora-subsidio-por-enfermedad',
      },
      {
        label: 'Seguro de paro',
        description: 'Cuánto cobrás, por cuántos meses y por qué baja.',
        to: '/seguro-de-paro-uruguay',
      },
      {
        label: 'Denunciar trabajo en negro',
        description: 'Las tres puertas: Inspección, BPS y conciliación.',
        to: '/denunciar-trabajo-en-negro-uruguay',
      },
      {
        label: 'Trabajo zafral o de temporada',
        description:
          'Aguinaldo, licencia y vacacional se cobran; la indemnización por despido, no.',
        to: '/trabajo-zafral-uruguay',
      },
      {
        label: 'Qué empresa abrir',
        description: 'Para facturar como unipersonal o empresa.',
        to: '/que-empresa-abrir-uruguay',
      },
      {
        label: 'Horas extras',
        description: 'Cuánto se pagan y cómo se calculan.',
        to: '/horas-extras-uruguay',
      },
      {
        // Va pegada a horas extras porque la regla de jornada del teletrabajo es la excepción a la
        // de esa página: el exceso DIARIO no es trabajo extraordinario, se compensa con horas no
        // trabajadas en la misma semana (Ley 19.978, art. 8). Quien llega buscando horas extras y
        // teletrabaja necesita saber eso antes de hacer la cuenta.
        label: 'Teletrabajo',
        description: '8 horas de desconexión, y sin acuerdo el equipo lo pone la empresa.',
        to: '/teletrabajo-uruguay',
      },
      {
        label: 'Feriados que se corren al lunes',
        description: 'Son tres: 19 de abril, 18 de mayo y 12 de octubre (Ley 16.805, art. 2).',
        to: '/feriados-que-se-corren-uruguay',
      },
      {
        label: 'Feriados 2027',
        description: 'Las 15 fechas, los 6 fines de semana largos y los 4 que caen fin de semana.',
        to: '/feriados-2027-uruguay',
      },
      {
        label: 'Cuándo se cobra el aguinaldo',
        description:
          'Hasta el 20 de diciembre de 2026 por decreto; la cuota de junio y quién paga.',
        to: '/cuando-se-cobra-el-aguinaldo-uruguay',
      },
      {
        label: 'Salario vacacional',
        description: 'Cuánto es y cuándo se cobra.',
        to: '/salario-vacacional-uruguay',
      },
      {
        label: 'Indemnización por despido',
        description: 'Cuánto corresponde y cómo se calcula.',
        to: '/indemnizacion-por-despido-uruguay',
      },
      {
        label: 'Renunciar al trabajo',
        description: 'Qué cobrás y qué tenés que avisar.',
        to: '/renunciar-al-trabajo-uruguay',
      },
      {
        label: 'Licencias especiales',
        description: 'Qué licencias pagas existen y cuántos días dan.',
        to: '/licencias-especiales-uruguay',
      },
      {
        label: 'Licencia de la construcción',
        description: 'En la obra las paga el BPS: tres pagos al año y el tope de 16 días.',
        to: '/licencia-de-la-construccion-uruguay',
      },
      {
        label: 'Accidente de trabajo',
        description:
          'La Ley 16.074 (art. 9) mantiene la indemnización aun con culpa grave tuya: sólo se pierde si fue a propósito.',
        to: '/accidente-de-trabajo-uruguay',
      },
      {
        label: 'Trabajar antes de los 18',
        description: 'Desde los 15 con el carné del INAU: hasta 6 horas por día y entre 6 y 22.',
        to: '/trabajo-para-menores-de-edad-uruguay',
      },
      {
        label: 'Mercado IT',
        description: 'Cómo ven el trabajo en software en r/CharruaDevs.',
        to: '/mercado-it-uruguay',
      },
      {
        label: 'Tiempos de espera en salud',
        description:
          'Poné las dos fechas: si la mutualista se pasó del plazo, sale el reclamo escrito.',
        to: '/tiempos-de-espera-mutualista-uruguay',
      },
    ],
    terms: [
      'irpf',
      'irpf-categoria-i',
      'irpf-categoria-ii',
      'iass',
      'bpc',
      'dgi',
      'irnr',
      'residencia-fiscal',
      'indice-medio-de-salarios',
    ],
    relatedHubs: [
      'deudas-y-credito-uruguay',
      'ahorrar-e-invertir-uruguay',
      'emprender-y-empresa-uruguay',
      'derechos-y-reclamos-uruguay',
    ],
  },
  {
    slug: 'derechos-y-reclamos-uruguay',
    title: 'Derechos y reclamos en Uruguay',
    seoTitle: 'Reclamos en Uruguay: abogado gratis y MTSS',
    description:
      'Sueldo impago y conciliación ante el MTSS, qué puede y qué no una empresa de cobranza, dónde hay abogado gratis y a qué organismo va cada reclamo.',
    tag: 'DERECHOS',
    label: 'Derechos y reclamos',
    icon: 'mdi-scale-balance',
    intro:
      'Reclamar en Uruguay no es una sola cosa: cada problema tiene su ventanilla, su plazo y su límite. Acá está el mapa.\n' +
      '- Si te deben el sueldo: qué hacer y por qué la conciliación ante el Ministerio de Trabajo frena el reloj de la prescripción.\n' +
      '- Empresas de cobranza: qué puede exigir de verdad una y por qué no puede tocarte el sueldo.\n' +
      '- Abogado sin plata: dónde conseguirlo y qué materia toma cada puerta.\n' +
      '- Banco, empresa de luz o tienda: a qué organismo va tu caso cuando ese es el proveedor.\n' +
      'Está escrito con la norma al lado y con los límites dichos: qué te resuelve cada camino y qué no.',
    guideSlugs: [
      'me-deben-el-sueldo-uruguay',
      'abogado-gratis-uruguay',
      'estudio-de-cobranza-uruguay',
      'devoluciones-y-cambios-en-tiendas-uruguay',
      'pirotecnia-prohibida-uruguay',
    ],
    resources: [
      {
        label: 'A quién le reclamo',
        description: 'El organismo que corresponde a cada problema.',
        to: '/a-quien-le-reclamo-uruguay',
      },
      {
        label: 'Reclamos a la Intendencia por barrio',
        description:
          'Alumbrado, saneamiento y limpieza: cuántos reclamos registra cada barrio de Montevideo.',
        to: '/reclamos-a-la-intendencia-por-barrio-uruguay',
      },
      {
        label: 'Compensación por corte de luz',
        description: 'No se pide: la calcula URSEA por semestre y se descuenta de la factura.',
        to: '/compensacion-por-corte-de-luz-uruguay',
      },
      {
        label: 'Defensa del Consumidor',
        description: 'Qué puede hacer por vos y qué no.',
        to: '/defensa-al-consumidor-uruguay',
      },
      {
        label: 'Derechos en compras online',
        description: 'Retracto, vicios y remedios de la Ley 17.250.',
        to: '/derechos-consumidor-compras-online',
      },
      {
        label: 'Reclamar sin abogado',
        description: 'Hasta 100 UR el reclamo de consumo va al Juzgado de Paz.',
        to: '/reclamar-sin-abogado-uruguay',
      },
      {
        label: 'Estafas en Uruguay',
        description: 'Cómo actuar y dónde denunciar.',
        to: '/estafas-uruguay',
      },
      {
        label: 'Preguntas verificadas',
        description: 'Respuestas con la fuente oficial al lado.',
        to: '/preguntas-economia-personal',
      },
      {
        label: 'Tiendas online',
        description: 'Señales fechadas de cada tienda antes de comprarle.',
        to: '/tiendas-online-uruguay',
      },
      {
        label: '¿El descuento es real?',
        description: 'Cada oferta de CyberLunes y Black Friday contra su propio historial.',
        to: '/ciberlunes-y-black-friday-uruguay',
      },
      {
        label: 'Me cobran algo que no autoricé',
        description: 'Cómo desconocer un cargo en la tarjeta.',
        to: '/me-cobran-algo-que-no-autorice',
      },
      {
        label: 'Sodimac canceló tu compra',
        description: 'Cómo reclamar si Sodimac canceló una compra que ya pagaste.',
        to: '/reclamo-sodimac-compra-cancelada',
      },
      {
        label: 'Denunciar ruidos molestos',
        description: 'Dónde y cómo denunciar ruidos en tu barrio.',
        to: '/denunciar-ruidos-molestos-uruguay',
      },
      {
        label: 'Me grabaron y publicaron el video',
        description: 'Qué norma te ampara, por dónde se pide el retiro y qué plazos corren.',
        to: '/grabacion-sin-consentimiento-uruguay',
      },
    ],
    relatedHubs: [
      'sueldo-trabajo-e-impuestos-uruguay',
      'deudas-y-credito-uruguay',
      'tramites-y-documentos-uruguay',
    ],
  },
  {
    slug: 'ahorrar-e-invertir-uruguay',
    title: 'Ahorrar e invertir en Uruguay',
    seoTitle: 'Ahorrar e invertir en Uruguay: desde cero',
    description:
      'Cómo empezar a ahorrar e invertir en Uruguay: fondo de emergencia, interés compuesto, plazo fijo, la bolsa de USA, renta fija, dólares y evitar estafas.',
    tag: 'INVERSIÓN',
    label: 'Ahorro e inversión',
    icon: 'mdi-chart-line',
    intro:
      'Invertir no es para pocos ni requiere fortunas: empieza por ordenar lo básico y entender un puñado de conceptos.\n' +
      'Estas guías te llevan por estos temas:\n' +
      '- El fondo de emergencia y el interés compuesto.\n' +
      '- El plazo fijo y los bonos.\n' +
      '- La bolsa de Estados Unidos.\n' +
      '- La decisión de ahorrar en dólares.\n' +
      'Lo hacen con una mirada honesta sobre riesgo, costos e impuestos en Uruguay, y sobre cómo reconocer las estafas que abundan.\n' +
      'La idea es simple y la repetimos: educación antes que especulación.',
    guideSlugs: [
      'como-empezar-a-invertir-uruguay',
      'fondo-de-emergencia-como-armarlo-uruguay',
      'plazo-fijo-en-uruguay-conviene',
      'invertir-en-la-bolsa-de-usa-desde-uruguay',
      'bonos-y-renta-fija-uruguay',
      'bonos-globales-de-uruguay',
      'invertir-en-ute-obligaciones-negociables',
      'conviene-ahorrar-en-dolares-uruguay',
      // La de al lado contesta "¿conviene?" y ésta "¿en qué moneda, según en qué vas a gastar?":
      // dos preguntas distintas sobre la misma plata, y por eso las etiquetas no se repiten.
      'ahorrar-en-dolares-o-pesos',
      // El tercer activo de refugio del sitio, detrás del par de arriba: el oro. Entra acá porque
      // `moneda-refugio`, `oro`, `onza-troy` y `quilate` ya son cuatro de los `terms` de este tema
      // —o sea que el glosario del hub ya explicaba lo que esta guía calcula— y su propio `related`
      // apunta a `/cotizacion/oro` y `/cotizacion/dolar`, que son las dos cotizaciones de las que
      // sale su número.
      'precio-del-oro-en-uruguay',
      'interes-compuesto-explicado-uruguay',
      'errores-y-estafas-al-invertir-uruguay',
      'comprar-criptomonedas-en-uruguay',
      // Las dos que le faltaban al lado de la de arriba, que contesta CÓMO se compra: qué es lo que
      // se está comprando cuando dice «dólar» (`usdt` y `stablecoin` ya son `terms` de este tema, y
      // los dos son el `related` escrito a mano de esa guía) y bajo qué marco se opera y cómo
      // tributa, que es la pregunta que este hub ya recibe por `/impuestos-inversiones-uruguay` y
      // `/herramientas/calculadora-impuestos-inversiones`, sus dos recursos de impuestos.
      'dolar-cripto-usdt-uruguay',
      'criptomonedas-regulacion-impuestos-uruguay',
      // El impuesto de TENER va en este tema y no en el del sueldo: este hub ya lleva como recurso
      // `/impuestos-inversiones-uruguay`, que es el impuesto de lo que RINDE, así que acá el par
      // queda completo. Y el lector que cruza los $ 6.653.000 llegó ahí ahorrando o comprando, que
      // es de lo que habla el `intro` de este tema.
      'impuesto-al-patrimonio-uruguay',
    ],
    resources: [
      {
        label: 'Dónde invertir en Uruguay',
        description: 'Bancos, brokers, renta fija y cripto.',
        to: '/inversiones-uruguay',
      },
      {
        label: 'Impuestos a las inversiones',
        description: 'Cómo tributan tus rentas.',
        to: '/impuestos-inversiones-uruguay',
      },
      {
        label: 'Invertir en proyectos uruguayos',
        description: 'Economía real: agro, inmobiliario y más.',
        to: '/invertir-en-proyectos-uruguayos',
      },
      {
        label: 'Calculadora de plazo fijo',
        description: 'Simulá el rendimiento.',
        to: '/herramientas/calculadora-plazo-fijo',
      },
      {
        label: 'Letras de Regulación Monetaria',
        description: 'La tasa de la última licitación del BCU y si le gana al plazo fijo.',
        to: '/letras-de-regulacion-monetaria-uruguay',
      },
      {
        label: 'Calculadora de impuestos a inversiones',
        description: 'El IRPF de tus rentas de capital.',
        to: '/herramientas/calculadora-impuestos-inversiones',
      },
      {
        label: 'Cuenta remunerada',
        description: 'Qué cuentas pagan interés y cuánto.',
        to: '/cuenta-remunerada-uruguay',
      },
      {
        label: 'Dólares a pesos para que rindan',
        description: 'Cuánto deja Prex o Mercado Pago después del spread de ida y vuelta.',
        to: '/conviene-pasar-dolares-a-pesos-uruguay',
      },
      {
        label: 'Préstamos P2P',
        description: 'Prestar a personas por plataformas: rendimiento y riesgo.',
        to: '/prestamos-p2p-uruguay',
      },
      {
        label: 'Indicadores',
        description: 'Inflación, UI, UR y las tasas que mueven tus ahorros.',
        to: '/indicadores',
      },
    ],
    terms: [
      'plazo-fijo',
      'interes-compuesto',
      'tasa-efectiva-anual',
      'tasa-de-interes',
      'liquidez',
      'moneda-refugio',
      'oro',
      'onza-troy',
      'quilate',
      'criptomoneda',
      'stablecoin',
      'usdt',
      'cobertura-cambiaria',
      'renta-de-fuente-extranjera',
      'incremento-patrimonial',
      'step-up-2025',
      'crs',
    ],
    relatedHubs: ['finanzas-personales-y-jubilacion-uruguay', 'economia-y-mercado-uruguay'],
  },
  {
    slug: 'finanzas-personales-y-jubilacion-uruguay',
    title: 'Finanzas personales y jubilación en Uruguay',
    seoTitle: 'Jubilación, AFAP y presupuesto en Uruguay',
    description:
      'Presupuesto personal, qué seguros conviene tener, jubilación y AFAP, cómo planificar el retiro, las facturas del hogar y cómo no caer en una estafa.',
    tag: 'FINANZAS',
    label: 'Finanzas y jubilación',
    icon: 'mdi-heart-pulse',
    intro:
      'La salud financiera se construye con hábitos, no con golpes de suerte: un presupuesto realista, los seguros justos, una cuenta bien elegida y una mirada temprana a la jubilación.\n' +
      'Estas guías cubren lo esencial de la vida financiera en Uruguay, para que tu dinero trabaje a favor tuyo, hoy y a largo plazo:\n' +
      '- Cómo armar un presupuesto.\n' +
      '- Qué seguros valen la pena.\n' +
      '- Cómo funcionan las AFAP y el sistema jubilatorio.\n' +
      '- Cómo abrir una cuenta o usar billeteras digitales.\n' +
      '- Cómo no caer en estafas.',
    guideSlugs: [
      'armar-un-presupuesto-personal-uruguay',
      'que-seguros-conviene-tener-uruguay',
      'jubilacion-y-afap-como-funciona-uruguay',
      'reforma-jubilatoria-uruguay-que-cambia',
      'elegir-o-cambiar-de-afap-uruguay',
      'planificar-tu-retiro-uruguay',
      'abrir-una-cuenta-bancaria-uruguay',
      'billeteras-digitales-uruguay-como-funcionan',
      'como-evitar-estafas-financieras-uruguay',
      'educacion-financiera-para-jovenes-uruguay',
      'subsidio-expensas-funerarias-bps-uruguay',
      'asistente-personal-bps-uruguay',
      'cobrar-jubilacion-uruguaya-desde-el-exterior',
      'jubilacion-parcial-uruguay',
      'trabajar-estando-jubilado-uruguay',
      'viviendas-para-jubilados-bps-uruguay',
      'historia-laboral-bps-uruguay',
      'usuario-personal-bps-uruguay',
      'aumento-de-jubilaciones-uruguay',
      'canasta-fin-de-ano-bps-uruguay',
      'cuanto-cuesta-un-sepelio-uruguay',
      'precio-supergas-garrafa-uruguay',
      'conviene-poner-paneles-solares-uruguay',
    ],
    resources: [
      {
        label: 'Salud financiera',
        description: 'Diagnóstico e ideas de ingreso extra.',
        to: '/salud-financiera',
      },
      {
        label: 'Mejores bancos de Uruguay',
        description: 'Comparativa de bancos y fintech.',
        to: '/mejores-bancos-uruguay',
      },
      {
        label: 'Apps de economía',
        description: 'Las apps que te ordenan la plata.',
        to: '/apps-economia-uruguay',
      },
      {
        label: 'Preguntas de finanzas personales',
        description: 'Las dudas más comunes, respondidas.',
        to: '/preguntas-economia-personal',
      },
      // El BPS y la jubilación: el tema se llama "y jubilación" y sus páginas propias estaban
      // fuera de él (sólo entraban las guías), así que las siete se ignoraban entre sí.
      {
        label: '¿Cuándo me puedo jubilar?',
        description: 'La edad y los años de trabajo que pide tu generación, según la Ley 20.130.',
        to: '/cuando-me-puedo-jubilar-uruguay',
      },
      {
        label: 'Cómputo por hijo',
        description:
          'Un año de servicios por hijo, hasta cinco, y dos más por discapacidad severa.',
        to: '/computo-por-hijo-jubilacion-uruguay',
      },
      {
        label: 'IASS: impuesto a las jubilaciones',
        description: 'Desde cuánto se paga, la escala marginal y el caso de varios organismos.',
        to: '/iass-uruguay',
      },
      {
        label: 'Reconocer años trabajados',
        description:
          'Lo anterior al 1/4/1996 no figura en la historia laboral: el plazo por fecha de nacimiento.',
        to: '/reconocer-anos-trabajados-uruguay',
      },
      {
        label: 'Desvincularme de una AFAP',
        description: 'Revocar la opción del artículo 8, entre los 40 y los 49 años.',
        to: '/desvincularme-de-la-afap-uruguay',
      },
      {
        label: 'Fecha de cobro del BPS',
        description: 'Cuándo y dónde cobrás, y cómo consultar tu fecha por mensaje.',
        to: '/fecha-de-cobro-bps-uruguay',
      },
      {
        label: 'Suplemento solidario del BPS',
        description: 'Quién lo cobra, cuánto paga y cómo pedirlo.',
        to: '/suplemento-solidario-bps',
      },
      {
        label: 'Pensión a la vejez',
        description: 'Requisitos y monto de la prestación para mayores sin jubilación.',
        to: '/pension-a-la-vejez-uruguay',
      },
      {
        label: 'Pensión por sobrevivencia',
        description:
          'Viudez: por cuántos años se cobra según la edad al fallecimiento, y de qué es el 66 %.',
        to: '/pension-por-sobrevivencia-uruguay',
      },
      {
        label: 'Jubilación por incapacidad',
        description:
          'El subsidio transitorio dura hasta 3 años y tiene piso; la jubilación total es vitalicia y no.',
        to: '/jubilacion-por-incapacidad-uruguay',
      },
      {
        label: 'Residenciales para adultos mayores',
        description:
          'Cuáles están habilitados, por departamento y barrio, y qué mirar en la visita.',
        to: '/residenciales-para-adultos-mayores-uruguay',
      },
      {
        label: 'Elecciones del BPS 2026',
        description: 'Quién está obligado a votar y cuánto es la multa.',
        to: '/elecciones-bps-2026',
      },
      {
        label: 'Estafas en Uruguay',
        description: 'Reconocer y evitar fraudes.',
        to: '/estafas-uruguay',
      },
      {
        label: 'Plan de vida por ingreso',
        description: 'El orden de cada peso según lo que ganás.',
        to: '/plan-de-vida-uruguay',
      },
      {
        label: 'Vivir con $ 25.000',
        description: 'Cómo se reparte un sueldo chico, con precios de hoy.',
        to: '/vivir-con-25000-pesos-uruguay',
      },
      {
        label: 'Vivir con el salario mínimo',
        description: 'Pieza, interior o dos sueldos: la cuenta que cierra y los avisos que entran.',
        to: '/vivir-con-el-salario-minimo-uruguay',
      },
      {
        label: 'Precios de supermercado',
        description: 'Dónde sale menos la misma canasta.',
        to: '/precios-de-supermercado-uruguay',
      },
      {
        label: 'Tickets y órdenes de mutualistas',
        description: 'Lo que cobra cada una de las 34 instituciones, del tarifario del MSP.',
        to: '/tickets-mutualistas-uruguay',
      },
      {
        label: 'Precios del dentista',
        description: 'Cuánto sale cada tratamiento y dónde sale menos.',
        to: '/precios-dentista-uruguay',
      },
      {
        label: 'Negocios por rubro',
        description: 'Dentistas, ferreterías, farmacias y otros, por barrio.',
        to: '/negocios-uruguay',
      },
      {
        label: 'Meal prep',
        description: 'Una semana de comidas en un día de cocina, con precios del SIPC.',
        to: '/meal-prep-uruguay',
      },
      // Los tres servicios del hogar, que entran juntos porque son un racimo: sus propias
      // páginas se declaran hermanas («los tres servicios del hogar con la misma gramática») y se
      // enlazan entre ellas, pero ninguna figuraba en ningún `resources`, así que el racimo era
      // una isla que el bloque «Más sobre este tema» no alcanzaba desde ninguna página. El tema es
      // el suyo por la vecina más cercana: acá ya estaba TODO gasto recurrente de la casa —la
      // garrafa de supergas, la canasta del supermercado, los tickets de mutualista, la semana de
      // comidas— menos los tres que llegan como factura.
      {
        label: 'Factura de UTE alta',
        description:
          'Qué tarifa te conviene: los escalones del kWh son progresivos y la potencia se paga sin consumir.',
        to: '/factura-de-ute-uruguay',
      },
      // Al lado de la factura que vienen a bajar.
      {
        label: 'Paneles solares',
        description: 'Empresas que instalan, dónde trabajan y qué precios publican.',
        to: '/paneles-solares-uruguay',
      },
      {
        label: 'Precios de equipos solares',
        description:
          'Paneles, inversores, baterías y kits publicados, con el precio por watt y por kWh.',
        to: '/paneles-solares-uruguay/equipos',
      },
      {
        label: 'Calculadora de paneles solares',
        description: 'Si conviene poner paneles en tu casa, según lo que consumís y tu tarifa.',
        to: '/herramientas/calculadora-paneles-solares',
      },
      {
        label: 'Factura de OSE',
        description:
          'El saneamiento vuelve a cobrar cada metro cúbico: es el 100 % del cargo variable del agua.',
        to: '/factura-de-ose-uruguay',
      },
      {
        label: 'Cortes de agua por barrio',
        description: 'Cuántos cortes programados avisó OSE en cada zona, archivados uno por uno.',
        to: '/cortes-de-agua-por-barrio-uruguay',
      },
      {
        label: 'Planes de Antel',
        description:
          'Celular y fibra: cada plan con su precio, y cuál alcanza según los gigas que usás.',
        to: '/planes-antel-uruguay',
      },
      {
        label: 'Deuda con Antel',
        description: 'Corta por facturas impagas y no por días, y la reconexión no tiene cargo.',
        to: '/que-pasa-si-no-pago-antel',
      },
      {
        label: 'Sillas de escritorio',
        description: 'Precios por modelo en tiendas uruguayas, y qué opina r/CharruaDevs.',
        to: '/sillas-escritorio-uruguay',
      },
    ],
    terms: ['iass', 'bpc', 'ui', 'unidad-reajustable', 'interes-compuesto', 'inflacion'],
    relatedHubs: [
      'ahorrar-e-invertir-uruguay',
      'deudas-y-credito-uruguay',
      'bancos-y-pagos-uruguay',
    ],
  },
  {
    slug: 'emprender-y-empresa-uruguay',
    title: 'Emprender y tener una empresa en Uruguay',
    seoTitle: 'Emprender en Uruguay: monotributo o empresa',
    description:
      'Monotributo o empresa unipersonal, cómo facturar como freelancer, qué impuestos paga cada figura y cuál conviene según cuánto facturás.',
    tag: 'EMPRENDER',
    label: 'Emprender',
    icon: 'mdi-rocket-launch-outline',
    intro:
      'Arrancar un negocio o facturar por tu cuenta en Uruguay pasa, tarde o temprano, por formalizarte.\n' +
      'Formalizarte implica:\n' +
      '- Elegir entre el monotributo y la empresa unipersonal.\n' +
      '- Entender la e-factura.\n' +
      '- Saber cómo le cobrás a un cliente del exterior.\n' +
      '- Saber qué impuestos te tocan según cuánto factures.\n' +
      'Este tema reúne las guías que desarman esos primeros pasos, del monotributo para lo chico a la unipersonal cuando crecés.\n' +
      'También reúne las herramientas para elegir la forma jurídica que más te conviene, sin jerga y con las cifras vigentes.',
    guideSlugs: [
      'monotributo-uruguay-que-es-y-cuando-conviene',
      'abrir-empresa-unipersonal-uruguay',
      'facturar-como-freelancer-uruguay',
      'caja-de-profesionales-aportes-2027',
      'tipo-de-cambio-fiscal-dgi-uruguay',
      'vender-por-mercado-libre-uruguay',
    ],
    resources: [
      {
        label: 'Qué empresa abrir',
        description: 'Comparador de formas jurídicas según tu ingreso.',
        to: '/que-empresa-abrir-uruguay',
      },
      {
        label: 'Cuánto cuesta un empleado',
        description: 'Los aportes patronales sobre el nominal, con la norma de cada tasa.',
        to: '/cuanto-cuesta-un-empleado-uruguay',
      },
      {
        label: 'Facturar en monotributo',
        description: 'Talonario o e-factura: cuál te obliga la DGI y cuál te sale menos.',
        to: '/facturar-en-monotributo-uruguay',
      },
      {
        label: 'Registrar una marca',
        description: 'La tasa de la DNPI va por clase de Niza, y con logo sale 40 % más.',
        to: '/registrar-una-marca-uruguay',
      },
      {
        label: 'Apps hechas en Uruguay',
        description:
          'Lo que construyen desarrolladores de acá, revisado en la web de cada proyecto.',
        to: '/apps-hechas-en-uruguay',
      },
      {
        label: 'Juegos hechos en Uruguay',
        description: 'Videojuegos de estudios de acá, con su precio en pesos y dónde se juegan.',
        to: '/juegos-hechos-en-uruguay',
      },
      {
        label: 'Emprendimientos de Instagram',
        description: 'Los que venden por Instagram, por rubro y departamento. Sumá el tuyo.',
        to: '/emprendimientos-de-instagram-uruguay',
      },
      {
        label: 'Ropa por kilo y fardos',
        description: 'Dónde compran los feriantes, cuánto deja un lote y qué dice la aduana.',
        to: '/ropa-por-kilo-uruguay',
      },
      {
        label: 'Trabajar para el exterior',
        description: 'Facturar y cobrar a clientes de afuera.',
        to: '/guias/trabajar-para-el-exterior-desde-uruguay',
      },
      {
        label: 'Mejores bancos de Uruguay',
        description: 'Dónde abrir la cuenta del emprendimiento.',
        to: '/mejores-bancos-uruguay',
      },
      {
        label: 'Calculadora de sueldo líquido',
        description: 'Del nominal al líquido, con aportes.',
        to: '/herramientas/calculadora-sueldo-liquido',
      },
      {
        label: 'Contractor desde Uruguay',
        description: 'Trabajar para afuera como contractor: impuestos y cobro.',
        to: '/contractor-en-uruguay',
      },
      {
        label: 'Cobrar en dólares, gastar en pesos',
        description: 'Cómo conviene mover la plata si cobrás en dólares.',
        to: '/cobrar-en-dolares-gastar-en-pesos',
      },
      {
        label: 'Incubadoras de empresas',
        description: 'Quién recibe proyectos hoy, qué cobra y qué fondos no se devuelven.',
        to: '/incubadoras-de-empresas-uruguay',
      },
      {
        label: 'Ideas de negocio para retomar',
        description: 'Proyectos que se detuvieron, con puntaje y la primera prueba para cada uno.',
        to: '/ideas-de-negocio-para-retomar-uruguay',
      },
      {
        label: 'Dónde abrir un negocio',
        description: 'Qué rubro falta en cada barrio y ciudad, con mapa y locales en alquiler.',
        to: '/donde-abrir-un-negocio-uruguay',
      },
      {
        label: 'Empezar a vender ropa',
        description:
          'Mayoristas que venden pocas prendas, cuánto queda por prenda y qué se puede traer de Argentina.',
        to: '/emprendimiento-de-ropa-uruguay',
      },
      {
        label: 'Dónde abrir un restaurante',
        description:
          'Qué comida cerraría mejor en cada local en alquiler o en venta, con sus cuentas.',
        to: '/donde-abrir-un-restaurante-uruguay',
      },
      {
        label: 'Publicá tu app uruguaya',
        description: 'Mandá la tuya y queda en el directorio, con su ficha y su enlace. Gratis.',
        to: '/publicar-app-uruguaya',
      },
      {
        label: 'Nichos de apps en Uruguay',
        description: 'Qué temas ya están llenos, ocho con lugar y cuánto se busca cada uno.',
        to: '/nichos-de-apps-uruguay',
      },
    ],
    terms: ['irae', 'iva', 'dgi', 'dividendo-ficto', 'ficto-20', 'bpc'],
    relatedHubs: ['sueldo-trabajo-e-impuestos-uruguay', 'ahorrar-e-invertir-uruguay'],
  },
  // Los dos hubs de la tanda del 2026-09-13: no había dónde poner las guías de pagos ni las de
  // trámites sin estirar el tema de otro hub.
  {
    slug: 'bancos-y-pagos-uruguay',
    title: 'Bancos, tarjetas y pagos en Uruguay',
    seoTitle: 'Bancos y pagos en Uruguay: débito y alias',
    description:
      'Débito y recargos, saldo retenido, qué hacer con una transferencia equivocada, el alias, cobrar dinero del exterior y la tarjeta uruguaya en Argentina.',
    tag: 'PAGOS',
    label: 'Bancos y pagos',
    icon: 'mdi-bank-transfer',
    intro:
      'Estas guías explican cómo funciona cada cosa en Uruguay, qué dice la norma y qué podés exigir, con la fuente al lado.\n' +
      'Casi todo lo que hacemos con la plata pasa por un banco o una app: cobrar el sueldo, pagar con débito, transferirle a alguien, recibir un pago de afuera o usar la tarjeta en un viaje.\n' +
      'Y casi todo tiene una letra chica que se descubre tarde:\n' +
      '- El comercio que pide un monto mínimo para cobrar con débito.\n' +
      '- El saldo que aparece retenido sin explicación.\n' +
      '- La transferencia que salió a la cuenta equivocada.\n' +
      '- La comisión que el banco descuenta al recibir un giro del exterior.',
    guideSlugs: [
      'comercio-no-acepta-debito-uruguay',
      'saldo-retenido-tarjeta-debito-uruguay',
      'transferencia-a-cuenta-equivocada-uruguay',
      'recibir-transferencia-del-exterior-uruguay',
      'enviar-recibir-dinero-exterior',
      'alias-para-transferir-uruguay',
      'usar-tarjeta-uruguaya-en-argentina',
      'sucursales-itau-con-caja-uruguay',
    ],
    resources: [
      {
        label: 'Comisiones de transferencia',
        description: 'Qué cobra cada banco por transferir dentro de Uruguay.',
        to: '/comisiones-de-transferencia-uruguay',
      },
      {
        label: 'Cambiar dólares de Itaú en Prex',
        description: 'Cuánto más te dan por tus dólares en Prex, gratis, y los topes de cada paso.',
        to: '/cambiar-dolares-itau-prex-uruguay',
      },
      {
        label: 'Mejores bancos de Uruguay',
        description: 'Comparativa de bancos y fintech.',
        to: '/mejores-bancos-uruguay',
      },
      {
        label: 'Tarjetas de débito',
        description: 'La tier list: de la mejor a la peor, con sus razones.',
        to: '/tarjetas-de-debito-uruguay',
      },
      {
        label: 'Tarjetas de crédito',
        description: 'Ranking y beneficios reales, tarjeta por tarjeta.',
        to: '/tarjetas-de-credito-uruguay',
      },
      {
        label: 'Tarjetas sin recibo de sueldo',
        description:
          'Puntos y descuentos para independientes, estudiantes y quien cobra de afuera.',
        to: '/tarjetas-sin-recibo-de-sueldo-uruguay',
      },
      {
        label: 'Me cobran algo que no autoricé',
        description: 'Cómo frenar un cargo y a quién reclamar.',
        to: '/me-cobran-algo-que-no-autorice',
      },
      {
        label: 'Descuentos con tarjeta',
        description: 'Los descuentos vigentes de cada banco, por rubro y comercio.',
        to: '/descuentos-con-tarjeta-uruguay',
      },
      {
        label: '¿Qué banco tiene más descuentos?',
        description: 'Los descuentos de cada banco comparados.',
        to: '/que-banco-tiene-mas-descuentos-uruguay',
      },
      {
        label: 'Cobrar un giro del exterior',
        description: 'Qué cobra cada vía por recibir plata de afuera.',
        to: '/cobrar-giro-del-exterior-uruguay',
      },
      {
        label: 'Cheques',
        description: 'Cómo funcionan, cuánto tardan y qué pasa si rebotan.',
        to: '/cheques-uruguay',
      },
      {
        label: 'Retirar efectivo',
        description: 'Dónde y cuánto cuesta sacar efectivo.',
        to: '/retirar-efectivo-uruguay',
      },
      {
        label: 'Límite de efectivo',
        description: 'Hasta 200.000 UI, o el 5 % con tope de 450.000 UI (Ley 19.210, art. 35).',
        to: '/limite-de-efectivo-uruguay',
      },
      {
        label: 'Alternativa a Bankos',
        description: 'Los descuentos de tus tarjetas sin instalar la app.',
        to: '/alternativa-a-bankos-uruguay',
      },
      {
        label: '¿Cuánto vale una milla de Itaú?',
        description: 'Lo que rinde en pesos cada milla del programa.',
        to: '/cuanto-vale-una-milla-itau-uruguay',
      },
      {
        label: 'Sala VIP del aeropuerto',
        description:
          'Qué tarjeta entra gratis a Carrasco, los US$ 10 de Itaú y los US$ 90 sueltos.',
        to: '/sala-vip-aeropuerto-uruguay',
      },
      {
        label: 'Descuento de IVA con tarjeta',
        description: 'Cuántos puntos de IVA te saca el débito, con su decreto y hasta cuándo rige.',
        to: '/descuento-de-iva-con-tarjeta-uruguay',
      },
      {
        label: 'Descuentos con tarjeta extranjera',
        description:
          'IVA cero de temporada para no residentes y los descuentos de bancos de afuera.',
        to: '/descuentos-tarjetas-extranjeras-uruguay',
      },
      {
        label: 'Pagar cuentas con tarjeta',
        description: 'UTE, OSE, Antel y la patente por Totalnet, y quién paga la comisión.',
        to: '/pagar-cuentas-con-tarjeta',
      },
      {
        label: 'Comisiones de Mercado Pago',
        description: 'Qué te descuenta por cobrar, según el medio y el plazo.',
        to: '/comisiones-mercado-pago-uruguay',
      },
      {
        label: 'Tarjetas de socio',
        description: 'Las que no son de crédito ni de débito: qué cuestan y qué descuentan.',
        to: '/tarjetas-de-socio-uruguay',
      },
      {
        label: 'Apps y clubes de beneficios',
        description: 'Cuánto devuelve cada club, qué cuesta y cuándo vencen los puntos.',
        to: '/apps-de-beneficios-uruguay',
      },
      {
        label: 'Cómo clonan una tarjeta',
        description: 'Qué se llevan de verdad y qué control te da cada emisor.',
        to: '/clonacion-de-tarjetas-uruguay',
      },
      {
        label: 'Comprar en dólares con tarjeta',
        description: 'Calculadora: cuánto cobra cada tarjeta en una compra afuera.',
        to: '/comprar-en-dolares-con-tarjeta-uruguay',
      },
    ],
    terms: [
      'caja-de-ahorro',
      'transferencia-internacional',
      'remesa',
      'declaracion-jurada-origen-de-fondos',
      'crs',
      'liquidez',
    ],
    relatedHubs: [
      'deudas-y-credito-uruguay',
      'finanzas-personales-y-jubilacion-uruguay',
      'dolar-y-casas-de-cambio-uruguay',
    ],
  },
  {
    slug: 'tramites-y-documentos-uruguay',
    title: 'Trámites y documentos en Uruguay',
    seoTitle: 'Trámites en Uruguay: cédula y ciudadanía',
    description:
      'Requisitos, costo y plazo de los trámites que más se preguntan: ciudadanía legal, cédula para extranjeros, antecedentes judiciales y casarse por civil.',
    tag: 'TRÁMITES',
    label: 'Trámites',
    icon: 'mdi-file-document-outline',
    intro:
      'Acá están los trámites por los que más se pregunta en Uruguay, contados en orden: qué pedir, dónde, cuánto sale según la tarifa publicada y cuánto demora.\n' +
      'Un trámite mal hecho cuesta dos veces: la vuelta perdida y la plata que se va en el camino.\n' +
      'Los temas son estos:\n' +
      '- La ciudadanía legal y en qué se diferencia de la residencia.\n' +
      '- La cédula para quien llega del Mercosur.\n' +
      '- El certificado de antecedentes que piden los organismos.\n' +
      '- Cómo es casarse por civil.\n' +
      '- Cuánto tiempo conviene guardar cada comprobante.\n' +
      'Cada guía lleva la fuente oficial para que confirmes el dato el día que vayas.',
    guideSlugs: [
      'ciudadania-legal-uruguaya',
      'cedula-uruguaya-para-argentinos',
      'casarse-por-civil-uruguay',
      'cuanto-tiempo-guardar-recibos-y-facturas-uruguay',
      'constancia-de-domicilio-uruguay',
      'servicios-en-linea-dgi-uruguay',
      'credencial-civica-uruguay',
    ],
    resources: [
      {
        // Página propia (otra sesión, 4dbf17e3): la guía que había acá competía con ella por la
        // misma consulta y se sacó de la tanda.
        label: 'Certificado de antecedentes judiciales',
        description: 'Cuánto sale hoy en pesos, los dos certificados y cuándo vence.',
        to: '/certificado-de-antecedentes-judiciales-uruguay',
      },
      {
        label: 'Certificados del BPS',
        description: 'El común y el especial, qué actos exige cada uno y cuánto duran.',
        to: '/certificados-bps-uruguay',
      },
      {
        label: 'Certificado Único de DGI',
        description: 'Cuándo hace falta, a quién no se lo emiten y qué sale la solicitud.',
        to: '/certificado-unico-dgi-uruguay',
      },
      {
        label: 'Cuánto sale la cédula',
        description: 'Tarifas vigentes y dónde tramitarla.',
        to: '/cuanto-sale-la-cedula-de-identidad-uruguaya',
      },
      {
        label: 'Renovar la cédula',
        description: 'Cómo se saca la audiencia, qué llevar según el caso y cuántos años dura.',
        to: '/renovar-cedula-de-identidad-uruguay',
      },
      {
        label: 'Cuánto sale el pasaporte',
        description: 'Costo, plazos y requisitos.',
        to: '/cuanto-sale-el-pasaporte-uruguayo',
      },
      {
        label: 'Cuánto sale la partida de nacimiento',
        description: 'Digital y sin costo desde 2022; antes de eso es manuscrita y tiene arancel.',
        to: '/cuanto-sale-la-partida-de-nacimiento-uruguay',
      },
      {
        // El paso que viene DESPUÉS de los documentos de arriba, cuando tienen que valer afuera:
        // la apostilla autentica una firma ya registrada ante Cancillería, así que según quién
        // firmó el papel hay otro organismo antes. La etiqueta no repite «cuánto sale» porque lo
        // que la página agrega al arancel es el ORDEN.
        label: 'Apostillar un documento',
        description: 'Apostilla o legalización, y el organismo que firma antes según quién firmó.',
        to: '/apostillar-un-documento-uruguay',
      },
      {
        // El único trámite del tema que no se arregla el día que te acordás: lo firma el padre que
        // NO viaja. La etiqueta dice «cuándo hace falta» y no «cuánto sale» porque la mitad de las
        // familias que lo buscan no lo necesita, y ése es el dato que la página pone adelante.
        label: 'Permiso de menor para viajar',
        description:
          'Con pasaporte uruguayo no se exige; con cédula sí, y lo firma quien se queda.',
        to: '/permiso-de-menor-para-viajar-uruguay',
      },
      {
        label: 'Mudarse a Uruguay',
        description: 'Residencia legal, paso a paso.',
        to: '/mudarme-a-uruguay-residencia',
      },
      {
        label: 'Libreta de conducir',
        description: 'Costo y trámite por departamento.',
        to: '/libreta-de-conducir-uruguay',
      },
      {
        label: 'Multa por manejar con alcohol',
        description: '15 UR y de 6 a 12 meses sin libreta, según lo que marque la espirometría.',
        to: '/multa-por-alcohol-al-volante-uruguay',
      },
      {
        label: 'Carné de salud',
        description: 'Dónde hacerlo y cuánto sale.',
        to: '/carne-de-salud-uruguay',
      },
      {
        // Va pegado al carné de salud porque son los dos documentos que se confunden entre sí y
        // hacen falta los dos: el de salud lo exige el Reglamento Bromatológico a todo el personal
        // de una empresa alimentaria, el de manipulación lo da cada intendencia. La etiqueta dice
        // el rango y no «cuánto sale» porque lo que la página agrega es justamente que no hay UN
        // precio: el mismo documento no se cobra en Montevideo ni en Rivera y sale $ 962 en Salto.
        label: 'Carné de manipulación de alimentos',
        description: 'Gratis en Montevideo y Rivera, $ 962 en Salto: lo cobra cada intendencia.',
        to: '/carne-de-manipulacion-de-alimentos-uruguay',
      },
      {
        label: 'A quién le reclamo',
        description: 'El organismo que corresponde a cada problema.',
        to: '/a-quien-le-reclamo-uruguay',
      },
      {
        label: 'Apps útiles y del Estado',
        description: 'Las que todos deberían tener y cómo reconocer la oficial en cada tienda.',
        to: '/apps-utiles-uruguay',
      },
      {
        // Va en este tema y no en uno de elecciones porque la consulta llega pegada a un trámite
        // frenado: la credencial sin el sello traba ocho actos de la Ley 16.017, y uno de ellos
        // la propia ley dice que no se arregla pagando.
        label: 'Multa por no votar',
        description: '1 UR la primera vez, 3 UR cada siguiente, y los 8 trámites que traba.',
        to: '/multa-por-no-votar-uruguay',
      },
      {
        label: 'Becas para estudiar',
        description:
          'Fondo de Solidaridad, Bienestar Universitario y Butiá: monto, plazo y cuáles no se juntan.',
        to: '/becas-para-estudiar-uruguay',
      },
      {
        label: 'Timbre profesional: precio',
        description:
          'Los valores de 2027, qué timbre lleva cada papel y los puntos de venta por barrio y localidad.',
        to: '/timbre-profesional-uruguay',
      },
    ],
    terms: ['residencia-fiscal', 'dgi'],
    relatedHubs: ['derechos-y-reclamos-uruguay', 'pareja-familia-y-dinero-uruguay'],
  },
]

/** Guides added to a theme from `contenido/temas.json`: `{ "<hub>": ["<guide>"] }`. A guide written
 *  as JSON gets its theme there, so publishing it touches no code. They go last. */
const added: Readonly<Record<string, readonly string[]>> = addedGuides

export const guideHubs: readonly GuideHub[] = hubs.map(hub =>
  added[hub.slug] ? { ...hub, guideSlugs: [...hub.guideSlugs, ...added[hub.slug]!] } : hub
)

/** The same themes with the guides each one has in a published catalogue (`utils/contentCatalog.ts`). */
export function hubsWithThemes(themes: Readonly<Record<string, string>>): GuideHub[] {
  const slugs = Object.keys(themes)
  return guideHubs.map(hub => ({
    ...hub,
    guideSlugs: slugs.filter(slug => themes[slug] === hub.slug),
  }))
}

/** Look up a hub by its slug. */
export function getHub(slug: string): GuideHub | undefined {
  return guideHubs.find(hub => hub.slug === slug)
}

/** Every hub slug, in catalogue order. Used by the route guard and sitemap. */
export function hubSlugs(): string[] {
  return guideHubs.map(hub => hub.slug)
}

/** Resolve a hub's guides to full {@link Guide} objects, skipping any unknown slug. */
export function hubGuides(hub: GuideHub): Guide[] {
  return hub.guideSlugs.map(getGuide).filter((g): g is Guide => Boolean(g))
}

/** The hub a given guide belongs to, if any (guide → hub, the spoke → hub link). */
export function hubOfGuide(guideSlug: string): GuideHub | undefined {
  return guideHubs.find(hub => hub.guideSlugs.includes(guideSlug))
}
