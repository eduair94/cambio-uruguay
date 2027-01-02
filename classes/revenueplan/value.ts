// Cuánto vale un clic, por familia de página. Funciones puras, sin I/O.
//
// LA IDEA, EN UNA LÍNEA: el RPM de este sitio varía por un factor de trescientos entre familias, así
// que "clics" no es una unidad con la que se pueda priorizar trabajo.
//
// Medido el 2026-09-16 sobre GA4 3–15/9 (ventana chica, patrón consistente): las guías de plata,
// vivienda, deudas e importación rinden un orden de magnitud más por vista que la portada o los
// históricos, y dos órdenes más que los directorios de producto. Mil visitas a una guía de
// préstamos pagan lo que pagarían cientos de miles a la portada de alquileres.
//
// LAS CIFRAS NO VAN ACÁ. Convención del repo (ver `docs/seo/adsense-growth-loop.md`): este
// repositorio es PÚBLICO, así que los montos medidos viven sólo en `docs/seo/data/` (gitignored) y
// en el snapshot privado. Acá quedan las RAZONES y los multiplicadores relativos, que es lo que
// hace falta para leer el código.
//
// DE DÓNDE SALE EL PRECIO DE CADA FAMILIA, EN ORDEN:
//   1. Si la familia tiene muestra propia suficiente en la ventana de ingreso, su RPM MEDIDO manda.
//      Es el caso bueno y con el tiempo debería ser el único.
//   2. Si no, hereda el multiplicador de su TRAMO sobre el RPM del sitio. Un multiplicador, no un
//      RPM absoluto: la cifra absoluta envejece en cuanto el sitio factura otra cosa, la forma no.
//      Ver [[cifra-vieja-pasa-la-banda-de-plausibilidad]] — un número correcto en su momento
//      publicado como vigente es el error recurrente de este repo.
//   3. Si una familia no está en ninguna lista, vale 1× (el promedio del sitio) y aparece en una
//      alerta para que alguien la clasifique. NUNCA se le inventa un multiplicador alto: una página
//      nueva que todavía no se midió no puede encabezar la cola por una suposición.
//
// Y el tramo se AUDITA solo: cuando una familia sí tiene medición, el snapshot publica su
// multiplicador medido al lado del que el tramo asume, y si se separan por más de `TIER_DRIFT` sale
// una alerta. La tabla de abajo es una hipótesis con fecha, no una constante.
import { bucketOf } from "../gsc/opportunities";
import type { RevenueSnapshot } from "../site-analytics/revenue";
import type { FamilyValue, ValueBasis } from "./types";

// ---------------------------------------------------------------------------------------------
// Pisos de muestra
// ---------------------------------------------------------------------------------------------

/**
 * Vistas que necesita una familia en la ventana de 28 días para que su RPM se use como medición.
 *
 * El sitio hace del orden de 450 vistas por día, o sea ~12.600 en la ventana. 500 vistas es ~4 % de
 * eso: por debajo, el RPM de la familia lo decide un puñado de impresiones y basta un lector que
 * llegue con el bloqueador apagado para duplicarlo.
 */
export const MIN_FAMILY_VIEWS = 500;

/** Impresiones de anuncio mínimas. Mismo espíritu que `MIN_AD_IMPRESSIONS` en site-analytics. */
export const MIN_FAMILY_AD_IMPRESSIONS = 100;

/**
 * Ingreso del sitio en la ventana por debajo del cual TODA medición por familia es provisional.
 *
 * Con el ingreso diario que tenía el sitio cuando esto se escribió, 28 días repartidos entre veinte
 * familias dejan a la que más factura con centavos, y su RPM con el intervalo de confianza de una
 * moneda al aire. El plan igual
 * sirve —el orden lo da el multiplicador, no el peso— pero la pantalla tiene que decirlo.
 */
export const PROVISIONAL_REVENUE_USD = 10;

/** Separación entre el multiplicador medido y el del tramo a partir de la cual el tramo miente. */
export const TIER_DRIFT = 3;

/**
 * Cuántas veces tiene que superar el RPM sólo-Uruguay al RPM del sitio para que el plan avise de
 * vistas que no ven anuncios.
 *
 * Las dos lecturas comparten numerador (la plata la deja quien ve anuncios, y eso pasa casi todo
 * en Uruguay) y difieren en el DENOMINADOR: el del sitio suma también las vistas automatizadas que
 * no cargan ni una unidad. Con audiencia real, las dos cifras se separan por lo que pesa el
 * tráfico del exterior — decenas por ciento, no un múltiplo. 1,5× queda por encima de esa
 * diferencia legítima y muy por debajo de lo que produce un pico de robots, que multiplica el
 * denominador por varias veces. Es una alerta, no un filtro: nada se excluye por esto
 * (`docs/seo/adsense-growth-loop.md`: «No bloquear países por suposición»).
 */
export const UY_RPM_DIVERGENCE = 1.5;

// ---------------------------------------------------------------------------------------------
// Los tramos
// ---------------------------------------------------------------------------------------------

export interface Tier {
  name: string;
  multiplier: number;
  why: string;
}

/**
 * Contenido largo: guías, notas, explicativos, páginas de problema.
 *
 * 8× y no el ~25× que daría la mejor guía medida contra el promedio del sitio:
 * esta lista tiene que sobrevivir a que la revisen en noventa días, y el extremo de una muestra de
 * doce días no es el valor esperado de la familia. Además admiten dos unidades de anuncio contra
 * una de las páginas de cotización (`utils/ads.ts`), que es media razón por la que rinden más.
 */
export const TIER_CONTENIDO: Tier = {
  name: "contenido",
  multiplier: 8,
  why: "guías y páginas de problema: un orden de magnitud sobre el promedio del sitio (medido 2026-09-16)",
};

/**
 * Páginas con un dato en vivo: cotizaciones, conversores, históricos, fichas de casa y sucursal.
 *
 * 1×, o sea el promedio del sitio. Los históricos midieron algo por encima de ese promedio y la
 * portada algo por debajo; el promedio de su propio tramo es la respuesta menos comprometida. Ojo: esta familia es la que más IMPRESIONES
 * tiene y la que menos clic gana, y buena parte de su demanda está en el pozo de cero clic que el
 * pipeline de Search Console ya excluye antes.
 */
export const TIER_DATO_VIVO: Tier = {
  name: "dato-vivo",
  multiplier: 1,
  why: "cotización, conversor, histórico, sucursal: alrededor del promedio del sitio, y una sola unidad de anuncio",
};

/**
 * Directorios de producto: alquileres, autos, tiendas, celulares, equipar, oportunidades.
 *
 * 0,2×. `/alquileres` midió 0,09× el promedio del sitio y `/oportunidades` 0,18×. Son las
 * páginas más caras de producir de todo el repo y las que menos pagan por vista — lo cual no es un
 * argumento para apagarlas (traen enlaces, marca y lectores que después leen otra cosa), sino para
 * no gastar el próximo turno de trabajo de SEO en ellas creyendo que es donde está la plata.
 */
export const TIER_DIRECTORIO: Tier = {
  name: "directorio",
  multiplier: 0.2,
  why: "directorios de producto: una fracción del promedio del sitio (medido 2026-09-16)",
};

/** Lo que todavía no se clasificó. Vale el promedio y sale en una alerta. */
export const TIER_OTRO: Tier = {
  name: "otro",
  multiplier: 1,
  why: "sin clasificar: vale el promedio del sitio hasta que alguien la ubique o junte muestra propia",
};

/** Familias de `bucketOf` que son contenido largo. */
const CONTENIDO_BUCKETS = new Set([
  "/guias/*",
  "/blog/*",
  "/importar/*",
  "/temas/*",
  "/newsletter/*",
  "/glosario/*",
  "/comparativas/*",
  "/descuentos/*",
  // 2026-12-23: las notas de /actualidad, lectura larga como las guías. Nace con la sección.
  "/actualidad/*",
]);

