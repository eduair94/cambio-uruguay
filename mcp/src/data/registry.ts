// The data of the site that has no tool of its own, one entry each. It is DATA: `get_site_data` is the
// only handler (view.ts). A new public route of the site = one entry here, one tool, or one line in
// coverage.ts with the reason it stays out (app/tests/unit/mcpCoverage.test.ts fails otherwise).
//
// PURE module, without imports: the app's tests read it too.

export interface SiteDataset {
  /** What it holds, in one line: how a model picks it. */
  label: string;
  /** Route of the site API. `{name}` is filled with the parameter of that name. */
  api: string;
  /** The page of the site that shows it. `{name}` as in `api`. */
  page: string;
  /** Another page for some value of a parameter. */
  pageOf?: Readonly<Record<string, string>>;
  /** Parameters that always go. */
  fixed?: Readonly<Record<string, string>>;
  /**
   * What it accepts: name → what goes there. The start of the text is its kind, which the tool checks
   * (params.ts): "a | b", "número: …", "número 1 a 9: …", "año", "con guiones: …", "varios de: a, b", "texto: …".
   */
  params?: Readonly<Record<string, string>>;
  /** Section that comes empty when the site did not know the values, for a route that says nothing else. */
  proof?: string;
  /** Parameters it cannot answer without. */
  needs?: readonly string[];
}

const DEPARTMENT = "nombre del departamento";
const PAGE = "número: página";
const CAR = { modelo: 'con guiones y con la marca, como lo da "autos-modelos": toyota-corolla' } as const;
const HOME = {
  departamento: DEPARTMENT,
  tipo: "apartamento | casa",
  dormitorios: "número 0 a 4: dormitorios",
} as const;