/** Familias de `bucketOf` con un dato en vivo. */
export const DATO_VIVO_BUCKETS = new Set([
  "/",
  "/historico/*",
  "/historico",
  "/casa/*",
  "/casa",
  "/sucursal/*",
  "/sucursales/*",
  "/sucursales",
  "/cotizacion/*",
  "/cotizacion",
  "/dolar/*",
  "/dolar",
  "/convertir/*",
  "/casas-de-cambio/*",
  "/casas-de-cambio",
  "/indicadores/*",
  "/herramientas/*",
]);

/**
 * Rutas sueltas que son directorios de producto.
 *
 * `bucketOf` sólo pliega las familias que se abren en muchas URLs; un directorio vive en UNA ruta y
 * por eso conserva su path entero. La lista es explícita a propósito: `/alquileres-uruguay` y
 * `/plan-de-vida-uruguay` terminan igual y son tramos opuestos, así que no hay heurística de sufijo
 * que sirva. Se agrega a mano cuando nace un directorio, y mientras tanto la alerta de sin
 * clasificar lo señala.
 *
 * Y lo que faltaba era que algo cotejara estas cadenas contra las rutas que el sitio publica de
 * verdad: `/sillas-de-escritorio-uruguay` estuvo acá desde el principio y NO es una ruta de este
 * sitio —la de las sillas es `/sillas-escritorio-uruguay`, sin el «de»—, así que la entrada no
 * clasificaba nada y el directorio valía 1× en vez de 0,2×. Es el mismo modo de fallar que
 * `tests/revenueplan/experiments_routes.test.ts` ataja en el libro de cambios y por la misma razón:
 * una ruta mal tipeada no rompe nada, simplemente deja de coincidir, y «no coincide con ninguna
 * familia» se ve exactamente igual que «esta familia todavía no se clasificó». Lo cuida ahora
 * `tests/revenueplan/value_routes.test.ts` (2026-10-14).
 */
export const DIRECTORIO_PATHS = new Set([
  "/alquileres-uruguay",
  "/venta-viviendas-uruguay",
  "/oportunidades-inmobiliarias-uruguay",
  "/inmobiliarias-uruguay",
  "/autos-usados-uruguay",
  "/autos-0km-uruguay",
  "/oportunidades-autos-usados-uruguay",
  "/mercado-de-autos-usados-uruguay",
  "/comparar-autos-usados-uruguay",
  "/autos-usados-uruguay/precios",
  "/autos-chocados-y-con-deuda-uruguay",
  "/motos-usadas-uruguay",
  // 2026-11-30: el tasador de motos lee los avisos del directorio de arriba y es una herramienta
  // de ese directorio, como el comparador de autos: nace en su tramo y no en `otro`.
  "/cuanto-vale-mi-moto-uruguay",
  "/celulares-uruguay",
  "/equipar-casa-uruguay",
  "/armadores-de-muebles-montevideo",
  "/monopatines-electricos-uruguay",
  "/bicicletas-electricas-uruguay",
  "/productos-que-te-cambian-la-vida-uruguay",
  "/emprendimientos-de-instagram-uruguay",
  // 2026-12-23: los dos directorios de «Conseguir trabajo» (llamados del Estado y empleadores).
  "/llamados-publicos-uruguay",
  "/donde-dejar-el-curriculum-uruguay",
  "/computadoras-usadas-uruguay",
  // Directorios con un filtro puesto (2026-12-25, docs/app/PAGINAS_DE_BUSQUEDA.md): los mismos
  // avisos que su directorio. Sus páginas por zona y por marca van en DIRECTORIO_PREFIXES.
  "/laptops-usadas-uruguay",
  "/casas-en-venta",
  "/apartamentos-en-venta",
  "/oportunidades-compra-para-alquilar-uruguay",
  "/apartamentos-en-pozo-uruguay",
  // Terrenos, chacras y campos (2026-12-26): directorio de avisos relevado por un job, como viviendas.
  "/terrenos-en-venta-uruguay",
  "/oportunidades-terrenos-uruguay",
  "/chacras-en-venta",
  "/campos-en-venta",
  // La tabla contra la que el directorio de computadoras compara cada aviso: precios relevados por
  // pieza, la misma forma que /precios-de-supermercado-uruguay. Sin medición propia todavía (nació
  // el 2026-11-24); va con su directorio y no con contenido, porque lo que la página afirma son
  // medianas relevadas y no texto.
  "/precios-componentes-pc-uruguay",
  // Sus oportunidades y el informe de notebooks (2026-11-24), como las de autos: la lista de
  // oportunidades y el informe del mercado de autos ya están en este tramo.
  "/oportunidades-computadoras-usadas-uruguay",
  "/precios-notebooks-usadas-uruguay",
  // El armador, las ofertas de piezas y su análisis (2026-12-23), con su directorio.
  "/armar-pc-uruguay",
  "/componentes-pc-uruguay",
  "/analisis-computadoras-uruguay",
  // Los avisos que dejaron de ofrecerse (2026-12-25): su índice y la página de cada directorio.
  "/avisos-vendidos-uruguay",
  "/monopatines-electricos-uruguay/vendidos",
  "/bicicletas-electricas-uruguay/vendidas",
  "/equipar-casa-uruguay/productos/vendidos",
  "/cortadoras-de-cesped-uruguay/vendidas",
  "/computadoras-usadas-uruguay/vendidas",
  "/autos-usados-uruguay/vendidos",
  "/motos-usadas-uruguay/vendidas",
  "/alquileres-uruguay/alquilados",
  "/venta-viviendas-uruguay/vendidas",
  "/repuestos-de-autos-uruguay/vendidos",
  // Lo más visto (2026-12-26): el índice y el ranking de cada directorio, con los mismos avisos.
  "/lo-mas-visto-uruguay",
  "/autos-usados-uruguay/mas-vistos",
  "/alquileres-uruguay/mas-vistos",
  "/venta-viviendas-uruguay/mas-vistas",
  "/motos-usadas-uruguay/mas-vistas",
  "/computadoras-usadas-uruguay/mas-vistas",
  "/celulares-uruguay/mas-vistos",
  "/monopatines-electricos-uruguay/mas-vistos",
  "/bicicletas-electricas-uruguay/mas-vistas",
  "/equipar-casa-uruguay/productos/mas-vistos",
  "/cortadoras-de-cesped-uruguay/mas-vistas",
  "/repuestos-de-autos-uruguay/mas-vistos",
  "/sillas-escritorio-uruguay/mas-vistas",
  "/tiendas-online-uruguay/mas-vistas",
  "/inmobiliarias-uruguay/mas-vistas",
  "/emprendimientos-de-instagram-uruguay/mas-vistos",
  "/apps-hechas-en-uruguay/mas-vistas",
  "/residenciales-para-adultos-mayores-uruguay/mas-vistos",
  // Cortadoras de césped y tractores (2026-12-04): directorio de avisos relevado por un job, como
  // computadoras.
  "/cortadoras-de-cesped-uruguay",
  // Tecnología (2026-12-29): seis directorios de avisos relevados por un job.
  "/consolas-uruguay",
  "/tablets-uruguay",
  "/monitores-uruguay",
  "/smartwatches-uruguay",
  "/lectores-de-libros-uruguay",
  "/proyectores-uruguay",
  // Cuatriciclos y UTV (2026-12-29): el mismo job.
  "/cuatriciclos-uruguay",
  // Casas contenedor y contenedores (2026-12-26): directorio de avisos relevado por un job.
  "/casas-contenedor-uruguay",
  "/contenedores-uruguay",
  // Depósitos y galpones (2026-12-26): directorio de avisos relevado por un job.
  "/depositos-y-galpones-en-alquiler-uruguay",
  "/depositos-y-galpones-en-venta-uruguay",
  // Repuestos de autos (2026-12-21): directorio de avisos relevado por un job.
  "/repuestos-de-autos-uruguay",
  // Desarmaderos (2026-12-22): directorio de negocios relevado por un job, como armadores.
  "/desarmaderos-de-autos-uruguay",
  // Services oficiales de autos (2027-01-01): los talleres que nombra cada marca. Sus marcas, en DIRECTORIO_PREFIXES.
  "/services-oficiales-de-autos-uruguay",
  // Residenciales (2026-12-26): directorio relevado por un job. Sus zonas, en DIRECTORIO_PREFIXES.
  "/residenciales-para-adultos-mayores-uruguay",
  // Directorio de negocios (2026-12-27): relevado por un job. Sus rubros, en DIRECTORIO_PREFIXES.
  "/negocios-uruguay",
  // Paneles solares (2026-12-21): directorio de empresas relevado a mano, como armadores.
  "/paneles-solares-uruguay",
  "/paneles-solares-uruguay/equipos",
  "/tiendas-online-uruguay",
  "/sillas-escritorio-uruguay",
  "/precios-de-supermercado-uruguay",
  "/ciberlunes-y-black-friday-uruguay",
  // El termómetro del mercado (2026-11-30): veredictos calculados sobre las series de los directorios
  // de alquileres, viviendas y autos, más las cotizaciones. Es una página de datos relevados por un
  // job, como el informe del mercado de autos y CyberLunes, no texto: va con los directorios.
  "/termometro-del-mercado-uruguay",
  "/directorios-uruguay",
  "/alquileres",
  // Medida por GA4 el 2026-09-16 (0,18× el promedio del sitio, ver `docs/analytics/REVENUE_PLAN.md`)
  // y sin archivo de página que la sirva hoy. Se conserva porque el tramo tiene que seguir
  // valuando lo que el informe de ingreso trae, no sólo lo que el router resuelve.
  "/oportunidades",
  // 2026-12-23: página nueva, clasificada en el mismo commit que la publica.
  "/ideas-de-negocio-para-retomar-uruguay",
  // 2026-12-30: página nueva, clasificada en el mismo commit que la publica.
  "/cuanto-vale-mi-propiedad-uruguay",
  // 2026-12-31: página nueva, clasificada en el mismo commit que la publica.
  "/donde-abrir-un-restaurante-uruguay",
]);

/**
 * Prefijos de ruta suelta que son directorios (las secciones que cuelgan de uno).
 *
 * Acá vive la mitad más cara del error de arriba, y es la mitad que más URLs toca: cuatro de los
 * seis prefijos —`/autos/`, `/celulares/`, `/equipar/`, `/tiendas/`— no coinciden con NINGUNA ruta
 * de este sitio y nunca coincidieron (`git log` no registra que esas carpetas hayan existido). Las
 * fichas reales viven un nivel más abajo de la ruta del directorio
 * (`/autos-usados-uruguay/<key>`, `/celulares-uruguay/<modelo>`, `/equipar-casa-uruguay/<categoria>`,
 * `/tiendas-online-uruguay/<tienda>`), y `bucketOf` no pliega esas familias: cada ficha conserva su
 * path entero, así que caía en `otro` y valía 1×.
 *
 * Por qué importa más que la lista de arriba: las fichas son las URLs más numerosas del sitio, y
 * `attachPages()` le pega a cada oportunidad por consulta la URL con más impresiones — que para una
 * consulta de directorio ES una ficha. O sea que la cola ordenaba por `clics × 1` justo las
 * oportunidades de las familias que midieron 0,09× y 0,18×, que es el error que este archivo entero
 * existe para no cometer: valuar al promedio del sitio lo que rinde una fracción de él.
 *
 * `/alquiler-` se queda y no es un error de tipeo: coincide con `/alquiler-ideal-uruguay` y con nada
 * más. Lo que le faltaba al lado es `/alquiler/`, que es donde viven las páginas por barrio
 * (`/alquiler/<departamento>/<barrio>`) — barra, no guion.
 */
export const DIRECTORIO_PREFIXES = [
  "/alquileres/",
  "/alquiler/",
  "/alquiler-",
  "/alquileres-uruguay/",
  "/apartamentos-en-venta/",
  "/apps-economia-uruguay/",
  "/autos-usados-uruguay/",
  "/casas-en-venta/",
  "/celulares-uruguay/",
  "/componentes-pc-uruguay/",
  "/computadoras-usadas-uruguay/",
  "/cortadoras-de-cesped-uruguay/",
  "/consolas-uruguay/",
  "/tablets-uruguay/",
  "/monitores-uruguay/",
  "/smartwatches-uruguay/",
  "/lectores-de-libros-uruguay/",
  "/equipar-casa-uruguay/",
  "/ideas-de-negocio-para-retomar-uruguay/",
  "/inmobiliarias-uruguay/",
  "/laptops-usadas-uruguay/",
  "/residenciales-para-adultos-mayores-uruguay/",
  "/motos-usadas-uruguay/",
  "/negocios-uruguay/",
  "/services-oficiales-de-autos-uruguay/",
  "/precio/",
  "/sillas-escritorio-uruguay/",
  "/terrenos-en-venta-uruguay/",
  "/terrenos-en-venta/",
  // Los informes mensuales congelados del termómetro (`/termometro-del-mercado-uruguay/<AAAA-MM>`),
  // con su portada en DIRECTORIO_PATHS.
  "/termometro-del-mercado-uruguay/",
  "/tiendas-online-uruguay/",
  "/venta-viviendas-uruguay/",
];

/**
 * Páginas de problema sueltas: una guía que se ganó su propia ruta en vez de vivir en `/guias/*`.
 *
 * Se agregan a mano y la alerta `unclassified-families` es la que las va encontrando: lista las
 * familias con tráfico que todavía valen 1× por no estar clasificadas. Estas ocho salieron de la
 * primera corrida real contra producción (2026-09-20), y las ocho eran contenido.
 */