const DATA = {
  // Economy and rates
  combustibles: { label: "Precio de nafta, gasoil y supergás, con la historia", api: "/api/combustibles", page: "/precio-de-la-nafta-uruguay" },
  "bps-locales": {
    label: "Locales donde se cobran en persona las prestaciones del BPS (Abitab, Redpagos, Anda, El Dorado)",
    api: "/api/bps/locales",
    page: "/fecha-de-cobro-bps-uruguay",
    params: { lugar: "texto: barrio, localidad o departamento" },
    needs: ["lugar"],
  },
  "salario-real": { label: "Sueldos contra inflación, mes a mes (INE)", api: "/api/salario-real", page: "/salario-real-uruguay" },
  "cifras-uy": { label: "Salario mínimo, BPC, boleto e inflación", api: "/api/uy-figures", page: "/indicadores" },
  "costo-de-vida": { label: "Costo de vida: comida, servicios, transporte y salud", api: "/api/cost-of-living", page: "/herramientas/costo-de-vida" },
  "reajuste-alquileres": { label: "Coeficiente de reajuste de alquileres por mes", api: "/api/rent-adjustment", page: "/coeficiente-de-reajuste-de-alquileres-uruguay" },
  "letras-bcu": { label: "Letras de Regulación Monetaria y Notas del Tesoro: tasas y calendario", api: "/api/letras-regulacion-monetaria", page: "/letras-de-regulacion-monetaria-uruguay" },
  "topes-usura": { label: "Tasas medias y topes de usura del BCU", api: "/api/bcu-rates", page: "/ley-de-usura-uruguay" },
  "saldar-deudas": { label: "Topes y tasas para refinanciar deudas", api: "/api/debt-relief", page: "/saldar-deudas-uruguay" },
  "tasas-refinanciacion": { label: "Tasa publicada por cada prestamista", api: "/api/refinancing-rates", page: "/saldar-deudas-uruguay" },
  "historial-prestamos": { label: "Historia de las tasas de préstamos y de los topes", api: "/api/loan-history", page: "/historial-tasas-prestamos-uruguay" },
  "ranking-prestamos": { label: "Condiciones leídas de cada préstamo personal", api: "/api/loan-tiers", page: "/mejores-prestamos-uruguay" },
  "cuotas-o-contado": { label: "Tasas para decidir entre cuotas y contado: plazo fijo, fondos, inflación, tope", api: "/api/financing-rates", page: "/conviene-comprar-en-cuotas" },
  "aportes-empresas": { label: "Aportes de BPS, IVA mínimo e ICOSA de unipersonales, SRL y SAS", api: "/api/company-figures", page: "/herramientas" },
  "proyeccion-dolar": { label: "Proyección del dólar a tres meses: rango con probabilidades, eventos y aciertos anteriores", api: "/api/scenarios/usd", page: "/historico/bcu/usd" },
  "expectativas-moneda": { label: "Qué esperan para una moneda, con las proyecciones de terceros", api: "/api/predictions/{moneda}", page: "/historico/bcu/{moneda}", params: { moneda: "usd | eur | brl | ars" }, needs: ["moneda"] },
  region: { label: "Dólar, real, peso argentino y guaraní en la región, mercado por mercado", api: "/api/regional", page: "/cotizaciones-de-la-region" },
  "region-historia": {
    label: "Historia de un mercado de la región",
    api: "/api/regional-history",
    page: "/cotizaciones-de-la-region",
    params: { country: "AR | BR | PY | CL | BO | UY", market: 'mercado, como lo da "region": blue, ptax', base: "moneda: USD", quote: "moneda: ARS", from: "AAAA-MM-DD", to: "AAAA-MM-DD", limit: "número 1 a 5000: filas" },
    needs: ["country"],
  },
  "dolar-blue": { label: "Dólar blue y oficial en Argentina, y peso argentino en Uruguay", api: "/api/dolar-blue", page: "/dolar-blue-hoy" },
  "cotizaciones-quietas": { label: "Casas de cambio con la pizarra sin cambios hace días", api: "/api/frozen-quotes", page: "/estado" },
  "casas-habilitadas": { label: "Casas de cambio habilitadas por el BCU y sus sucursales", api: "/api/bcu-registry", page: "/casas-de-cambio-habilitadas-bcu" },
  "opiniones-casas": { label: "Puntaje en Google de cada casa de cambio", api: "/api/casas-reviews", page: "/mejor-casa-de-cambio" },
  "red-brou": { label: "Sucursales y cajeros del BROU por departamento", api: "/api/brou-network", page: "/sucursales", params: { dept: DEPARTMENT } },
  "advertencias-bcu": { label: "Advertencias del BCU sobre empresas sin autorización", api: "/api/advertencias-bcu", page: "/advertencias-bcu" },
  estafas: { label: "Estafas que se cuentan en Uruguay ahora", api: "/api/estafas-radar", page: "/estafas-uruguay" },
  "opiniones-bancos": { label: "Qué se dice de bancos y tarjetas en Reddit", api: "/api/reddit-sentiment", page: "/mejores-bancos-uruguay" },
  "noticias-bancos": { label: "Noticias de bancos y tarjetas", api: "/api/banks-news", page: "/mejores-bancos-uruguay" },
  "economia-hoy": { label: "Resumen de la economía del día", api: "/api/economy-ai", page: "/economia-uruguay" },
  actualidad: { label: "Notas del sitio", api: "/api/actualidad", page: "/actualidad", params: { tema: "tarifas | trabajo | bancos | seguridad | impuestos | consumo | vivienda | transporte | jubilaciones | economia", limit: "número 1 a 100: cuántas" } },
  newsletters: { label: "Números publicados del newsletter", api: "/api/newsletter/issues", page: "/newsletter", params: { limit: "número 1 a 200: cuántas", offset: "número: desde cuál" } },
  blog: { label: "Notas diarias del blog: dólar, economía y mercados", api: "/api/blog", page: "/blog", params: { limit: "número 1 a 200: cuántas" } },
  "nota-blog": { label: "Una nota del blog entera", api: "/api/blog/{slug}", page: "/blog/{slug}", params: { slug: 'como lo da "blog"' }, needs: ["slug"] },
  "preguntas-frecuentes": { label: "Preguntas frecuentes sobre el dólar y cambiar plata, con la cotización de hoy", api: "/api/faq", page: "/preguntas-frecuentes", params: { lang: "es | en | pt" } },
  "analisis-trimestral": { label: "Análisis de la economía uruguaya por tema, con fuentes", api: "/api/temas-analysis", page: "/mapa-de-temas" },
  "videos-economia": { label: "Videos recientes sobre economía uruguaya", api: "/api/videos", page: "/videos-de-economia-uruguay" },
  "videos-tiktok": {
    label: "TikTok que explican algo de Uruguay, por tema y cuenta",
    api: "/api/videos/tiktok",
    page: "/videos-de-tiktok-uruguay",
    params: {
      q: "texto: palabra del título o la cuenta",
      seccion: "varios de: bolsillo, trabajo, tramites, vivienda, vivir, lugares, historia, comida, transporte, actualidad",
      orden: "nuevos | vistos",
      pagina: PAGE,
    },
  },
  video: { label: "Un video: qué dice, en qué minuto y qué cifras da", api: "/api/videos/pagina/{slug}", page: "/videos/{slug}", params: { slug: 'como lo da "videos-economia" o "videos-tiktok" en page.slug' }, needs: ["slug"] },
  "videos-semanas": { label: "Las semanas con resumen de videos", api: "/api/videos/semanas", page: "/videos/semana" },
  "videos-semana": { label: "Qué dijeron los videos uruguayos de una semana, por tema", api: "/api/videos/semana/{slug}", page: "/videos/semana/{slug}", params: { slug: 'como lo da "videos-semanas"' }, needs: ["slug"] },
  nota: { label: "Una nota de actualidad entera", api: "/api/actualidad/{slug}", page: "/actualidad/{slug}", params: { slug: 'como lo da "actualidad"' }, needs: ["slug"] },
  newsletter: { label: "Un número del newsletter: cotizaciones y noticias de ese día", api: "/api/newsletter/issues/{fecha}", page: "/newsletter/{fecha}", params: { fecha: "AAAA-MM-DD" }, needs: ["fecha"] },
  "temas-reddit": { label: "De qué habla la gente en Reddit sobre plata en Uruguay", api: "/api/reddit-topics", page: "/temas" },
  "casa-de-cambio": { label: "Perfil de una casa de cambio: historia, puntos fuertes y quejas", api: "/api/casa-profile/{origin}", page: "/casa/{origin}", params: { origin: 'como lo da "opiniones-casas": gales' }, needs: ["origin"] },
  billetera: { label: "Una billetera o app de dinero: costos, topes y opiniones", api: "/api/money-apps/{slug}", page: "/apps-economia-uruguay/{slug}", params: { slug: "con guiones: prex" }, needs: ["slug"] },
  aduana: { label: "Reglas de compras en el exterior: franquicia, courier e impuestos, con su fuente", api: "/api/aduana", page: "/franquicia-aduana-uruguay" },

  // Homes
  "donde-vivir": {
    label: "En qué barrio conviene alquilar o comprar según ingreso y prioridades",
    api: "/api/housing/advisor",
    page: "/donde-vivir-uruguay",
    params: {
      operacion: "alquilar | comprar | comparar",
      ...HOME,
      ingreso: "número: ingreso líquido del hogar por mes, en pesos",
      alquilerMax: "número: pesos por mes",
      ahorro: "número: ahorro en dólares",
      plazo: "número 5 a 30: años de crédito",
      prioridad: "hasta tres de: precio, metros, seguridad, servicios, luz, reclamos, inversion",
    },
  },
  "valor-propiedad": {
    label: "Cuánto pedir por una vivienda, en alquiler, venta o temporada",
    api: "/api/property-estimate",
    page: "/cuanto-vale-mi-propiedad-uruguay",
    params: { operation: "rent | sale | season", department: DEPARTMENT, zone: 'zona, como la da "zonas-valor"', type: "apartamento | casa", bedrooms: "número 0 a 5: dormitorios", bathrooms: "número 1 a 5: baños", area: "número 15 a 2000: metros cuadrados", garage: "1", furnished: "1", new: "1 si es a estrenar", asking: "número 1 a 100000000: lo que se pide hoy", currency: "UYU | USD" },
    needs: ["department", "zone"],
  },
  "zonas-valor": { label: 'Zonas que acepta "valor-propiedad"', api: "/api/property-estimate/zonas", page: "/cuanto-vale-mi-propiedad-uruguay" },
  "rentabilidad-vivienda": { label: "Cuánto rinde comprar para alquilar, por zona", api: "/api/property-sales/rentabilidad", page: "/oportunidades-compra-para-alquilar-uruguay" },
  "alquileres-baratos": { label: "Alquileres por tramo de precio bajo", api: "/api/rentals/budget", page: "/alquileres-uruguay", params: { band: "under10000 | 10000_13000 | 13000_16000 | 16000_20000 | 20000_25000", department: DEPARTMENT, neighborhood: "texto: barrio", type: "apartamento | casa", bedrooms: "número: dormitorios", page: PAGE } },
  "vivir-con-minimo": { label: "Dónde y cómo vivir con un salario mínimo", api: "/api/rentals/salario-minimo", page: "/vivir-con-el-salario-minimo-uruguay", params: { forma: 'forma, como la da "formas": pieza', departamento: DEPARTMENT, page: PAGE } },
  "portales-alquiler": { label: "Cuántos avisos aporta cada portal de alquileres", api: "/api/rentals/portales", page: "/alquileres-uruguay" },
  "servicios-y-alquiler": { label: "Cuánto pesan luz, agua y reclamos del barrio en el alquiler", api: "/api/rentals/zone-impact", page: "/alquileres-uruguay" },
  "precio-terrenos": { label: "Precio del metro de terreno por zona", api: "/api/land/zonas", page: "/terrenos-en-venta-uruguay" },
  "venta-aviso": { label: "Ficha de una vivienda en venta", api: "/api/property-sales/ficha/{key}", page: "/venta-viviendas-uruguay/{key}", params: { key: "del enlace del aviso: infocasas-123" }, needs: ["key"] },
  "terreno-aviso": { label: "Ficha de un terreno, con suelo y riesgo de inundación", api: "/api/land/ficha/{key}", page: "/terrenos-en-venta-uruguay/{key}", params: { key: "del enlace del aviso" }, needs: ["key"] },
  "servicios-cerca": { label: "Escuelas, salud, transporte y comercios cerca de un aviso", api: "/api/property-nearby/{operation}/{key}", page: "/alquileres-uruguay", params: { operation: "rent | sale", key: "del enlace del aviso" }, needs: ["operation", "key"] },
  "barrio-alquiler": { label: "Alquiler en un barrio: precios y avisos", api: "/api/rentals/barrio", page: "/alquiler/{department}/{barrio}", params: { department: "departamento con guiones: montevideo", barrio: "con guiones: pocitos" }, needs: ["department", "barrio"] },
  inmobiliaria: { label: "Una inmobiliaria: sus avisos y contactos comerciales", api: "/api/agencies/{key}", page: "/inmobiliarias-uruguay/{key}", params: { key: "del enlace de la inmobiliaria: infocasas:175318672" }, needs: ["key"] },
  "viviendas-alquiladas": {
    label: "Viviendas que se alquilaron o dejaron de ofrecerse, y a cuánto se pedían",
    api: "/api/rentals/alquilados",
    page: "/alquileres-uruguay/alquilados",
    params: { department: DEPARTMENT, neighborhood: "texto: barrio", type: "apartamento | casa", bedrooms: "número 0 a 10: dormitorios, mínimo", currency: "UYU | USD", priceMin: "número: precio", priceMax: "número: precio", page: PAGE },
  },
  "viviendas-vendidas": {
    label: "Viviendas que salieron de la venta, y a cuánto se pedían",
    api: "/api/property-sales/vendidas",
    page: "/venta-viviendas-uruguay/vendidas",
    params: { department: DEPARTMENT, neighborhood: "texto: barrio", type: "apartamento | casa", bedrooms: "número: dormitorios", minPrice: "número: dólares", maxPrice: "número: dólares", page: PAGE },
  },
  termometro: { label: "¿Suben o bajan alquileres, viviendas, autos y monedas?", api: "/api/market-trends", page: "/termometro-del-mercado-uruguay" },
  "termometro-mes": { label: "Informe cerrado de un mes del termómetro", api: "/api/market-trends/report/{mes}", page: "/termometro-del-mercado-uruguay/{mes}", params: { mes: "AAAA-MM, desde 2026-11" }, needs: ["mes"] },
  "precios-de-mercado": {
    label: "Mediana y rango que se pide por barrio o por modelo de auto",
    api: "/api/datos/mercado/actual",
    page: "/datos-abiertos-uruguay",
    params: { mercado: "alquiler | venta | autos", departamento: "departamento con guiones: montevideo", tipo: "apartamento | casa | todas", dormitorios: "0 | 1 | 2 | 3 | 4plus | todos", moneda: "UYU | USD" },
    needs: ["mercado"],
  },

  "serie-de-mercado": {
    label: "Serie diaria de lo que se pide en un barrio o por un modelo de auto",
    api: "/api/datos/mercado/serie",
    page: "/datos-abiertos-uruguay",
    params: { mercado: "alquiler | venta | autos", departamento: "departamento con guiones: montevideo", barrio: "con guiones: pocitos", tipo: "apartamento | casa | todas", dormitorios: "0 | 1 | 2 | 3 | 4plus | todos", moneda: "UYU | USD", modelo: "con guiones y con la marca: toyota-corolla", anio: "año del auto" },
    needs: ["mercado"],
  },

  // Business and work
  "donde-abrir-negocio": { label: "En qué zona falta cada rubro y cuánto dejaría", api: "/api/negocio-nichos", page: "/donde-abrir-un-negocio-uruguay", params: { rubro: 'como lo da "rubros"', zona: 'como la da "zones"' } },
  "locales-para-negocio": { label: "Locales en alquiler o venta, con la cuenta de cada rubro", api: "/api/negocio-locales", page: "/donde-abrir-un-negocio-uruguay", params: { q: "texto", tipo: "con guiones: dentistas", para: "alquiler | venta", departamento: "departamento con guiones: montevideo", zona: "con guiones: pocitos", pagina: PAGE } },
  negocio: { label: "Un negocio: servicios, precios y horario", api: "/api/negocios/{rubro}/ficha/{slug}", page: "/negocios-uruguay/{rubro}/local/{slug}", params: { rubro: "con guiones: dentistas, ferreterias, farmacias…", slug: "del enlace del negocio" }, needs: ["rubro", "slug"] },
  residencial: { label: "Un residencial de adultos mayores: habilitación, servicios y contacto", api: "/api/residenciales/ficha/{slug}", page: "/residenciales-para-adultos-mayores-uruguay/residencial/{slug}", params: { slug: "del enlace del residencial" }, needs: ["slug"] },
  llamado: { label: "Un llamado público entero: qué pide y qué paga", api: "/api/llamados/{id}", page: "/llamados-publicos-uruguay", params: { id: "número: del llamado" }, needs: ["id"] },
  "idea-de-negocio": { label: "Un proyecto uruguayo para retomar: qué era y qué se sabe", api: "/api/incubadoras/ideas/{slug}", page: "/ideas-de-negocio-para-retomar-uruguay/{slug}", params: { slug: "del enlace de la idea" }, needs: ["slug"] },
  "app-uruguaya": { label: "Una app o un juego hecho en Uruguay", api: "/api/apps-hechas/{slug}", page: "/apps-hechas-en-uruguay/{slug}", params: { slug: "del enlace de la app" }, needs: ["slug"] },
  "precios-dentista": { label: "Precio de cada tratamiento dental, por clínica", api: "/api/dentista/precios/clinicas", page: "/precios-dentista-uruguay" },
  "mercado-it": { label: "Ánimo del mercado de software en r/CharruaDevs", api: "/api/charruadevs/summary", page: "/mercado-it-uruguay" },

  // Cars, motorbikes and getting around
  "que-auto-comprar": {
    label: "Qué modelos convienen según presupuesto y uso",
    api: "/api/cars/advisor",
    page: "/que-auto-comprar-uruguay",
    params: { presupuesto: "número: dólares", uso: "ciudad | mixto | ruta | carga | campo", km: "número: por año", personas: "número 1 a 9: personas", caja: "manual | automatica", gastoMes: "número: tope por mes en pesos" },
    needs: ["presupuesto"],
  },
  "tasar-auto": {
    label: "Cuánto vale un auto usado",
    api: "/api/cars/tasar",
    page: "/cuanto-vale-mi-auto-uruguay",
    params: { ...CAR, anio: "año", km: "número 0 a 1500000: kilómetros", combustible: "nafta | diesel | hibrido | electrico", precio: "número 300 a 500000: lo que se pide, en dólares" },
    needs: ["modelo", "anio"],
  },
  "autos-modelos": { label: "Modelos de autos usados y cuántos avisos tienen", api: "/api/cars/modelos", page: "/autos-usados-uruguay" },
  "autos-0km": { label: "Modelos 0 km y su precio desde", api: "/api/cars/nuevos", page: "/autos-0km-uruguay" },
  "autos-reventa": { label: "Qué autos conservan más el valor y se van antes", api: "/api/cars/resale", page: "/mejores-autos-para-revender-uruguay" },
  "autos-electricos": { label: "Ventas y precio de los eléctricos 0 km comparados", api: "/api/cars/electricos-0km", page: "/comparar-autos-electricos-uruguay" },
  "autos-por-presupuesto": { label: "Qué se consigue hasta un monto", api: "/api/cars/budget/{monto}", page: "/autos-usados-uruguay/hasta-{monto}-dolares", params: { monto: "6000 | 10000 | 15000 | 20000 | 30000" }, needs: ["monto"] },
  "auto-opiniones": { label: "Puntaje de dueños de un modelo", api: "/api/cars/opiniones/{modelo}", page: "/autos-usados-uruguay/precios/{modelo}", params: CAR, needs: ["modelo"] },
  "auto-repuestos": { label: "Precio de los repuestos de un modelo y si se consiguen", api: "/api/cars/repuestos/{modelo}", page: "/autos-usados-uruguay/precios/{modelo}", params: { ...CAR, year: "año del auto" }, needs: ["modelo", "year"] },
  "auto-costo": { label: "Cuánto sale por mes tener un auto del directorio", api: "/api/cars/costos/{key}", page: "/autos-usados-uruguay/{key}", params: { key: "del aviso, como la da search_used_cars" }, needs: ["key"] },
  "comparar-autos": { label: "Modelos de autos lado a lado", api: "/api/cars/compare", page: "/autos-usados-uruguay/comparar", params: { modelos: "varios con guiones y con la marca: toyota-corolla,volkswagen-gol" }, needs: ["modelos"] },
  "autos-de-marca": { label: "Modelos usados de una marca, con precio", api: "/api/cars/marcas/{marca}", page: "/autos-usados-uruguay/marcas/{marca}", params: { marca: "con guiones: toyota" }, needs: ["marca"] },
  "autos-vendidos": {
    label: "Autos que se vendieron o salieron hace poco, y a cuánto se pedían",
    api: "/api/cars/vendidos",
    page: "/autos-usados-uruguay/vendidos",
    params: { brand: "con guiones: toyota", model: CAR.modelo, yearMin: "año", yearMax: "año", kmMax: "número 1 a 1000000: kilómetros", priceMin: "número 1 a 1000000: dólares", priceMax: "número 1 a 1000000: dólares", department: DEPARTMENT, page: PAGE },
  },
  "auto-seguro": { label: "Lo que pagan de seguro los lectores por un modelo", api: "/api/cars/seguro", page: "/autos-usados-uruguay", params: CAR, needs: ["modelo"] },
  "preguntas-autos": { label: "Preguntas de compra frecuentes contestadas con avisos", api: "/api/cars/questions", page: "/autos-usados-uruguay/preguntas" },
  "pregunta-autos": { label: "La respuesta a una de esas preguntas, con avisos", api: "/api/cars/questions/{slug}", page: "/autos-usados-uruguay/preguntas/{slug}", params: { slug: 'como lo da "preguntas-autos"' }, needs: ["slug"] },
  "motos-mercado": { label: "Mercado de motos usadas: marcas, cilindradas y presupuestos", api: "/api/motos/mercado", page: "/motos-usadas-uruguay" },
  "tasar-moto": {
    label: "Cuánto vale una moto usada",
    api: "/api/motos/tasar",
    page: "/cuanto-vale-mi-moto-uruguay",
    params: { marca: "con guiones: honda", modelo: "con guiones y sin la marca: wave", anio: "año", km: "número 0 a 300000: kilómetros", cc: "número 40 a 2500: cilindrada", electrica: "1", precio: "número 100 a 150000: lo que se pide, en dólares" },
    needs: ["marca", "anio"],
  },
  "moto-aviso": { label: "Ficha de una moto usada", api: "/api/motos/aviso/{key}", page: "/motos-usadas-uruguay/aviso/{key}", params: { key: "del enlace del aviso" }, needs: ["key"] },
  "texto-del-aviso": {
    label: "Lo que escribió quien publica un aviso, sin sus contactos",
    api: "/api/avisos/descripcion",
    page: "/mapa-del-sitio",
    params: { rubro: "con guiones: autos, motos, equipar, cortadoras, ventas, terrenos, alquileres", id: "texto: el id o la key del aviso", aviso: "texto: sólo en alquileres, cuál de los avisos de la vivienda" },
    needs: ["rubro", "id"],
  },
  "motos-vendidas": {
    label: "Motos que se vendieron o salieron hace poco, y a cuánto se pedían",
    api: "/api/motos/vendidos",
    page: "/motos-usadas-uruguay/vendidas",
    params: { q: "texto: honda wave", marca: "con guiones: honda", anioDesde: "año", anioHasta: "año", precioMinUsd: "número 1 a 1000000: dólares", precioMaxUsd: "número 1 a 1000000: dólares", departamento: DEPARTMENT, page: PAGE },
  },
  "modelo-movilidad": { label: "Un modelo de monopatín o bicicleta eléctrica", api: "/api/movilidad/modelos/{slug}", page: "/monopatines-electricos-uruguay/{slug}", params: { slug: 'como lo da "modelos-movilidad"', categoria: "monopatin-electrico | bicicleta-electrica" }, needs: ["slug"], pageOf: { "bicicleta-electrica": "/bicicletas-electricas-uruguay/{slug}" } },
  "modelos-movilidad": { label: "Modelos de monopatines o bicicletas eléctricas, con ficha y precio", api: "/api/movilidad/modelos", page: "/monopatines-electricos-uruguay", params: { categoria: "monopatin-electrico | bicicleta-electrica" }, pageOf: { "bicicleta-electrica": "/bicicletas-electricas-uruguay" } },
  "auto-moto-u-omnibus": { label: "Tiempo y costo de un trayecto por medio de transporte", api: "/api/transporte/comparador", page: "/conviene-auto-moto-o-omnibus-uruguay", params: { desde: 'con guiones, como la da "zones": pocitos', hasta: "con guiones: aguada" }, proof: "pair" },

  // Things to buy
  "armar-pc": { label: "PC por piezas según uso y presupuesto", api: "/api/computadoras/armar", page: "/armar-pc-uruguay", params: { uso: "juegos | trabajo | diseno | oficina", presupuesto: "número: dólares", modo: "mixto | nuevo" } },
  "mejorar-pc": { label: "Una pieza de PC que rinde más por la misma plata", api: "/api/computadoras/mejor", page: "/armar-pc-uruguay", params: { modelo: "texto: la pieza, cpu:ryzen-7-5700", precio: "número: dólares", estado: "nuevo | usado" }, needs: ["modelo"] },
  "computadoras-vendidas": {
    label: "Computadoras que se vendieron o salieron hace poco, y a cuánto se pedían",
    api: "/api/computadoras/vendidos",
    page: "/computadoras-usadas-uruguay/vendidas",
    params: { q: "texto: ryzen 5", tipo: "desktop | notebook | gpu | ram", marcaEquipo: "con guiones: lenovo", precioMinUsd: "número 1 a 100000: dólares", precioMaxUsd: "número 1 a 100000: dólares", departamento: DEPARTMENT, pagina: PAGE },
  },
  "precios-notebooks": { label: "Precio de notebooks usadas por marca, línea y generación", api: "/api/computadoras/notebooks", page: "/precios-notebooks-usadas-uruguay" },
  "analisis-pc": { label: "Rendimiento por dólar de procesadores y placas, y precio en EE.UU.", api: "/api/computadoras/analisis", page: "/analisis-computadoras-uruguay" },
  celular: { label: "Un modelo de celular: precio por condición y dónde", api: "/api/phones/{modelo}", page: "/celulares-uruguay/{modelo}", params: { modelo: "del enlace del modelo" }, needs: ["modelo"] },
  silla: { label: "Una silla: precio, tiendas y opiniones", api: "/api/chairs/{slug}", page: "/sillas-escritorio-uruguay/{slug}", params: { slug: "del enlace de la silla" }, needs: ["slug"] },
  "categoria-hogar": { label: "Un producto para la casa: precio típico nuevo y usado, y modelos", api: "/api/equipar/{categoria}", page: "/equipar-casa-uruguay/{categoria}", params: { categoria: "con guiones: heladera, lavarropas, colchon…" }, needs: ["categoria"] },
  "marcas-hogar": { label: "Marcas de un producto para la casa, con precio desde y avisos", api: "/api/data-pages/list", page: "/equipar-casa-uruguay/productos", fixed: { family: "hogar-marca", key: "categoria" }, params: { value: "con guiones: heladera, lavarropas, colchon…" }, needs: ["value"] },
  "marca-hogar": { label: "Un producto para la casa de una marca: precios, tamaños, modelos y avisos", api: "/api/data-pages", page: "/equipar-casa-uruguay/productos", params: { path: 'como lo da "marcas-hogar" en key: /equipar-casa-uruguay/productos/lavarropas/james' }, needs: ["path"] },
  "articulo-super": { label: "Precio de un artículo del súper en cada local", api: "/api/precios/article", page: "/precios-de-supermercado-uruguay", params: { id: "número: como lo da supermarket_prices" }, needs: ["id"] },
  "local-super": { label: "Precios de un supermercado", api: "/api/precios/store", page: "/precios-de-supermercado-uruguay", params: { id: "número: del local" }, needs: ["id"] },
  "productos-vida": { label: "Productos que recomiendan los uruguayos, con precio", api: "/api/productos-vida", page: "/productos-que-te-cambian-la-vida-uruguay" },
  sommier: { label: "Cuánto gastar en un sommier, por medida", api: "/api/sommier", page: "/cuanto-gastar-en-un-sommier-uruguay" },
  "sillas-recomendadas": { label: "Sillas de escritorio según r/CharruaDevs", api: "/api/chair-tiers", page: "/sillas-escritorio-uruguay" },
  "ofertas-reales": { label: "Descuentos de hoy contra el historial de cada precio", api: "/api/price-events", page: "/ciberlunes-y-black-friday-uruguay" },
  "precios-viandas": { label: "Precio de ingredientes para cocinar en la semana", api: "/api/mealprep-prices", page: "/meal-prep-uruguay" },
  "descuentos-tarjeta-extranjera": { label: "Descuentos e IVA para tarjetas del exterior", api: "/api/bankos/foreign-cards", page: "/descuentos-tarjetas-extranjeras-uruguay" },
  "descuentos-de-comercio": { label: "Descuentos de un comercio con cada tarjeta, tope y vigencia", api: "/api/bankos/marca/{slug}", page: "/descuentos-con-tarjeta-uruguay/marca/{slug}", params: { slug: "con guiones: tienda-inglesa" }, needs: ["slug"] },
  "descuentos-cerca": {
    label: "Descuentos cerca de un punto con las tarjetas de la persona",
    api: "/api/bankos/cerca",
    page: "/descuentos-con-tarjeta-uruguay/cerca-de-mi",
    params: {
      lat: "coordenada: latitud",
      lng: "coordenada: longitud",
      cards:
        "varios de: itau_debit, itau_credit, bbva_debit, bbva_credit, santander_debit, santander_credit, scotiabank_debit, scotiabank_credit, brou_debit, brou_credit, " +
        "oca_debit, oca_credit, clubelpais_debit, mercadopago_debit, prex_debit, anda_credit",
      r: "número 1 a 1000: metros. Sin él, 40",
    },
    needs: ["lat", "lng", "cards"],
  },
  "descuentos-por-banco": { label: "Cuántos descuentos tiene cada banco y rubro", api: "/api/bankos/analysis", page: "/descuentos-con-tarjeta-uruguay" },
  "sacar-tarjetas": { label: "Cómo se saca cada tarjeta y qué pide", api: "/api/card-guides", page: "/como-sacar-tarjeta" },
  "sacar-tarjeta": { label: "Pasos y requisitos para sacar una tarjeta", api: "/api/card-guides/{slug}", page: "/como-sacar-tarjeta/{slug}", params: { slug: 'como lo da "sacar-tarjetas"' }, needs: ["slug"] },
  "avisos-vendidos": { label: "Cuántos avisos cerraron en cada directorio", api: "/api/avisos-cerrados", page: "/avisos-vendidos-uruguay" },
  "mas-vistos": { label: "Lo más visto de cada directorio", api: "/api/directorios/mas-vistos", page: "/lo-mas-visto-uruguay" },
  "mas-vistos-de": { label: "Lo más visto de un directorio y qué se busca", api: "/api/directorios/mas-vistos/{directorio}", page: "/lo-mas-visto-uruguay", params: { directorio: 'como lo da "mas-vistos": alquileres' }, needs: ["directorio"] },
  "estadisticas-del-sitio": { label: "Cuánta gente usa el sitio, de dónde llega y qué hace", api: "/api/site-analytics", page: "/estadisticas-del-sitio" },
  "paginas-mas-visitadas": { label: "Las páginas más visitadas del sitio", api: "/api/site-top-pages", page: "/paginas-mas-visitadas" },
  "datos-abiertos": { label: "Rutas de la API abierta del sitio y su licencia", api: "/api/datos", page: "/datos-abiertos-uruguay" },
} as const satisfies Record<string, SiteDataset>;

export type SiteDataKey = keyof typeof DATA;
export const SITE_DATA: Readonly<Record<SiteDataKey, SiteDataset>> = DATA;
export const SITE_DATA_KEYS = Object.keys(DATA) as [SiteDataKey, ...SiteDataKey[]];