export const CONTENIDO_PATHS = new Set([
  "/tarjetas-de-credito-uruguay",
  "/mejores-bancos-uruguay",
  "/inversiones-uruguay",
  "/comisiones-de-transferencia-uruguay",
  // 2026-12-04: el truco Itaú → Prex, hija de la de arriba y con su forma (lectura con la cuenta
  // del día adentro).
  "/cambiar-dolares-itau-prex-uruguay",
  "/alquilar-estando-en-clearing",
  // 2026-12-27: precios del dentista, una guía de cuánto sale con su tabla.
  "/precios-dentista-uruguay",
  "/denunciar-ruidos-molestos-uruguay",
  "/trabajo-para-menores-de-edad-uruguay",
  "/sala-vip-aeropuerto-uruguay",
  "/comprar-auto-con-deuda-uruguay",
  "/multas-de-transito-y-patente-uruguay",
  // 2026-11-30: la calculadora de patente es la vecina de la de arriba y tiene su forma: el
  // cuerpo es la explicación de la fórmula del SUCIVE, las tablas y las preguntas, y la
  // calculadora es una sección de esa lectura (calcula sin pedir nada; lo único vivo es la tabla
  // de modelos, que usa las medianas del informe de autos).
  "/calculadora-de-patente-uruguay",
  // 2026-11-30: la comparativa de tasadores es lectura de punta a punta: tablas fechadas, la
  // explicación de cada diferencia y las preguntas. No tiene formulario ni dato vivo.
  "/comparativa-tasadores-de-autos-uruguay",
  // 2026-10-08: la alerta nombró a /que-pasa-si-no-pago-antel; las otras nueve son páginas de
  // problema con clics o ingreso medido en la misma ventana que seguían valiendo 1×.
  "/que-pasa-si-no-pago-antel",
  "/mejores-prestamos-uruguay",
  "/prestamos-uruguay",
  "/declarar-compra-exterior-uruguay",
  "/importar-para-revender-uruguay",
  "/limite-de-efectivo-uruguay",
  "/declarar-dinero-en-efectivo-uruguay",
  "/embargo-de-sueldo-uruguay",
  "/carne-de-salud-uruguay",
  "/denunciar-trabajo-en-negro-uruguay",
  // 2026-10-22: las 84 que salieron del cotejo contra `app/utils/ads.ts`, que es la otra mitad del
  // error que `value_routes.test.ts` documenta para los directorios — y la mitad que faltaba, que
  // es la que más páginas toca.
  //
  // El defecto: `bucketOf` sólo pliega las familias que se abren en muchas URLs, así que una página
  // de problema con ruta propia conserva su path entero y tiene que estar listada ACÁ o no clasifica.
  // Las veinte de arriba entraron por la alerta `unclassified-families`, que sólo nombra lo que
  // GA4 reportó CON tráfico en la ventana; una página de problema sin muestra todavía nunca se
  // asomaba por ahí. Medido el 2026-10-22 sobre las 223 páginas raíz: 161 caían en `otro` y valían
  // 1×, el promedio del sitio, teniendo la forma del tramo que mide 8×.
  //
  // Por qué importa y no es un número feo en un tablero: lo que ordena la cola de trabajo es
  // `clics × multiplicador`, así que una página de problema quedaba OCHO VECES por debajo de la
  // guía equivalente de `/guias/*` —la misma clase de página, con la misma intención de búsqueda, a
  // un lado y al otro de una línea que es un accidente de `bucketOf`— y apenas 5× por encima de un
  // directorio en vez de 40×. Es exactamente la decisión que este archivo existe para corregir,
  // cometida en el otro sentido.
  //
  // DE DÓNDE SALE EL TRAMO, Y POR QUÉ NO ES UNA SUPOSICIÓN. No se les mide nada nuevo: se las cuenta
  // en el tramo que su forma declara, que es lo que un tramo ES («hereda el multiplicador de su
  // TRAMO» cuando no hay medición propia). Lo que lo hace cotejable en vez de opinable es que el
  // sitio ya declara esa forma en otro archivo y con plata de por medio: `adDensityForPath` en
  // `app/utils/ads.ts` le da a cada ruta `normal` —dos unidades EN FLUJO, «the long reads where an
  // in-flow unit is ordinary and expected»— o `light` —una sola unidad, después del contenido, en
  // «tool and rate surfaces»—. Y el `why` de `TIER_DATO_VIVO`, escrito mucho antes de este cotejo,
  // ya razonaba desde ahí: «cotización, conversor, histórico, sucursal: alrededor del promedio del
  // sitio, Y UNA SOLA UNIDAD DE ANUNCIO». O sea que la superficie de anuncio es el mecanismo del que
  // vive la diferencia de RPM, no una pista de ella. Los dos registros COINCIDEN donde los dos
  // opinan: cero páginas `normal` valuadas `dato-vivo` y cero páginas `light` valuadas `contenido`.
  //
  // Y se quedó corto a propósito, por la regla 3 de la cabecera («NUNCA se le inventa un
  // multiplicador alto»): de las 161 entran 84 y las otras 62 quedan en `otro` y en la alerta, con
  // su motivo escrito en `app/tests/unit/contenidoTramoParity.test.ts`. La línea es mecánica: una
  // página que pide un dato en vivo en su propio `<script setup>` puede ser una guía que muestra una
  // cifra fresca (la de préstamos, que es la que más rinde) o puede ser una serie con texto
  // alrededor, y desde acá no se distingue — así que no se promueve ninguna y se las decide de a
  // tandas, como se retiró la deuda de descripciones. Fuera quedan también las tres listas CURADAS
  // (`/apps-utiles-uruguay` y sus dos hermanas), por lo mismo que la excepción que
  // `directoriosTramoParity.test.ts` ya les escribió, y las doce que no son páginas de lectura
  // (lo legal, lo que habla del propio sitio, la referencia para desarrolladores): ésas llevan
  // `normal` porque es el DEFAULT de `ads.ts`, no porque alguien las haya juzgado lectura larga.
  //
  // Las 84 no son un tema ni un racimo: son todo lo que cumple las condiciones de arriba, que es la
  // razón por la que esta lista se puede cotejar sola de ahora en más.
  "/a-quien-le-reclamo-uruguay",
  "/accidente-de-trabajo-uruguay",
  "/alquilar-en-uruguay",
  "/alquilar-sin-recibo-de-sueldo",
  "/alternativa-a-bankos-uruguay",
  "/asignacion-familiar-uruguay",
  "/cambiar-de-mutualista-uruguay",
  "/certificado-unico-dgi-uruguay",
  "/certificados-bps-uruguay",
  "/cheques-uruguay",
  "/clonacion-de-tarjetas-uruguay",
  "/cobrar-en-dolares-gastar-en-pesos",
  "/cobrar-giro-del-exterior-uruguay",
  "/comisiones-mercado-pago-uruguay",
  "/compensacion-por-corte-de-luz-uruguay",
  "/comprar-o-alquilar-uruguay",
  "/computo-por-hijo-jubilacion-uruguay",
  "/contractor-en-uruguay",
  "/contribucion-inmobiliaria-uruguay",
  "/conviene-pagar-todo-con-credito-uruguay",
  "/conviene-pasar-dolares-a-pesos-uruguay",
  "/credito-fiscal-por-alquiler-uruguay",
  "/cuando-me-puedo-jubilar-uruguay",
  "/cuando-se-cobra-el-aguinaldo-uruguay",
  "/cuanto-cuesta-un-empleado-uruguay",
  "/cuanto-me-tienen-que-pagar-uruguay",
  "/cuanto-sale-el-pasaporte-uruguayo",
  "/cuanto-sale-la-cedula-de-identidad-uruguaya",
  // 2026-12-20: pagina nueva, clasificada en el mismo commit que la publica. El tramite de la
  // cedula (agenda, papeles, vigencia) sobre un catalogo fijo (app/utils/idCardRenewal.ts).
  "/renovar-cedula-de-identidad-uruguay",
  "/cuanto-sale-la-partida-de-nacimiento-uruguay",
  "/cuanto-sale-transferir-un-auto-uruguay",
  "/cuanto-vale-una-milla-itau-uruguay",
  "/cuenta-remunerada-uruguay",
  "/declaracion-de-irpf-uruguay",
  "/defensa-al-consumidor-uruguay",
  "/derechos-consumidor-compras-online",
  "/desalojo-de-alquiler-uruguay",
  "/descuento-de-iva-con-tarjeta-uruguay",
  "/desvincularme-de-la-afap-uruguay",
  "/deuda-de-gastos-comunes-uruguay",
  "/devolucion-fonasa-uruguay",
  "/donde-conseguir-monedas-uruguay",
  "/donde-te-entregan-el-paquete-uruguay",
  "/factura-de-ose-uruguay",
  "/factura-de-ute-uruguay",
  "/facturar-en-monotributo-uruguay",
  "/fecha-de-cobro-bps-uruguay",
  "/feriados-2027-uruguay",
  "/feriados-que-se-corren-uruguay",
  "/fondo-de-solidaridad-uruguay",
  "/franquicia-viajero-uruguay",
  "/grabacion-sin-consentimiento-uruguay",
  "/horas-extras-uruguay",
  "/impuesto-a-las-trasmisiones-patrimoniales-uruguay",
  "/impuesto-autos-electricos-uruguay",
  "/impuesto-de-primaria-uruguay",
  "/impuesto-temu-uruguay",
  "/indemnizacion-por-despido-uruguay",
  "/invertir-en-proyectos-uruguayos",
  "/jubilacion-por-incapacidad-uruguay",
  "/licencia-de-la-construccion-uruguay",
  "/licencia-por-maternidad-y-paternidad-uruguay",
  "/licencias-especiales-uruguay",
  "/me-cobran-algo-que-no-autorice",
  "/mudarme-a-uruguay-residencia",
  "/pagar-cuentas-con-tarjeta",
  "/pagar-el-alquiler-en-efectivo-uruguay",
  "/peajes-uruguay",
  "/pension-a-la-vejez-uruguay",
  "/pension-alimenticia-uruguay",
  "/pension-por-sobrevivencia-uruguay",
  "/permiso-de-menor-para-viajar-uruguay",
  "/por-que-el-bcu-quiere-mas-pesos",
  "/por-que-no-baja-el-alquiler-uruguay",
  "/preguntas-economia-personal",
  "/preguntas-frecuentes-aduana-uruguay",
  "/prescripcion-de-deudas-con-el-estado-uruguay",
  "/prescripcion-de-deudas-privadas-uruguay",
  "/primer-alquiler-uruguay",
  "/que-empresa-abrir-uruguay",
  "/recibir-regalos-del-exterior-uruguay",
  "/reclamo-sodimac-compra-cancelada",
  "/reconocer-anos-trabajados-uruguay",
  "/registrar-una-marca-uruguay",
  "/renunciar-al-trabajo-uruguay",
  "/retirar-efectivo-uruguay",
  "/salario-vacacional-uruguay",
  "/salir-del-clearing",
  "/seguro-de-paro-uruguay",
  "/suplemento-solidario-bps",
  "/tarjetas-de-socio-uruguay",
  "/vivir-con-25000-pesos-uruguay",
  // Revisión semántica (2026-10-24): es una guía para consultar el valor catastral. Su lectura
  // de UR sólo convierte la tasa auxiliar del trámite; no publica padrones ni una serie de datos.
  "/valor-catastral-uruguay",
  // Página nueva del 2026-10-26, clasificada en el mismo commit que la publica: lectura larga sobre
  // una tabla FIJA que vive en el repo (`app/utils/latinNcap.ts`, verificada el 24/9/2026), sin un
  // solo dato en vivo en su `<script setup>` — o sea, del lado claro de la línea mecánica que la
  // tanda del 22/10 trazó. Sin esta línea entraría a `otro` y la cola de trabajo la ordenaría
  // ocho veces por debajo de la guía equivalente de `/guias/*`.
  "/latin-ncap-uruguay",
  // Tanda del 2026-10-28, y es la primera que retira dos rutas de la DEUDA mirando la pagina, que
  // es el procedimiento que esa lista describe («cada tanda elige su tramo mirando la pagina y
  // escribe por que»). Las dos son el libro de cortes de un servicio del hogar por barrio: piden
  // UN dato en vivo que llena dos tablas, y el resto del cuerpo es explicacion —como se mide, que
  // no dice el numero, donde se reclama—, o sea lectura larga y no una serie con texto alrededor.
  // El racimo decide: sus tres vecinas de hub (`/factura-de-ute-uruguay`, `/factura-de-ose-uruguay`
  // y `/que-pasa-si-no-pago-antel`) ya estan aca, y la de agua nace en el mismo commit que la
  // publica. Sin estas dos lineas la cola de trabajo las ordenaria ocho veces por debajo de la
  // guia equivalente de `/guias/*`.
  "/cortes-de-agua-por-barrio-uruguay",
  "/cortes-de-luz-por-barrio-uruguay",
  // La tercera de esa serie (2026-10-30): los reclamos de alumbrado, saneamiento y limpieza que la
  // IM registra por barrio. Mismo racimo y mismo motivo que las dos de arriba — es lectura larga,
  // `ads.ts` le da dos unidades en flujo y `contenidoTramoParity.test.ts` lo exige.
  "/reclamos-a-la-intendencia-por-barrio-uruguay",
  // Pagina nueva del 2026-10-31, clasificada en el mismo commit que la publica: la multa del voto
  // obligatorio y los ocho actos que la Ley 16.017 traba. Es lectura larga de norma sobre un
  // catalogo FIJO del repo (`app/utils/votingFine.ts`, verificado el 31/10/2026), sin un solo dato
  // en vivo en su `<script setup>`, y `ads.ts` le da dos unidades en flujo. Sin esta linea entraria
  // a `otro` y la cola de trabajo la ordenaria ocho veces por debajo de la guia equivalente de
  // `/guias/*`; su vecina `/elecciones-bps-2026` tampoco esta aca, pero esa SI lee la UR viva.
  "/multa-por-no-votar-uruguay",
  // Pagina nueva del 2026-11-03, clasificada en el mismo commit que la publica:
  // `/reclamar-sin-abogado-uruguay`, los dos topes para comparecer sin abogado (100 UR del proceso
  // de consumo de la Ley 18.507 y 20 UR del art. 37.2 del CGP). Lectura larga de norma sobre un
  // catalogo FIJO del repo (`app/utils/smallClaims.ts`) y `ads.ts` le da dos unidades en flujo.
  //
  // Lee UN dato en vivo —la UR, para imprimir esos dos topes en pesos de hoy— y eso no la hace
  // `dato-vivo`: es el mismo criterio con el que las seis del racimo `deudas-y-credito-uruguay`
  // salieron de la deuda unas lineas mas abajo, que piden la grilla de topes de usura del BCU para
  // lo mismo. Lo que la pagina AFIRMA son los articulos; la UR solo convierte un tope fijo. La
  // vecina `/elecciones-bps-2026` sigue en la deuda de `contenidoTramoParity.test.ts` por su propio
  // motivo: ahi la cifra en pesos es la multa que el BPS liquida, no una conversion de un tope.
  "/reclamar-sin-abogado-uruguay",
  // Pagina nueva del 2026-11-09, clasificada en el mismo commit que la publica:
  // `/coeficiente-de-reajuste-de-alquileres-uruguay`, el coeficiente legal de reajuste del alquiler
  // (art. 15 del Decreto-Ley 14.219: la MENOR de dos variaciones de doce meses, publicada en un
  // decreto por mes). Lectura larga de norma sobre un catalogo FIJO del repo
  // (`app/utils/rentAdjustment.ts`, cada fila leida en el art. 4 de su propio decreto en IMPO) y
  // `ads.ts` le da dos unidades en flujo.
  //
  // No lee NINGUN dato en vivo, ni siquiera la UR: la URA es un promedio de tres meses de UR
  // (art. 14) y el coeficiente es el menor de dos cocientes, asi que reconstruirlo desde la UR del
  // dia seria inventar un numero que el decreto ya dice. Su vecina
  // `/garantia-de-alquiler-uruguay` SI convierte topes en UR a pesos de hoy, y por eso entra con la
  // tanda de abajo: la conversion de un tope fijo no es un dato en vivo.
  "/coeficiente-de-reajuste-de-alquileres-uruguay",
  // Pagina nueva del 2026-11-20, clasificada en el mismo commit que la publica: Ley 19.978,
  // Decreto 86/022 y Ley 16.074 sobre un catalogo FIJO del repo (app/utils/teletrabajo.ts), sin un
  // solo dato en vivo en su <script setup>; misma clase que sus vecinas de hub
  // /horas-extras-uruguay y /licencias-especiales-uruguay.
  "/teletrabajo-uruguay",
  // ---------------------------------------------------------------------------------------------
  // Tanda del 2026-11-09: las ocho que ya cumplian la linea escrita el 11-03 y nadie habia barrido.
  //
  // La linea NO es nueva. La escribio seis dias antes el comentario de `/reclamar-sin-abogado-uruguay`
  // unas lineas mas arriba, textual: leer la UR en vivo para imprimir un tope fijo en pesos de hoy
  // «no la hace `dato-vivo`» porque «lo que la pagina AFIRMA son los articulos; la UR solo convierte
  // un tope fijo». Lo que faltaba era aplicarla, y se ve en que el comentario de la pagina de arriba
  // —escrito HOY— daba por sentado que `/garantia-de-alquiler-uruguay` seguia en deuda justamente
  // por convertir topes en UR, que es la operacion que el 11-03 habia declarado inocente. No eran
  // dos criterios: era un criterio sin barrer. El motivo es el que
  // `contenidoTramoParity.test.ts` ya explica: la lista se llenaba desde la alerta
  // `unclassified-families`, que solo nombra lo que GA4 reporto CON trafico en la ventana.
  //
  // El barrido es mecanico y por eso es reproducible: de las 54 rutas en deuda, estas son TODAS las
  // que tienen exactamente UNA lectura viva, esa lectura es un indicador (UR o UI), su unico uso es
  // expresar en pesos una cifra que una norma fija en esas unidades, y no llaman a ninguna API del
  // sitio. Las nueve que cumplen la forma son diez menos una: `/elecciones-bps-2026` tiene la misma
  // firma y se queda afuera porque el comentario de arriba ya la juzgo por su propio motivo —ahi la
  // cifra en pesos es la multa que el BPS liquida, no la conversion de un tope—. Las demas de la
  // deuda quedan donde estan: o piden una serie a una ruta propia del sitio (`/api/market-series`,
  // `/api/aduana`, `/api/cars/*`), o no leen nada y su motivo es otro.
  //
  // Las ocho son lectura larga con catalogo FIJO en `app/utils/` y dos unidades en flujo en
  // `ads.ts`, y cada una convierte una cifra escrita en la norma:
  //   - `/apostillar-un-documento-uruguay`: el arancel de la apostilla (Dto. 274/017), en UR.
  //   - `/certificado-de-antecedentes-judiciales-uruguay`: el arancel del CAJ, en UI.
  //   - `/cooperativas-de-vivienda-uruguay`: el tope de ingresos del hogar del MVOT, en UR.
  //   - `/garantia-de-alquiler-uruguay`: los montos de cada garantia, en UR.
  //   - `/libreta-de-conducir-uruguay`: la escala del arancel por anos de libreta, en UR.
  //   - `/llevar-el-auto-a-brasil-o-argentina`: la cobertura del SOA (Ley 18.412), en UI. Sin
  //     lectura publica el tope en UI, «como lo escribe la ley», que es la prueba de que la cifra
  //     es de la norma y no del dia.
  //   - `/prestamo-hipotecario-uruguay`: el tope de ingresos del FGCH, en UR.
  //   - `/subsidio-de-alquiler-uruguay`: los topes de alquiler por dormitorios, en UR.
  //
  // Sin estas ocho lineas la cola de trabajo las ordena OCHO VECES por debajo de la guia
  // equivalente de `/guias/*`, que es la misma clase de pagina y la misma intencion de busqueda.
  "/apostillar-un-documento-uruguay",
  "/certificado-de-antecedentes-judiciales-uruguay",
  "/cooperativas-de-vivienda-uruguay",
  "/garantia-de-alquiler-uruguay",
  "/libreta-de-conducir-uruguay",
  "/llevar-el-auto-a-brasil-o-argentina",
  "/prestamo-hipotecario-uruguay",
  "/subsidio-de-alquiler-uruguay",
  // Tanda decidida el 2026-10-29 y mergeada el 11-01 (el PR esperó un re-run de CI). Es la primera
  // que toma el HUB como racimo en vez de ir ruta por ruta, y la primera que lo deja atornillado: el
  // tema `deudas-y-credito-uruguay` declara quince entradas en `resources` (`app/utils/guideHubs.ts`)
  // y estaba partido por la mitad en dos tramos que se diferencian por OCHO VECES: ocho ya estaban
  // acá, una es la calculadora (`/herramientas/*`, dato vivo, y ahí está bien) y las seis de abajo
  // valían 1× en la deuda de `contenidoTramoParity.test.ts`. Es el peor lugar del sitio para que
  // pase: `REVENUE_PLAN.md` registra la guía de préstamo a sola firma como la familia de mayor
  // multiplicador MEDIDO de todo el sitio, y dos de las ocho vecinas ya clasificadas
  // —`/prestamos-uruguay` y `/mejores-prestamos-uruguay`— entraron por la alerta
  // `unclassified-families`, o sea CON tráfico e ingreso medidos y no por su forma. La cola de
  // trabajo estaba ordenando el vecindario que más rinde como si fuera la portada.
  //
  // Por qué las seis salen de la deuda, que es lo que esa lista pide escribir («cada tanda elige su
  // tramo mirando la página»): las seis piden UN dato en vivo y es siempre de la misma clase —la
  // grilla de topes de usura del BCU (`/api/bcu-rates` en cuatro de ellas), los topes de
  // `/api/debt-relief` o las tasas de referencia de `/api/financing-rates`—, o sea el número LEGAL
  // contra el que el texto razona, no un relevamiento propio que la página publique. El cuerpo es
  // explicación: la ley de usura recorre los seis topes del art. 11, qué entra en la cuenta y a
  // quién reclamarle, con la tabla viva como UNA de sus secciones; saldar deudas tiene ocho
  // secciones y cita el tope dentro de una oración. Ninguna es una serie con texto alrededor, que
  // es lo que la línea mecánica del 22/10 no podía distinguir desde acá.
  //
  // Y de paso queda escrito qué NO era la línea: los controles interactivos no sacan a una página
  // del tramo. `/conviene-pagar-todo-con-credito-uruguay` tiene dieciocho y entró en la tanda del
  // 22/10 sin discusión, porque no pide ningún dato en vivo. Lo único que parkeaba a estas seis era
  // el `useFetch`, así que `/conviene-comprar-en-cuotas` y `/adelanto-de-efectivo-tarjeta-de-credito`
  // entran por la misma puerta que su vecina: su calculadora es una sección de una lectura larga.
  "/adelanto-de-efectivo-tarjeta-de-credito",
  "/conviene-comprar-en-cuotas",
  "/ley-de-usura-uruguay",
  "/prestamo-sin-recibo-de-sueldo-uruguay",
  "/prestamos-para-jubilados-uruguay",
  "/saldar-deudas-uruguay",
  // 2026-11-30: nace `/tarjetas-sin-recibo-de-sueldo-uruguay` y entra clasificada en el mismo commit.
  // Es la hermana de `/prestamo-sin-recibo-de-sueldo-uruguay` y lee como ella: cuatro tablas
  // citadas de la página de cada emisor. Su único dato vivo, el conteo de descuentos con débito de
  // `/api/bankos/analysis`, es una sección de la lectura, no una serie con texto alrededor.
  "/tarjetas-sin-recibo-de-sueldo-uruguay",
  // 2026-11-20: nace `/carne-de-manipulacion-de-alimentos-uruguay` y entra clasificada, en el mismo
  // commit que la publica, que es lo que la deuda de `contenidoTramoParity.test.ts` pide de toda
  // pagina nueva de lectura larga. No pide NINGUN dato en vivo —su `<script setup>` no tiene un
  // solo `useFetch`: la tabla de las diez intendencias y las tres transcripciones del Reglamento
  // Bromatologico salen de `app/utils/foodHandlerCard.ts`—, asi que la linea mecanica del 22/10 la
  // resuelve sin dudar: es texto, no una serie con texto alrededor. Y es la misma clase de pagina
  // que su vecina de hub `/carne-de-salud-uruguay`, ya clasificada arriba.
  "/carne-de-manipulacion-de-alimentos-uruguay",
  // ---------------------------------------------------------------------------------------------
  // Tanda del 2026-11-21: las tres del hub de aduana que el 11-09 quedaron afuera por el ENDPOINT
  // que piden, cuando lo que decide es qué hacen con la respuesta.
  //
  // El barrido del 11-09 dejó escrito, unas líneas más arriba, que «las demás de la deuda quedan
  // donde están: o piden una serie a una ruta propia del sitio (`/api/market-series`,
  // `/api/aduana`, `/api/cars/*`), o no leen nada y su motivo es otro». Para `/api/aduana` eso
  // mezcla dos cosas distintas, y se ve mirando a sus CUATRO consumidores de la deuda:
  //
  //   - `/problemas-con-la-aduana-uruguay` lee el corpus entero y lo DIBUJA: `facts`, `problems`,
  //     `sources` y `pendingReview` salen a la pantalla con su fecha y su fuente. Ahí la respuesta
  //     ES el cuerpo de la página, o sea una serie con texto alrededor, y se queda en la deuda.
  //   - las tres de abajo no tocan el corpus. La respuesta entra por `regimeRulesFromPayload`
  //     (`app/utils/regimeOverlay.ts`) y por ningún otro lado —`aduanaData` se nombra exactamente
  //     dos veces en cada una: el `useFetch` y el `computed` del overlay—, y esa función arranca de
  //     `DEFAULT_REGIME_RULES` (el catálogo FIJO de `app/utils/importRules.ts`) y le mapea encima
  //     CINCO identificadores de hecho: el tope anual de la franquicia, la tasa y el mínimo de la
  //     prestación única, la exoneración de IVA de la TIFA y la fecha desde la que se exige el
  //     registro del vendedor. Todo lo demás del payload se ignora, un campo malo nunca puede
  //     borrar una regla y sin respuesta la página sirve la baseline y sigue funcionando.
  //
  // O sea que es la MISMA operación que las ocho del 11-09 —convertir en pesos de hoy una cifra que
  // una norma fija— con una sola diferencia: ahí el número vive en UR o UI y acá viene escrito en
  // dólares y fechas en el propio decreto, así que en vez de un indicador se lee el parámetro. Lo
  // que la página AFIRMA son los regímenes; el overlay sólo mantiene al día sus montos. La línea
  // mecánica del 22/10 no podía decidirlas porque mira SI hay un `useFetch`; la señal no era el
  // endpoint, era el consumidor.
  //
  // Y el racimo decide, como en la tanda del 29/10: el hub `importaciones-y-aduana-uruguay` declara
  // diecisiete entradas y tenía ocho acá y cuatro en la deuda, con la familia hermana `/importar/*`
  // ya en `CONTENIDO_BUCKETS`. Las tres son lectura larga y `ads.ts` les da dos unidades en flujo;
  // sin estas líneas la cola de trabajo las ordena OCHO VECES por debajo de la guía equivalente de
  // `/guias/*`, que es la misma clase de página y la misma intención de búsqueda.
  "/envio-directo-o-casillero-uruguay",
  "/franquicia-aduana-uruguay",
  "/importar-a-uruguay-siendo-extranjero",
  // 2026-11-30: `/trabajo-zafral-uruguay`, pagina nueva, clasificada en el mismo commit que la
  // publica. Es la UNICA linea de esa corrida fuera de `app/`, y la pide
  // `app/tests/unit/contenidoTramoParity.test.ts`: `ads.ts` le da `normal` (dos unidades en flujo,
  // o sea lectura larga) y sin esta linea `bucketOf` la deja en `otro`, valuada 1x en vez de 8x, y
  // la cola de trabajo la ordena ocho veces por debajo de sus vecinas del hub
  // `sueldo-trabajo-e-impuestos-uruguay`, al que entra en el mismo commit.
  "/trabajo-zafral-uruguay",
  // 2026-11-30: /salario-real-uruguay nace en el commit que la publica, con la forma de las de
  // cortes de luz y agua: UN dato vivo (la foto del INE) que llena dos tablas y un gráfico, y el
  // resto del cuerpo es explicación —cómo se lee el índice, por qué baja entre ajustes, qué no
  // dice de tu sueldo—. Su tema es `sueldo-trabajo-e-impuestos-uruguay`, cuyas vecinas de lectura
  // (`/cuanto-me-tienen-que-pagar-uruguay`, `/salario-vacacional-uruguay`) ya están acá.
  "/salario-real-uruguay",
  // 2026-12-14: pagina nueva, clasificada en el mismo commit que la publica. Norma sobre un catalogo
  // fijo (app/utils/drunkDriving.ts); su unica lectura viva es la UR que pasa la multa a pesos.
  "/multa-por-alcohol-al-volante-uruguay",
  // 2026-12-19: pagina nueva, clasificada en el mismo commit que la publica. Lectura de norma (el
  // IVA cero de temporada a no residentes) con una tabla de comercios que sale del snapshot diario
  // de Tengui; no es un directorio con fichas.
  "/descuentos-tarjetas-extranjeras-uruguay",
  // 2026-12-20: las dos fichas por departamento de la contribución inmobiliaria, clasificadas en el
  // mismo commit que las publica. Lectura de norma y calendario con la fuente de cada dato
  // (app/utils/propertyTaxDepartments.ts), del mismo tramo que su página nacional, que ya está
  // arriba. Sin esta línea `bucketOf` las deja en `otro` (no son una familia plegada).
  "/contribucion-inmobiliaria-uruguay/montevideo",
  "/contribucion-inmobiliaria-uruguay/canelones",
  "/contribucion-inmobiliaria-uruguay/colonia",
  "/contribucion-inmobiliaria-uruguay/maldonado",
  // 2026-12-23: página nueva, clasificada en el mismo commit que la publica.
  "/incubadoras-de-empresas-uruguay",
  // 2026-12-23: página nueva, clasificada en el mismo commit que la publica.
  "/registro-alquiler-turistico-uruguay",
  // 2026-12-23: página nueva, clasificada en el mismo commit que la publica.
  "/planes-antel-uruguay",
  "/becas-para-estudiar-uruguay",
  // 2026-12-23: las páginas de «Conseguir trabajo», clasificadas en el mismo commit que las publica.
  "/conseguir-trabajo-uruguay",
  "/programas-de-empleo-uruguay",
  "/ayuda-si-te-quedas-sin-techo-uruguay",
  "/hacer-curriculum-uruguay",
  // 2026-12-24: página nueva, clasificada en el mismo commit que la publica.
  "/contrato-de-alquiler-uruguay",
  // 2026-12-24: página nueva, clasificada en el mismo commit que la publica.
  "/uruguay-abraza-asignacion-unificada",
  // 2026-12-25: página nueva, clasificada en el mismo commit que la publica.
  "/historial-tasas-prestamos-uruguay",
  // 2026-12-25: página nueva, clasificada en el mismo commit que la publica.
  "/bono-escolar-uruguay",
  // 2026-12-26: página nueva, clasificada en el mismo commit que la publica.
  "/timbre-profesional-uruguay",
  // 2026-12-26: página nueva, clasificada en el mismo commit que la publica.
  "/mejores-autos-para-revender-uruguay",
  // 2026-12-27: página nueva, clasificada en el mismo commit que la publica.
  "/comprar-en-dolares-con-tarjeta-uruguay",
  // 2026-12-27: página nueva, clasificada en el mismo commit que la publica.
  "/comparar-autos-electricos-uruguay",
  // 2026-12-29: página nueva, clasificada en el mismo commit que la publica.
  "/mejores-garantias-de-alquiler-uruguay",
  // 2026-12-30: página nueva, clasificada en el mismo commit que la publica.
  "/tributos-domiciliarios-montevideo",
  // 2026-12-30: página nueva, clasificada en el mismo commit que la publica.
  "/donde-abrir-un-negocio-uruguay",
  // 2026-12-30: página nueva, clasificada en el mismo commit que la publica.
  "/web-para-tu-casa-uruguay",
  // 2026-12-30: página nueva, clasificada en el mismo commit que la publica.
  "/emprendimiento-de-ropa-uruguay",
  // 2026-12-31: página nueva, clasificada en el mismo commit que la publica.
  "/que-revisar-al-comprar-un-auto-electrico-uruguay",
  // 2027-01-01: página nueva, clasificada en el mismo commit que la publica.
  "/publicar-app-uruguaya",
  // 2027-01-01: página nueva, clasificada en el mismo commit que la publica.
  "/tiempos-de-espera-mutualista-uruguay",
  // 2027-01-02: página nueva, clasificada en el mismo commit que la publica.
  "/nichos-de-apps-uruguay",
]);

export function tierOf(bucket: string): Tier {
  if (CONTENIDO_BUCKETS.has(bucket) || CONTENIDO_PATHS.has(bucket)) return TIER_CONTENIDO;
  if (DATO_VIVO_BUCKETS.has(bucket)) return TIER_DATO_VIVO;
  if (DIRECTORIO_PATHS.has(bucket)) return TIER_DIRECTORIO;
  if (DIRECTORIO_PREFIXES.some((p) => bucket.startsWith(p))) return TIER_DIRECTORIO;
  // Los espejos en inglés y portugués heredan el tramo de la sección que replican, que es lo que
  // `bucketOf` deja en el segundo segmento. Hay que probar las DOS formas: `/en/guias/*` replica la
  // familia `/guias/*`, pero `/en/alquileres-uruguay/*` replica la ruta suelta
  // `/alquileres-uruguay` — medido contra producción el 2026-09-20, esa segunda forma caía en
  // "otro" y un directorio quedaba valuado 5 veces por encima de su tramo.
  const mirror = /^\/(?:en|pt)\/([^/]+)/.exec(bucket);
  if (mirror) {
    const asFamily = tierOf(`/${mirror[1]}/*`);
    if (asFamily !== TIER_OTRO) return asFamily;
    const asPath = tierOf(`/${mirror[1]}`);
    if (asPath !== TIER_OTRO) return asPath;
  }
  // La portada de cada espejo es una portada.
  if (bucket === "/en" || bucket === "/pt") return TIER_DATO_VIVO;
  return TIER_OTRO;
}

// ---------------------------------------------------------------------------------------------
// El precio
// ---------------------------------------------------------------------------------------------

const rpmToUsdPerClick = (rpm: number) => rpm / 1000;

export interface ValueTable {
  /** RPM del sitio entero en la ventana de ingreso. */
  siteRpm: number;
  /**
   * RPM sólo sobre visitas desde Uruguay (`totalsUy` del snapshot). Lectura resistente al tráfico
   * automatizado. NO ancla ningún multiplicador ni ordena nada: se publica al lado de `siteRpm` y
   * alimenta la alerta `views-without-impressions`. 0 cuando el snapshot es anterior al campo.
   */
  siteRpmUy: number;
  /** Porción de las vistas del sitio que vinieron de Uruguay, 0..1. Diagnóstico. */
  uyShareOfViews: number;
  /** Impresiones de anuncio por vista de página del sitio entero. Diagnóstico. */
  impressionsPerView: number;
  /** Vistas y impresiones del recorte uruguayo, para que la alerta exija muestra antes de hablar. */
  uyViews: number;
  uyAdImpressions: number;
  /** USD de un clic promedio del sitio. */
  siteUsdPerClick: number;
  /** True mientras el ingreso medido no alcance para llamar medición a nada. */
  provisional: boolean;
  byBucket: Map<string, FamilyValue>;
}

function blank(bucket: string, siteRpm: number): FamilyValue {
  const tier = tierOf(bucket);
  const basis: ValueBasis = siteRpm > 0 ? "tramo" : "sin-datos";
  return {
    bucket,
    usdPerClick: rpmToUsdPerClick(siteRpm * tier.multiplier),
    multiplier: tier.multiplier,
    basis,
    measuredRpm: 0,
    views: 0,
    adImpressions: 0,
    adRevenue: 0,
    measuredMultiplier: 0,
    tierMultiplier: tier.multiplier,
    tier: tier.name,
  };
}

/**
 * Arma la tabla de precios a partir del snapshot de ingreso.
 *
 * `revenue` puede ser `null` (el job de GA4 todavía no corrió) o `pending` (el enlace AdSense↔GA4
 * contesta ceros). En los dos casos la tabla se construye igual con los tramos, porque el ORDEN de
 * la cola no depende de que haya plata medida — depende de que unas páginas valgan más que otras,
 * que es cierto con el ingreso de hoy y con el de la meta.
 */
export function buildValueTable(revenue: RevenueSnapshot | null): ValueTable {
  const measured = revenue && !revenue.pending;
  const siteRpm = measured ? revenue!.totals.rpm : 0;
  // Misma compuerta que `siteRpm`: un snapshot pendiente no tiene lectura uruguaya que valga más
  // que la del sitio. `totalsUy` es opcional de facto (documentos anteriores al 2026-09-22).
  const uy = measured ? revenue!.totalsUy : undefined;
  const siteViews = measured ? revenue!.totals.screenPageViews : 0;
  const table: ValueTable = {
    siteRpm,
    siteRpmUy: uy?.rpm ?? 0,
    uyShareOfViews: siteViews > 0 ? (uy?.screenPageViews ?? 0) / siteViews : 0,
    impressionsPerView: siteViews > 0 ? revenue!.totals.adImpressions / siteViews : 0,
    uyViews: uy?.screenPageViews ?? 0,
    uyAdImpressions: uy?.adImpressions ?? 0,
    siteUsdPerClick: rpmToUsdPerClick(siteRpm),
    provisional: !measured || revenue!.totals.adRevenue < PROVISIONAL_REVENUE_USD,
    byBucket: new Map(),
  };

  for (const family of revenue?.families || []) {
    const tier = tierOf(family.bucket);
    const enough =
      measured && family.screenPageViews >= MIN_FAMILY_VIEWS && family.adImpressions >= MIN_FAMILY_AD_IMPRESSIONS;
    const measuredMultiplier = siteRpm > 0 ? family.rpm / siteRpm : 0;
    const multiplier = enough ? measuredMultiplier : tier.multiplier;
    table.byBucket.set(family.bucket, {
      bucket: family.bucket,
      usdPerClick: rpmToUsdPerClick(enough ? family.rpm : siteRpm * tier.multiplier),
      multiplier,
      basis: enough ? "medido" : siteRpm > 0 ? "tramo" : "sin-datos",
      measuredRpm: family.rpm,
      views: family.screenPageViews,
      adImpressions: family.adImpressions,
      adRevenue: family.adRevenue,
      measuredMultiplier,
      tierMultiplier: tier.multiplier,
      tier: tier.name,
    });
  }
  return table;
}

/** El precio de una familia, inventando la fila por tramo si GA4 nunca la vio. */
export function valueOf(table: ValueTable, bucket: string | null): FamilyValue {
  if (!bucket) {
    // Sin URL atribuida no hay familia: vale el promedio del sitio, ni premio ni castigo.
    return { ...blank("", table.siteRpm), tier: "sin-atribuir", tierMultiplier: 1, multiplier: 1 };
  }
  return table.byBucket.get(bucket) || blank(bucket, table.siteRpm);
}

/** La familia de una URL, con el mismo criterio que usan los otros dos pipelines. */
export function bucketOfUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return bucketOf(url);
}
