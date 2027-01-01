import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getGuide, guides } from '../../utils/guides'
import { temaVecinosParaRuta, temasDeRuta } from '../../utils/temaVecinos'

/**
 * Las páginas que no pertenecen a NINGÚN tema, o sea las que no dibujan "Más sobre este tema".
 *
 * `temaIndex.test.ts` ya exige que toda página de DATOS del registro de directorios tenga tema, y
 * eso dejaba afuera justo al tramo que más rinde: una guía o una página de problema no está en
 * `DIRECTORIOS`, así que podía publicarse sin entrada en ningún tema y nada se ponía rojo. Medido
 * el 2026-09-28 sobre las 193 páginas raíz: **60 sin tema**, de las cuales 27 eran páginas de
 * lectura del tramo `contenido` (`classes/revenueplan/value.ts`, 8× el promedio del sitio).
 *
 * Una página sin tema no es una página con menos enlaces: es una página que no recibe NINGUNO del
 * bloque, porque el vínculo del tema es recíproco por construcción y ella no está en la relación.
 * `docs/app/INTERCONEXIONES.md` lo llama huérfana y lo pone como paso obligatorio al agregar una
 * página; lo que faltaba era el trinquete.
 *
 * Se miran sólo las páginas RAÍZ (`pages/*.vue`). Las familias programáticas (`[key].vue`,
 * `[slug].vue`) no son páginas de lectura de un tema y su enlazado lo resuelven la barra de la
 * familia y el bloque directorio ↔ análisis.
 */
const PAGES_DIR = join(__dirname, '..', '..', 'pages')

const routeOf = (file: string) => (file === 'index.vue' ? '/' : `/${file.slice(0, -4)}`)

const rootRoutes = readdirSync(PAGES_DIR, { withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.vue'))
  .map(entry => routeOf(entry.name))
  .sort()

/**
 * Las que están fuera de un tema A PROPÓSITO, y no son deuda: la portada (es el sitio, no un
 * miembro de un tema), lo legal y comercial, el área de cuenta, las herramientas cuyo contenido lo
 * pone quien las abre, la documentación para desarrolladores, las páginas sobre el propio sitio y
 * las que ya optan por salirse del índice (`noindex`, ver `seoContract.test.ts`).
 *
 * Sumar una página acá es declarar que no es una página de lectura. Si es de lectura, va a un tema.
 */
const FUERA_DE_TEMA_POR_DISENO = [
  '/', // la portada es el sitio entero, no un miembro de un tema
  '/acerca',
  '/api-cotizacion-intradia', // referencia para desarrolladores
  '/api-cotizaciones-regionales',
  '/asistente-ia', // herramienta: el contenido lo escribe quien la abre
  '/avanzado',
  '/buscar', // noindex
  '/buscar-con-ia', // sobre el propio sitio
  '/conectar', // área de cuenta
  '/boton-de-arrepentimiento', // el formulario de la ley, noindex
  '/contacto',
  '/datos-abiertos-uruguay', // referencia para desarrolladores
  '/mcp-ine-uruguay', // referencia para desarrolladores: el MCP del INE
  '/odoo-tipo-de-cambio-uruguay', // referencia para desarrolladores: el módulo de Odoo
  '/desarrolladores',
  '/directorios-uruguay', // índice de los directorios del sitio
  '/empresas', // planes de la API
  '/estadisticas-de-busqueda', // privada, noindex
  '/estadisticas-de-uso', // privada, noindex
  '/estadisticas-por-pagina', // privada, noindex
  '/estadisticas-del-sitio',
  '/estadisticas-reddit',
  '/estado', // tablero de operación, noindex
  '/hecho-a-pedido',
  '/mapa-de-temas', // ES el índice de temas
  '/mapa-del-sitio',
  '/mi-lista', // vive en el navegador de quien la abre
  '/novedades', // sobre el propio sitio: lo que mejoramos y arreglamos
  '/offline', // fallback de la PWA, noindex
  '/opinion-alquileres', // encuesta, se llega desde los correos; noindex
  '/opiniones-alquileres', // privada, noindex
  '/opinion-detallada', // se llega por un enlace compartido; noindex
  '/contactos-comerciales', // privada, noindex
  '/contactos-inmobiliarios-uruguay', // herramienta B2B, números censurados
  '/contactos-autos-uruguay', // herramienta B2B, números censurados
  '/contactos-productos-uruguay', // herramienta B2B, números censurados
  '/oportunidades-reddit', // noindex, se comparte por enlace
  '/origen-del-trafico', // sobre el propio sitio, como /estadisticas-del-sitio
  '/paginas-mas-visitadas', // sobre el propio sitio, como /estadisticas-del-sitio
  '/preguntas-frecuentes', // sobre el propio sitio
  '/privacidad',
  '/publicidad',
  '/proyectos', // sobre el propio sitio: los cuatro sitios de la familia
  '/quienes-usan-cambio-uruguay', // sobre el propio sitio: quién usa sus datos
  '/ranking-usuarios-charruadevs', // nombra personas, noindex
  '/terminos',
  '/widget', // para embeber, noindex
]

/**
 * La deuda: páginas de lectura que todavía no entraron a ningún tema. **SÓLO PUEDE BAJAR.**
 *
 * 24 el 2026-09-28 (48 el mismo día, antes de esta tanda). Las ocho que salieron son el cluster de
 * tarjetas y pagos: el descuento de IVA, Totalnet, las comisiones de Mercado Pago, las tarjetas de
 * socio, los clubes de beneficios y la clonación de tarjetas entraron a "Bancos, tarjetas y pagos",
 * y las dos decisiones de compra —cuotas contra contado, y pagar todo con crédito— a "Deudas y
 * crédito", que es el tema donde ya viven `tarjeta-debito-vs-credito-uruguay` y
 * `cashback-millas-o-puntos-uruguay`.
 *
 * 24 → 19 el 2026-09-30. Las cinco que salieron no son un cluster sino lo contrario: son las
 * ÚNICAS cinco de las veinticuatro que no están dentro de una ventana de medición abierta de
 * `docs/seo/experiments.json`. Las otras diecinueve llevan una fila declarada entre el 16 y el 29
 * de septiembre, y `AGENTS.md` es explícito en que dos filas sobre las mismas rutas arruinan la
 * medición de las dos: entrar a un tema es un cambio pensado para mover tráfico, así que declara
 * su propia fila y le cambiaría el sujeto al experimento que ya está midiendo esa página. Entran
 * cuando su ventana cierre (la última, `/comparar-plataformas-dolar-uruguay`, el 2026-10-27).
 *
 * Las cinco fueron a donde ya vivía su vecina más cercana, no a un tema nuevo: la pizarra al lado
 * de `/dolar-hoy`, los feriados que se corren detrás de `/horas-extras-uruguay` (el tema ya lleva
 * la guía `feriados-en-uruguay-como-se-pagan`), el tope de efectivo detrás de
 * `/retirar-efectivo-uruguay` y la sala VIP al lado de `/cuanto-vale-una-milla-itau-uruguay`
 * —los dos beneficios de tarjeta que el sitio mide en plata—, y los tickets de mutualista entre
 * los otros gastos fijos del mes de "Finanzas personales" (supermercado, supergas, meal prep).
 *
 * 7 → 5 el 2026-10-26: las dos huérfanas de aduana entran a `importaciones-y-aduana-uruguay`.
 * Hoy hay cinco de las siete con la ruta libre de toda ventana de medición abierta
 * (`npm run seo_debt`: 6 libres entre las 71 de los cinco pozos, y cinco de esas seis son de este
 * pozo), así que por una vez la lista no la recortó el libro de cambios sino la decisión editorial.
 * Estas dos van juntas en UNA fila porque son UN hueco del mismo tema y no dos cambios: el hub
 * cubría la franquicia postal y la del viajero, y no cubría ni quién puede usar la primera ni qué
 * pasa con la plata en la mano en el mismo cruce.
 *
 * El tema es el suyo por la regla de siempre —a donde ya vive su vecina más cercana— y acá la
 * vecina es literal en los dos casos: `/importar-a-uruguay-siendo-extranjero` contesta quién puede
 * usar la franquicia que `/franquicia-aduana-uruguay` explica (el Decreto 50/026 exige documento
 * nacional uruguayo), y `/declarar-dinero-en-efectivo-uruguay` es el otro mostrador del cruce que
 * `/franquicia-viajero-uruguay` ya cubre de un lado. La primera es además la más huérfana de las
 * siete en proporción a su tamaño: 1.224 líneas y, fuera del menú, un solo enlace de contenido
 * entrante (`utils/aduanaFaq.ts`), contra los tres que ya recibe la de efectivo.
 *
 * De las otras tres libres de este pozo: `/cambiar-de-mutualista-uruguay` no entró porque el sitio
 * no tiene tema de salud y su vecindario natural —las fichas `/mutualista/<institucion>` nacidas el
 * 2026-10-25— está dentro de su propia ventana de medición abierta, así que elegirle un tema hoy es
 * elegirlo sin el dato que falta; `/tendencias-uruguay` y `/temas-de-dinero-reddit` son radares del
 * propio sitio y la decisión pendiente es si son páginas de lectura, no a qué tema van.
 *
 * 4 → 0 el 2026-10-28: el pozo queda pagado, y las cuatro entraron el mismo día porque las cuatro
 * están libres de toda ventana de medición abierta (`npm run seo_debt`: las únicas 4 libres de las
 * 65 de los cinco pozos son exactamente estas). Las dos decisiones que quedaban pendientes se
 * resolvieron, y las dos en el mismo sentido:
 *
 * - Los dos radares SÍ son páginas de lectura. Lo que mira el sitio no es el sitio: ninguna de las
 *   dos publica una cifra propia del tráfico de cambio-uruguay.com (eso es `/estadisticas-del-sitio`
 *   y `/paginas-mas-visitadas`, que por eso están arriba en `FUERA_DE_TEMA_POR_DISENO`); publican
 *   qué BUSCA y qué PREGUNTA el país sobre plata, que es materia del tema igual que `/noticias` o
 *   `/economia-uruguay`. Las dos van a `economia-y-mercado-uruguay`, y en el caso de
 *   `/temas-de-dinero-reddit` el tema no hubo que deducirlo: su propio botón de volver apunta a
 *   `/economia-uruguay`, que es una página del hub, y su etiqueta de OG ya dice «ECONOMÍA».
 * - `/cambiar-de-mutualista-uruguay` no necesitaba un tema de salud. La regla de siempre —a donde
 *   ya vive su vecina más cercana— alcanzaba: la mitad de la página es el tope de la devolución de
 *   FONASA, y `/devolucion-fonasa-uruguay` más la guía `me-quede-sin-trabajo-mutualista-fonasa-uruguay`
 *   viven las dos en `sueldo-trabajo-e-impuestos-uruguay`, porque el aporte que se devuelve sale
 *   del sueldo. Un tema nuevo para una sola página habría sido un hub de un miembro.
 *
 * `/comparar-plataformas-dolar-uruguay` era el único caso sin discusión y sólo esperaba la fecha:
 * su fila de septiembre cumplió 29 días el 2026-10-27.
 *
 * Para bajar este número: una entrada en `resources` del tema que corresponda
 * (`utils/guideHubs.ts`), con etiqueta y una línea de descripción, y regenerar el índice
 * (`npx vitest run tests/unit/temaIndex.test.ts -u`). El vínculo queda recíproco solo.
 *
 * Si CI falla acá, agregaste una página raíz de lectura sin tema: no hay número que subir, elegile
 * el tema donde ya vive su vecina más cercana (o declarala en `FUERA_DE_TEMA_POR_DISENO` si no es
 * una página de lectura, que es una afirmación y se escribe con su motivo).
 */
const DEUDA_SIN_TEMA = [
  // POZO PAGADO el 2026-10-28: ninguna página raíz de lectura queda fuera de todos los temas.
  //
  // Esa marca literal es la que `classes/revenueplan/debtFree.ts::parseStringList` busca para
  // distinguir «este pozo se terminó» de su propio modo de fallar, que es devolver `[]` cuando no
  // entiende la forma de la lista. Es el segundo pozo que la usa, después de `DEUDA_SIN_MIGAS` el
  // 27/10, y el comentario va DENTRO de la lista por lo mismo: el lector exige que el `]` abra su
  // propia línea y prettier colapsa cualquier array que entre en 100 columnas salvo los que llevan
  // un comentario.
]

/**
 * 18 → 17 el 2026-10-20: `/impuesto-temu-uruguay` entra a `importaciones-y-aduana-uruguay`, y es
 * la ÚNICA de las dieciocho que hoy está libre en los dos pozos a la vez —sin tema y sin enlace de
 * contexto—, así que las dos deudas de esa página se cierran en la misma corrida en vez de dejarla
 * medio arreglada. De las otras dos rutas libres del día, `/factura-de-ose-uruguay` sigue esperando
 * por lo que dice la nota de abajo (su racimo se libera el 21 y el 25/10) y la tercera no es de este
 * pozo.
 *
 * El tema es el suyo sin discusión: el hub ya lleva la GUÍA homónima del catálogo
 * (`guideSlugs: ['impuesto-temu-uruguay', …]`) y la página, que es la que calcula los cuatro casos,
 * no figuraba en ningún `resources`. Las etiquetas se separan a propósito —la guía explica, la
 * página calcula— porque son dos URLs sobre el mismo nombre popular.
 *
 * Y eso deja a la vista una deuda que este trinquete no mide y que hoy no se puede tocar: el
 * título de la guía («Impuesto Temu: qué es y cuánto pagás») y el de la página («Impuesto Temu:
 * cuánto pagás en Uruguay») se disputan la misma consulta. Re-angular la guía es un cambio de
 * snippet y su ruta está reservada hasta el 2026-11-05 por
 * `descripciones-de-las-guias-respuesta-primero-2`.
 */
/**
 * 19 → 18 el 2026-10-19: `/cuanto-me-tienen-que-pagar-uruguay` entra a
 * `sueldo-trabajo-e-impuestos-uruguay`, y es una de las DOS únicas de las diecinueve con la ruta
 * libre de toda ventana de medición abierta (`npm run seo_debt`: 4 libres entre las 57 de los tres
 * trinquetes con lista, y de esas cuatro sólo dos son de este pozo).
 *
 * El tema no se eligió por afinidad temática sino por la misma regla que las cinco del 30/9 —a
 * donde ya vivía su vecina más cercana—, y acá la vecina es literal: el hub ya lleva la guía
 * `salario-minimo-uruguay-cuanto-es`, o sea publica el SMN y nunca decía que el SMN NO es el
 * mínimo de quien lo lee. Esta página es la que contesta eso (el mínimo exigible es el laudo del
 * grupo, subgrupo y categoría del Consejo de Salarios), así que el hueco que tapa está dentro del
 * tema, no al lado.
 *
 * La otra libre, `/factura-de-ose-uruguay`, NO entró, y no por falta de tiempo: su propio
 * encabezado declara que sus dos hermanas son `/factura-de-ute-uruguay` y
 * `/que-pasa-si-no-pago-antel` —«los tres servicios del hogar con la misma gramática»—, las dos
 * también en esta lista y reservadas hasta el 21 y el 25/10. Entrar sola partiría el racimo en dos
 * filas del libro de cambios medidas por separado, que es lo contrario de lo que hicieron las
 * tandas de septiembre.
 *
 * Sólo puede bajar: subirlo es publicar una página huérfana.
 */
/**
 * 16 → 14 el 2026-10-22: las DOS rutas de este pozo que hoy están libres de toda ventana de medición
 * abierta y que además no son de un racimo. Las otras dos libres siguen siendo
 * `/factura-de-ose-uruguay` y `/que-pasa-si-no-pago-antel`, y siguen esperando por lo que dice la
 * nota de más abajo: su tercera hermana, `/factura-de-ute-uruguay`, se libera el 25/10 y entrar antes
 * partiría el racimo de «los tres servicios del hogar con la misma gramática» en filas del libro de
 * cambios medidas por separado.
 *
 * `/cuanto-sale-la-partida-de-nacimiento-uruguay` entra a `tramites-y-documentos-uruguay` por la
 * regla de siempre —a donde ya vive su vecina más cercana—, y acá la vecindad es casi literal: el hub
 * ya publica «Cuánto sale la cédula» y «Cuánto sale el pasaporte», los otros dos documentos que se
 * piden en la misma ventanilla de Identificación Civil, y le faltaba el tercero.
 *
 * `/garantia-de-alquiler-uruguay` entra a `alquiler-y-vivienda-uruguay`, que es el tema que la nota
 * del 21/10 ya le había adjudicado dejándole pendiente «mirarla junto con las otras páginas de
 * garantía antes de elegirle el `resources`». Mirado: el hub lleva la GUÍA homónima del catálogo
 * (`garantias-de-alquiler-uruguay`, en plural) y además `alquilar-sin-garantia-uruguay` y
 * `deposito-de-alquiler-uruguay`, o sea que lo que explica la garantía ya estaba y lo que faltaba es
 * lo único que ninguna de las tres hace: el precio. Es la misma separación que esta lista declaró
 * para `/impuesto-temu-uruguay` el 20/10 —la guía explica, la página calcula— y por eso la etiqueta
 * dice «Cuánto cuesta la garantía» y no repite el nombre de la guía: son dos URLs sobre el mismo
 * nombre y no se las manda a disputar la misma consulta.
 *
 * 17 → 16 el 2026-10-21: `/cambios-de-precio-uruguay` entra a `economia-y-mercado-uruguay`, y es
 * una de las CUATRO rutas de este pozo que hoy están libres de toda ventana de medición abierta
 * (`npm run seo_debt`). De esas cuatro es la única que además está libre en el pozo de al lado —sin
 * enlace de contexto—, así que sus dos deudas se cierran en la misma corrida en vez de dejarla medio
 * arreglada, que es el criterio que esta lista ya aplicó el 2026-10-20 con `/impuesto-temu-uruguay`.
 *
 * Las otras tres no entraron por lo que ya dice la nota de abajo: `/factura-de-ose-uruguay` y
 * `/que-pasa-si-no-pago-antel` son dos de los «tres servicios del hogar con la misma gramática» y la
 * tercera hermana, `/factura-de-ute-uruguay`, sigue reservada hasta el 25/10, así que entrar ahora
 * partiría el racimo en filas del libro de cambios medidas por separado; y `/garantia-de-alquiler-uruguay`
 * no es de este racimo pero tampoco es una página sola: su tema natural es el de alquiler, donde
 * conviene mirarla junto con las otras páginas de garantía antes de elegirle el `resources`.
 *
 * El tema no se eligió por afinidad amplia sino por la regla de siempre —a donde ya vivía su vecina
 * más cercana—: el hub ya lista las tres páginas `/evolucion-precio-*`, que miden el NIVEL de cada
 * cohorte, y ésta es la que mide el mismo movimiento aviso por aviso. Es el vecino que le faltaba a
 * esas tres, no una página nueva en un tema ajeno.
 */
/**
 * 14 → 13 el 2026-10-23: `/apostillar-un-documento-uruguay` entra a `tramites-y-documentos-uruguay`.
 * `npm run seo_debt` imprimió 7 rutas libres entre las 85 de los cinco pozos, cinco de ellas de
 * este pozo, y ésta es una de las DOS que además está libre en el de al lado —sin enlace de
 * contexto—, así que sus dos deudas se cierran en la misma corrida en vez de dejarla medio
 * arreglada, que es el criterio que esta lista aplica desde `/impuesto-temu-uruguay` el 20/10.
 *
 * De esas dos se eligió ésta y no `/grabacion-sin-consentimiento-uruguay` por el ORIGEN, que es lo
 * que decide cuando el destino está libre: las dos únicas páginas del sitio que hablan de grabar
 * —`/denunciar-ruidos-molestos-uruguay` y `/derechos-consumidor-compras-online`— están reservadas
 * hasta el 17/11 y el 24/10, y además ninguna de las dos plantea el problema de esa página (grabar
 * el ruido como prueba no es que te hayan grabado a vos), así que el enlace sería relleno.
 *
 * El tema es el de siempre —a donde ya vive su vecina más cercana— y acá la vecina es el paso
 * siguiente: el hub ya publica los cuatro documentos que se apostillan (antecedentes judiciales,
 * cédula, pasaporte y la partida de nacimiento que entró el 22/10) y ninguno decía qué se hace
 * cuando el papel tiene que valer afuera. El encabezado de `utils/apostille.ts` describe el mismo
 * hueco al revés: hasta que nació esa página, la única mención del arancel en todo el sitio era
 * una línea del FAQ de la partida.
 *
 * Las otras tres libres de este pozo no entraron: `/factura-de-ose-uruguay` y
 * `/que-pasa-si-no-pago-antel` siguen esperando a su tercera hermana `/factura-de-ute-uruguay`
 * (reservada hasta el 25/10) por lo que dice la nota del 19/10 sobre el racimo, y
 * `/temas-de-dinero-reddit` es una página sobre lo que se pregunta en Reddit, no sobre un tema del
 * sitio: elegirle un hub pide mirarla junto con `/estadisticas-reddit`, que está declarada fuera de
 * tema por diseño.
 */
/**
 * 10 → 7 el 2026-10-25: el racimo de los servicios del hogar entero, que es la única entrada de
 * esta lista que estaba AGENDADA. Cinco corridas seguidas —el 19, 20, 21, 22, 23 y 24/10— lo
 * dejaron pasar escribiendo la misma razón y la misma fecha: `/factura-de-ose-uruguay` y
 * `/que-pasa-si-no-pago-antel` estaban libres, pero su tercera hermana `/factura-de-ute-uruguay`
 * seguía reservada «hasta el 25/10» y entrar sin ella habría partido el racimo en filas del libro
 * de cambios medidas por separado. Hoy `npm run seo_debt` la da libre junto con las otras dos, así
 * que las tres entran en la misma fila y por fin se mide el racimo y no sus pedazos.
 *
 * Son un racimo porque ellas mismas lo declaran: el encabezado `OWN-WORLD` de
 * `/factura-de-ose-uruguay` nombra a las otras dos —«los tres servicios del hogar con la misma
 * gramática»— y su sección «Las otras dos facturas del hogar» las enlaza. Eso es justamente lo
 * que hacía caro el agujero: las tres se enlazaban ENTRE ELLAS y ninguna figuraba en ningún
 * `resources`, o sea tres páginas del tramo `contenido` (las tres ya valuadas así en
 * `classes/revenueplan/value.ts`, 8× el promedio del sitio) formando una isla a la que el bloque
 * «Más sobre este tema» no llega desde ninguna página del sitio. Un racimo cerrado sobre sí mismo
 * no se arregla solo: cuantas más puertas tiene hacia adentro, menos se nota que no tiene ninguna
 * desde afuera.
 *
 * Las tres al MISMO tema, `finanzas-personales-y-jubilacion-uruguay`, por la regla de siempre —a
 * donde ya vive su vecina más cercana—: el hub ya publicaba todo gasto recurrente del hogar —la
 * guía `precio-supergas-garrafa-uruguay`, `/precios-de-supermercado-uruguay`,
 * `/tickets-mutualistas-uruguay`, `/meal-prep-uruguay`— y además las tres páginas que reparten un
 * sueldo entre esos gastos (`/plan-de-vida-uruguay`, `/vivir-con-25000-pesos-uruguay`,
 * `/vivir-con-el-salario-minimo-uruguay`), y le faltaban exactamente los tres gastos que llegan
 * como FACTURA. No fueron a `alquiler-y-vivienda-uruguay`, que es el otro candidato y tiene
 * `/cortes-de-luz-por-barrio-uruguay`: ese hub trata la operación de alquilar —garantía, depósito,
 * rescisión, desalojo, portales— y los cortes por barrio están ahí como señal para elegir dónde
 * vivir, no como una factura. Estas tres las lee igual quien alquila y quien es propietario.
 *
 * Sólo puede bajar: subirlo es publicar una página huérfana.
 */
/**
 * 13 → 11 el 2026-10-24: `/accidente-de-trabajo-uruguay` y `/trabajo-para-menores-de-edad-uruguay`
 * entran a `sueldo-trabajo-e-impuestos-uruguay`. Son DOS de las siete rutas de este pozo libres hoy
 * de toda ventana de medición abierta, y las dos únicas que además no arrastran la salvedad que las
 * otras cinco arrastran: tres son el racimo de los servicios del hogar que todavía espera a
 * `/factura-de-ute-uruguay` (se libera el 25/10), `/temas-de-dinero-reddit` sigue pendiente de
 * mirarse junto con `/estadisticas-reddit` por lo que dice la nota del 23/10, y
 * `/grabacion-sin-consentimiento-uruguay` no tiene hoy una página que la necesite en prosa, que es
 * la condición del pozo de al lado.
 *
 * Entran JUNTAS y al mismo tema porque son el mismo tema: el hub ya publica `/seguro-de-paro-uruguay`,
 * `/indemnizacion-por-despido-uruguay`, `/denunciar-trabajo-en-negro-uruguay` y la guía
 * `me-certifique-subsidio-por-enfermedad-uruguay`, o sea todo lo que pasa cuando el trabajo se
 * interrumpe, y le faltaban las dos puntas: la del accidente (el BSE, que es por dónde se cobra esa
 * interrupción) y la del que recién entra al mercado. Ninguna de las dos estaba en ningún
 * `resources`, así que el bloque «Más sobre este tema» no las enlazaba desde ninguna página.
 *
 * Sólo puede bajar: subirlo es publicar una página huérfana.
 */
/**
 * 11 → 10 el 2026-10-24 (segunda corrida del día): `/grabacion-sin-consentimiento-uruguay` entra a
 * `derechos-y-reclamos-uruguay`. La nota de arriba, de esta misma mañana, la había dejado afuera
 * diciendo que «no tiene hoy una página que la necesite en prosa, que es la condición del pozo de
 * al lado», y la del 23/10 explicaba por qué: las dos únicas páginas del sitio que hablan de GRABAR
 * están reservadas y además ninguna plantea su problema.
 *
 * Las dos notas buscaban el origen por el tema del texto —quién habla de grabar— y por eso no
 * miraban el único candidato que importaba: la página a la que ESTA página ya enlaza. El chip
 * «¿A quién le reclamo?» de su bloque «Seguí leyendo» apunta a `/a-quien-le-reclamo-uruguay`, de
 * ida sola, que es exactamente el caso de `/pension-alimenticia-uruguay` (13/10),
 * `/donde-conseguir-monedas-uruguay` (18/10) y `/cambios-de-precio-uruguay` (21/10). Esa ruta no
 * tiene ninguna fila en el libro de cambios —ya fue el origen libre del enlace del 21/10 a
 * `/compensacion-por-corte-de-luz-uruguay`—, así que las dos deudas de esta página se cierran en la
 * misma corrida.
 *
 * El tema es el de siempre —a donde ya vive su vecina más cercana—: el hub ya publica
 * `/a-quien-le-reclamo-uruguay`, `/defensa-al-consumidor-uruguay`, `/estafas-uruguay` y
 * `/denunciar-ruidos-molestos-uruguay`, o sea el mapa de ventanillas y los conflictos que no son de
 * consumo, y le faltaba el único de esa familia donde del otro lado no hay una empresa.
 *
 * Sólo puede bajar: subirlo es publicar una página huérfana.
 */
/**
 * 5 → 4 el 2026-10-27: `/prestamo-hipotecario-uruguay` entra a `comprar-vivienda-uruguay`. Su fila
 * `prestamo-hipotecario` es del 2026-09-28, así que hoy cumple 29 días y sale de la ventana que
 * `experiments_overlap.test.ts` protege (el solape es `|Δfecha| ≤ 28`): es la única de las cinco
 * que se libera hoy, y la única libre que además tiene un tema evidente. De las otras tres libres,
 * las tres siguen esperando por lo que la nota del 26/10 ya razonó —`/cambiar-de-mutualista-uruguay`
 * por falta de un tema de salud, y los dos radares del propio sitio porque la decisión pendiente es
 * si son páginas de lectura—, y `/comparar-plataformas-dolar-uruguay` se libera mañana.
 *
 * El tema es el suyo sin discusión y por una vez no hay que deducirlo del vecindario: el `seoTitle`
 * del hub ES el nombre de la página («Comprar vivienda en Uruguay: crédito hipotecario, BHU y
 * escrituración») y el hub ya lleva la guía `credito-hipotecario-uruguay`, que explica el crédito,
 * más `bhu-como-funciona`. Lo único que no hacía ninguna de las dos es lo que esta página contesta:
 * en qué MONEDA queda la cuota (UI o UR, nunca dólares). De ahí la etiqueta, que no repite el
 * nombre de la guía — misma separación que esta lista ya declaró para `/impuesto-temu-uruguay` y
 * para `/garantia-de-alquiler-uruguay`: dos URLs sobre el mismo nombre no se mandan a disputar la
 * misma consulta.
 *
 * Y el presupuesto baja de 10 a 4, o sea hasta la deuda real. Los 10 venían de cuando la lista no
 * existía y el trinquete era sólo un número; con la lista declarada, seis de holgura no son margen
 * inofensivo: absorben seis páginas nuevas publicadas huérfanas sin que nada se ponga rojo, que es
 * el único accidente que este archivo existe para atajar. Es el mismo argumento que `seoContract`
 * escribió al bajar `canonical` de 23 a 0.
 *
 * Y de 4 a 0 el 2026-10-28, con la lista vacía: el trinquete pasó de contar deuda a ser un
 * contrato. No queda número que subir.
 */
const DEUDA_MAXIMA = 0

describe('ninguna página de lectura queda fuera de todos los temas', () => {
  const sinTema = rootRoutes.filter(route => temasDeRuta(route).length === 0)

  it('las páginas sin tema son exactamente las declaradas', () => {
    expect(sinTema).toEqual([...FUERA_DE_TEMA_POR_DISENO, ...DEUDA_SIN_TEMA].sort())
  })

  it(`la deuda no pasa de ${DEUDA_MAXIMA} páginas, y sólo puede bajar`, () => {
    expect(DEUDA_SIN_TEMA.length).toBeLessThanOrEqual(DEUDA_MAXIMA)
  })

  // Una ruta renombrada deja su entrada vieja acá y el conteo sigue "verde" contra una página que
  // ya no existe: la lista tiene que hablar de páginas reales.
  it('ninguna de las dos listas nombra una página que no existe', () => {
    const existen = new Set(rootRoutes)
    for (const route of [...FUERA_DE_TEMA_POR_DISENO, ...DEUDA_SIN_TEMA])
      expect(existen.has(route), route).toBe(true)
  })

  it('una página no puede estar en las dos listas', () => {
    const porDiseno = new Set(FUERA_DE_TEMA_POR_DISENO)
    expect(DEUDA_SIN_TEMA.filter(route => porDiseno.has(route))).toEqual([])
  })
})

/**
 * Lo mismo, para las GUÍAS, que es el agujero que dejaba el recorte de arriba.
 *
 * El comentario de cabecera justifica mirar sólo `pages/*.vue` diciendo que las familias
 * programáticas «no son páginas de lectura de un tema y su enlazado lo resuelven la barra de la
 * familia y el bloque directorio ↔ análisis». Para `/alquileres/[key]` o `/precio/[slug]` es
 * cierto; para `pages/guias/[slug].vue` es falso en las dos mitades. Las 146 guías SÍ son páginas
 * de lectura de un tema —123 de ellas ya están en uno— y NO tienen barra de familia ni bloque de
 * análisis: el único enlazado recíproco que les toca es el del tema. Así que el trinquete de
 * arriba cuenta 193 rutas raíz y deja 146 páginas del tramo `contenido` —el que rinde 8× el
 * promedio del sitio, `classes/revenueplan/value.ts`— donde una guía nueva podía nacer huérfana
 * sin poner nada en rojo.
 *
 * Medido el 2026-10-12: **23 de las 146 fuera de todo tema**, y son un solo racimo —dólar, cambio
 * de monedas, casas de cambio—, o sea justo el tema del que nació el sitio. Una guía sin tema no
 * es una guía con menos enlaces: `temaVecinosParaRuta` devuelve `[]`, así que no recibe NINGUNO
 * del bloque, y el hub de su tema tampoco la lista. `/guias/glosario-terminos-cambiarios` pasó de
 * 0 a 28 enlaces de contexto con una línea.
 *
 * 23 → 22 el 2026-10-12, y la que salió es la ÚNICA de las 23 con la ruta libre: las otras 22
 * llevan una fila abierta de `docs/seo/experiments.json` (de la del 14/10 a la del 5/11, casi
 * todas de las tandas de título y descripción de octubre), y entrar a un tema es un cambio
 * pensado para mover tráfico, así que declara su propia fila y le cambiaría el sujeto al
 * experimento que ya está midiendo esa página. Es la misma reserva que este archivo ya aplicó el
 * 2026-09-30 a diecinueve rutas raíz y que `seoDescriptionBudget.test.ts` aplica a
 * `/fecha-de-cobro-bps-uruguay`. Entran cuando su ventana cierre.
 *
 * Y entrar al tema NO le cambia el bloque a ninguna otra página, que es lo que hace que la tanda
 * se pueda partir de a una sin contaminar nada: `temaVecinosParaRuta` arma sus enlaces con
 * `hub.resources` y `hub.terms`, nunca con `hub.guides`, así que sumar un slug a `guideSlugs`
 * sólo agrega la pertenencia de esa guía y una tarjeta en la página del tema. Medido antes y
 * después sobre las 146 guías más `/temas`, `/glosario`, `/dolar-hoy`, `/pizarra` y
 * `/casas-de-cambio`: cambió una sola ruta.
 *
 * Para bajar este número: el slug en `guideSlugs` del tema que corresponda
 * (`utils/guideHubs.ts`) y regenerar el índice
 * (`npx vitest run tests/unit/temaIndex.test.ts -u`). El vínculo queda recíproco solo.
 */
const GUIAS_SIN_TEMA = [
  // Comentario adentro a propósito: `parseStringList` exige que el cierre abra su propia línea.
  'propinas-en-uruguay',
]

/**
 * Sigue en 22 el 2026-10-15, y esta vez no por la reserva de la ventana.
 *
 * `propinas-en-uruguay` era la única de las 22 con la ventana cerrada (la fila
 * `titulos-que-responden` cerró el 14/10), así que era la candidata del día. No entró, y la razón
 * es la misma regla que el presupuesto de migas de `seoContract.test.ts` escribe para el rastro
 * corto: **un padre inventado es peor que ninguno**. De los 16 temas no hay uno sobre cuánto cuesta
 * un servicio en la vida diaria; los dos que podrían recibirla la desubican, cada uno a su manera.
 * `dolar-y-casas-de-cambio-uruguay` es la mecánica de la pizarra (leer una cotización, BILLETE
 * contra CABLE, qué casa paga mejor) y `economia-y-mercado-uruguay` está armado de macro (por qué
 * sube el dólar, inflación, UI/UR/BPC) aunque sus recursos sean de precios. Quien llega
 * preguntando cuánto dejar en un restorán no recibiría de ninguno de los dos un vecino que le
 * contestara algo, y la tarjeta quedaría en la página de un tema que la guía no trata.
 *
 * Lo que SÍ se le arregló hoy es el otro lado de su snippet, que no depende de ningún tema: la
 * descripción pasó de 156 a 151 caracteres y de abrir por la etiqueta a abrir por el 10 %
 * (`guideSnippetBudget.test.ts`, 24 → 22). El tema queda pendiente de que exista uno donde entre
 * sin mentirle al lector, o de que alguien mida que uno de los dos de arriba sí la ayuda.
 *
 * Sigue sin tema el 2026-11-26, por esta misma razón y mirando el hub de nuevo: desde el 15/10
 * `dolar-y-casas-de-cambio-uruguay` ganó el racimo del viajero con efectivo
 * (`moneda-de-uruguay`, `pagar-en-dolares-o-pesos-uruguay`, `dolares-para-viajar`,
 * `billetes-y-monedas-de-uruguay`, `cambiar-dolares-aeropuerto-carrasco`), así que la descripción
 * de ese día —«es la mecánica de la pizarra»— ya no lo retrata. Y la objeción NO se movió, porque
 * no era sobre las guías hermanas: el bloque se arma con `hub.resources` y `hub.terms`, nunca con
 * `hub.guides`, y esos dos registros siguen siendo cotización, spread y casas de cambio. Quien
 * pregunta cuánto dejar en un restorán recibiría un bloque de precios del dólar, que es el relleno
 * que esta nota viene rechazando.
 *
 * Lo que sí era deuda y nadie había mirado es que la guía no recibía UN SOLO enlace de contexto:
 * su única mención en `pages/`, `components/` y `utils/` era su propia ficha de `utils/guides.ts`,
 * o sea que sin tema Y sin enlace su única puerta de entrada interna era la lista de `/guias`.
 * Ahora la enlaza `/herramientas/calculadora-propinas` desde la frase que ya nombraba el
 * «cubierto» (fila `propinas-guia-recibe-su-enlace-de-contexto` del libro de cambios, que reserva
 * la ruta hasta el 2026-12-25; el enlace lo ancla `enlacePropinasGuia.test.ts`).
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 */
/**
 * 22 → 21 el 2026-10-21: `ui-ur-bpc-diferencias` entra a `economia-y-mercado-uruguay`, y es la única
 * de las 22 con la ruta libre hoy (las otras 21 llevan fila abierta, de la del 29/10 a la del 13/11).
 *
 * El tema es el suyo sin inventar ningún padre, que es la regla que la nota de arriba dejó escrita el
 * 15/10 al NO mover `propinas-en-uruguay`: el `intro` de este hub ya anuncia «los indicadores que
 * mueven todo (UI, UR, BPC)», su `resources` ya lleva `/indicadores` y el conversor de UI, y entre sus
 * guías ya estaba `unidad-indexada-explicada`. Esta guía es la que compara las tres, así que el hueco
 * que tapa está adentro del tema y no al lado.
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 */
/**
 * 21 → 19 el 2026-11-01: `comprar-dolares-online-uruguay` y `billetes-y-monedas-de-uruguay` entran a
 * `dolar-y-casas-de-cambio-uruguay`, y son las DOS únicas de las 21 con la ruta libre hoy
 * (`npm run seo_debt`: 3 libres entre las 28 de los cinco pozos, y la tercera no es de este pozo;
 * las otras 19 llevan fila abierta, de la del 2026-11-02 a la del 2026-11-30).
 *
 * Ninguna de las dos inventa un padre, que es la regla que la nota del 15/10 dejó escrita al NO
 * mover `propinas-en-uruguay`. La de online es la más literal de todo el racimo: el hub ya lleva
 * `dolar-ebrou` y `dolar-transferencia` entre sus `terms` y la guía `billete-cable-transferencia`
 * entre las suyas, o sea que el tema ya explicaba la cotización por transferencia y nunca decía
 * dónde se opera. La de billetes y monedas entra al lado de `/donde-conseguir-monedas-uruguay`, que
 * ya es `resources` de este hub, y del término `peso-uruguayo`, que ya es uno de sus `terms`: sus
 * tres `related` escritos a mano apuntan justamente ahí (`/glosario/peso-uruguayo` y
 * `/cotizacion/dolar`).
 *
 * Y la de online es además la peor huérfana de las 21, porque le faltaban las DOS mitades a la vez:
 * `guideNextSteps` (`utils/guideReading.ts`) arma «seguí leyendo» con `guide.related`, después con
 * los `links` de las secciones y recién después con los `resources` del hub, y esta guía no tiene
 * ninguna de las tres cosas — sin tema, su página terminaba sin un solo enlace de salida. Entrar al
 * tema le da el bloque de vecinos Y los tres próximos pasos de un saque.
 *
 * 19 → 18 el 2026-11-02: `documentos-para-cambiar-dolares-uruguay` entra a
 * `dolar-y-casas-de-cambio-uruguay`, y era la ÚNICA de las diecinueve con la ruta libre de toda
 * ventana de medición abierta (`npm run seo_debt`: 3 de 26 libres, y de esas tres sólo ésta es una
 * guía). Las otras dieciocho siguen reservadas, la primera hasta el 2026-11-03.
 *
 * El tema NO es inventado, que es la regla que dejó a `propinas-en-uruguay` afuera dos veces: el
 * hub ya reúne la mecánica de ir al mostrador —`comprar-dolares-mejor-precio`,
 * `casas-de-cambio-vs-bancos`, `evitar-comisiones-cambio`— y esta guía contesta qué hay que llevar
 * a ese mismo mostrador (sin documento por debajo del orden de USD 3.000 diarios, cédula o
 * pasaporte por encima, declaración en aduana desde USD 10.000). Quien está comparando dónde
 * cambiar la necesita antes de salir de casa, y sus vecinos del bloque le contestan algo.
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 */
/**
 * 18 → 17 el 2026-11-03: `cambiar-dolares-aeropuerto-carrasco`, que era la ÚNICA de las dieciocho
 * con la ruta libre de toda ventana de medición abierta (`npm run seo_debt`: 1 de 24 libres, y es
 * ésta). Las otras diecisiete siguen reservadas, la primera hasta el 2026-11-04.
 *
 * El tema no es inventado, que es la regla que dejó a `propinas-en-uruguay` afuera dos veces:
 * `dolar-y-casas-de-cambio-uruguay` ya reúne dónde conseguir el mejor precio
 * (`comprar-dolares-mejor-precio`, `casas-de-cambio-vs-bancos`, `evitar-comisiones-cambio`) y esta
 * guía contesta esa misma pregunta en el punto de llegada: en Carrasco la cotización suele ser peor
 * que en el centro, así que conviene cambiar sólo lo justo para el traslado. Su propio cuerpo manda
 * a una casa de cambio del centro, que es lo que los vecinos del bloque le contestan.
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 */
/**
 * 17 → 14 el 2026-11-04: `moneda-de-uruguay`, `pagar-en-dolares-o-pesos-uruguay` y
 * `dolares-para-viajar` entran a `dolar-y-casas-de-cambio-uruguay`, y son las TRES únicas de las
 * diecisiete con la ruta libre de toda ventana de medición abierta (`npm run seo_debt`: 3 libres de
 * 26, y las tres son de este pozo). Las otras catorce siguen reservadas, la primera hasta el
 * 2026-11-05.
 *
 * Ninguna de las tres inventa un padre, que es la regla que dejó a `propinas-en-uruguay` afuera dos
 * veces, y las tres caen del mismo lado de la línea por el mismo motivo: su consejo operativo ES la
 * tesis del hub —cambiar en una casa de cambio comparando dónde dan más— y no un tema de al lado.
 *
 * - `moneda-de-uruguay` es la más literal de las tres: el término `peso-uruguayo` ya es uno de los
 *   `terms` del hub, `billetes-y-monedas-de-uruguay` ya es una de sus guías (entró el 2026-11-01) y
 *   `/donde-conseguir-monedas-uruguay` ya es uno de sus `resources`. Sus CUATRO `related` escritos a
 *   mano caen todos adentro de este tema —`/glosario/peso-uruguayo`,
 *   `/guias/billetes-y-monedas-de-uruguay` y `/cotizacion/dolar` ya eran miembros, y el cuarto es
 *   `pagar-en-dolares-o-pesos-uruguay`, que entra hoy con ella—, o sea que el vínculo que el bloque
 *   le da es el que la guía ya declaraba a mano. Y su sección «En Uruguay no hay dólar blue» cae al
 *   lado del término `dolar-blue` y del recurso `/dolar-blue-hoy`, que el hub ya lleva.
 * - `pagar-en-dolares-o-pesos-uruguay` contesta, del lado del mostrador del comercio, la misma
 *   pregunta que `evitar-comisiones-cambio` y `cambiar-dolares-aeropuerto-carrasco` contestan del
 *   lado de la casa de cambio: el comercio turístico aplica su propio tipo de cambio y conviene
 *   cambiar el efectivo donde paguen mejor. Quien llega preguntando si puede pagar en dólares
 *   recibe del bloque exactamente el vecino que necesita.
 * - `dolares-para-viajar` es la peor huérfana de las diecisiete, por el motivo que el 2026-11-01
 *   hacía peor a la de online: no tiene `related` ni `links` de sección, así que
 *   `guideNextSteps` (`utils/guideReading.ts`) no tenía ninguna de sus tres fuentes y la página
 *   terminaba sin UN SOLO enlace de salida. El hub ya lleva `/llevar-dolares-o-reales-a-brasil`
 *   entre sus `resources` y la guía del aeropuerto entre las suyas, que es el consejo que esta guía
 *   da en su tercera sección («el peor lugar para cambiar suele ser el aeropuerto»).
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 */
/**
 * 14 → 13 el 2026-11-05: `euros-reales-donde-cambiar` entra a `dolar-y-casas-de-cambio-uruguay`, y
 * era la ÚNICA de las catorce con la ruta libre de toda ventana de medición abierta
 * (`npm run seo_debt`: 1 libre de 23, y es ésta). Las otras trece siguen reservadas, la primera
 * hasta el 2026-11-06.
 *
 * Acá no hay que argumentar que el padre no es inventado, que es la regla que dejó a
 * `propinas-en-uruguay` afuera dos veces: **el `intro` del hub ya la nombra**. Dice, textual, «si
 * querés comprar o vender dólares, euros o reales sin dejar plata en el camino, empezá por acá», y
 * su recurso `/pizarra` se describe como «Dólar, euro, real y peso argentino». O sea que el tema
 * venía prometiendo el euro y el real desde su primera línea y la única guía del catálogo que los
 * explica no era miembro — el hueco estaba adentro del tema, no al lado, igual que con
 * `ui-ur-bpc-diferencias` el 2026-10-21.
 *
 * Y era de las peores huérfanas por la razón del 2026-11-01 y del 2026-11-04: sin `related` ni
 * `links` de sección, `guideNextSteps` (`utils/guideReading.ts`) no tenía ninguna de sus tres
 * fuentes y la página cerraba sin un solo enlace de salida, con las cuatro secciones diciéndole al
 * lector que compare. Hoy la última sección enlaza `/cotizacion/euro` y `/cotizacion/real` donde la
 * prosa lo pide, y `related` agrega la pizarra.
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 */
/**
 * 13 → 11 el 2026-11-06: `cambiar-pesos-argentinos-uruguay` y `ahorrar-en-dolares-o-pesos`, que son
 * las DOS únicas de las trece con la ruta libre de toda ventana de medición abierta
 * (`npm run seo_debt`: 2 libres de 22, y las dos son de este pozo). Las otras once siguen
 * reservadas, la primera hasta el 2026-11-07.
 *
 * Van a temas DISTINTOS y por eso declaran dos filas del libro de cambios y no una: no son un hueco
 * del mismo hub, como sí lo eran las tres guías de viaje del 2026-11-04.
 *
 * Y ninguna de las dos inventa un padre, que es la regla que dejó a `propinas-en-uruguay` afuera dos
 * veces:
 *
 * - `cambiar-pesos-argentinos-uruguay` → `dolar-y-casas-de-cambio-uruguay`, y acá no hay que
 *   argumentar nada: `peso-argentino` ya es uno de los `terms` del hub, su recurso `/pizarra` se
 *   describe textual como «Dólar, euro, real y peso argentino», `/dolar-blue-hoy` ya es otro de sus
 *   recursos y `/cotizaciones-de-la-region` abre por Argentina. O sea que el tema venía nombrando
 *   esta moneda en tres lugares y la única guía del catálogo que explica cómo cambiarla no era
 *   miembro — el mismo hueco adentro del tema que `euros-reales-donde-cambiar` el 2026-11-05.
 * - `ahorrar-en-dolares-o-pesos` → `ahorrar-e-invertir-uruguay`, cuyo `intro` ya promete «la
 *   decisión de ahorrar en dólares» y cuyos recursos son los TRES datos que esta guía le pide mirar
 *   al lector sin enlazar ninguno: la tasa del plazo fijo (`/herramientas/calculadora-plazo-fijo`),
 *   la inflación y la UI (`/indicadores`) y dónde se opera (`/inversiones-uruguay`). El hub ya lleva
 *   `conviene-ahorrar-en-dolares-uruguay`, que contesta «¿conviene?»; ésta contesta «¿en qué moneda,
 *   según en qué vas a gastar?», que es la separación que esta lista declaró para
 *   `/impuesto-temu-uruguay` el 20/10 y por eso las etiquetas no se repiten.
 *
 * Las dos eran además de las peores huérfanas por la razón del 2026-11-01, del 04 y del 05: sin
 * `related` ni `links` de sección, `guideNextSteps` (`utils/guideReading.ts`) no tenía ninguna de
 * sus tres fuentes y las dos páginas cerraban sin UN SOLO enlace de salida, con la última sección de
 * cada una diciéndole al lector que compare. Hoy cada una enlaza donde su prosa lo pide —la del peso
 * argentino `/cotizacion/peso-argentino`, la del ahorro la calculadora de plazo fijo, los
 * indicadores, la guía de la UI y `/comparar`— y `related` agrega la pizarra y dónde invertir.
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 */
/**
 * 11 → 8 el 2026-11-29: `horarios-casas-de-cambio-uruguay`,
 * `dolares-deteriorados-billetes-rechazados-uruguay` y `cambiar-monedas-poco-comunes-uruguay`
 * entran a `dolar-y-casas-de-cambio-uruguay`, y son las TRES únicas de las once con la ruta libre
 * de toda ventana de medición abierta (`npm run seo_debt`: 20 libres de 28, y de esas ocho son de
 * este pozo; las otras cinco de este pozo —`criptomonedas-regulacion-impuestos-uruguay` y
 * `tipo-de-cambio-fiscal-dgi-uruguay` hasta el 2026-11-30, `propinas-en-uruguay` hasta el
 * 2026-12-25— siguen reservadas, y `dolar-cripto-usdt-uruguay`, `precio-del-oro-en-uruguay`,
 * `devolucion-iva-turistas-uruguay`, `cajeros-automaticos-uruguay-turistas` y
 * `proyeccion-dolar-uruguay-se-puede-predecir` quedan por el motivo de abajo).
 *
 * Van las tres al MISMO tema, así que declaran UNA fila del libro de cambios y no tres, igual que
 * las tres guías de viaje del 2026-11-04 y al contrario del par del 2026-11-06, que iba a temas
 * distintos.
 *
 * Ninguna inventa un padre, que es la regla que dejó a `propinas-en-uruguay` afuera dos veces, y
 * en los tres casos el hueco está ADENTRO del tema y no al lado:
 *
 * - `horarios-casas-de-cambio-uruguay` es la más literal del repo entero: el hub ya lleva
 *   `/casas-de-cambio-abiertas-fin-de-semana` entre sus `resources`, descrito textual como «qué
 *   casas de cambio atienden sábado y domingo», o sea la misma pregunta que esta guía contesta para
 *   los siete días. Y sus tres `related` escritos a mano caen todos adentro del tema:
 *   `/sucursales` (el mapa de sucursales ya es recurso), `/cotizacion/dolar` y
 *   `/guias/cambiar-dolares-aeropuerto-carrasco`, que es miembro desde el 2026-11-03 y es
 *   exactamente lo que dice su tercera sección («para cambiar fuera del horario comercial,
 *   aeropuerto y terminales»). Entra al lado de `documentos-para-cambiar-dolares-uruguay`, que
 *   contesta qué llevar al mostrador: ésta contesta cuándo está abierto.
 * - `dolares-deteriorados-billetes-rechazados-uruguay` entra pegada a
 *   `billete-roto-o-manchado-uruguay`, que es su hermana por el otro lado del mostrador (ésa es el
 *   billete uruguayo, ésta el dólar que la casa de cambio puede rechazar o pagar menos). Sus tres
 *   `related` ya eran miembros: `/guias/billetes-y-monedas-de-uruguay` (desde el 2026-11-01),
 *   `/glosario/dolar-billete` (uno de los `terms` del hub) y `/cotizacion/dolar`. Y su tesis —lo
 *   que baja el precio es el deterioro, no el diseño— es la del hub: comparar entre casas, que
 *   «algunas son más flexibles que otras con el estado de los billetes».
 * - `cambiar-monedas-poco-comunes-uruguay` entra detrás de `euros-reales-donde-cambiar` (2026-11-05)
 *   y `cambiar-pesos-argentinos-uruguay` (2026-11-06), y completa justo lo que esas dos dejan
 *   afuera: el `intro` del hub promete «comprar o vender dólares, euros o reales» y su recurso
 *   `/pizarra` se describe como «dólar, euro, real y peso argentino», o sea las cuatro monedas que
 *   el sitio releva — ésta es la única guía del catálogo sobre el yen, el franco, el guaraní y el
 *   peso chileno, y su consejo (menos casas cotizan, más grande el spread, comparar y llamar antes
 *   por el efectivo) ES la tesis del hub aplicada a la cola larga. El hub se titula «Dólar y casas
 *   de cambio» pero su primera línea dice «el mejor precio del dólar y las divisas».
 *
 * Las cinco que quedan sin reserva NO entran, y por la regla del 15/10 y no por falta de ventana:
 * `dolar-cripto-usdt-uruguay` y `precio-del-oro-en-uruguay` no son el mostrador de la pizarra sino
 * otro activo (y el tema que las recibiría les daría un bloque de cotización del dólar, que es el
 * relleno que esta nota viene rechazando); `devolucion-iva-turistas-uruguay` y
 * `cajeros-automaticos-uruguay-turistas` son trámite y medio de pago del turista, no cambio de
 * divisa en el mostrador; y `proyeccion-dolar-uruguay-se-puede-predecir` es macro —su propio
 * cuerpo dice que no se puede predecir y manda a la Encuesta de Expectativas del BCU—, así que su
 * tema natural es `economia-y-mercado-uruguay` y eso es otra fila y otro día.
 *
 * Sólo puede bajar: subirlo es publicar una guía huérfana.
 *
 * 11 → 1 el 2026-12-03: se integran juntas las diez guías que cuatro corridas diarias habían ubicado
 * (#450, #480, #546, #566) y que quedaron en borradores sin mergear. El motivo de cada tema está en
 * la fila del libro de cambios que le toca.
 */
const DEUDA_MAXIMA_GUIAS = 1

describe('ninguna guía queda fuera de todos los temas', () => {
  const sinTema = guides
    .filter(guide => temasDeRuta(`/guias/${guide.slug}`).length === 0)
    .map(guide => guide.slug)
    .sort()

  it('las guías sin tema son exactamente las declaradas', () => {
    expect(sinTema).toEqual([...GUIAS_SIN_TEMA].sort())
  })

  it(`la deuda no pasa de ${DEUDA_MAXIMA_GUIAS} guías, y sólo puede bajar`, () => {
    expect(GUIAS_SIN_TEMA.length).toBeLessThanOrEqual(DEUDA_MAXIMA_GUIAS)
  })

  // Un slug renombrado dejaría su entrada vieja acá y el conteo seguiría "verde" contra una guía
  // que ya no existe, igual que con las rutas raíz de arriba.
  it('la lista no nombra una guía que no existe', () => {
    for (const slug of GUIAS_SIN_TEMA) expect(getGuide(slug), slug).toBeDefined()
  })

  // La razón por la que esta lista existe: una guía sin tema no recibe ningún enlace del bloque.
  it('una guía sin tema no recibe ningún enlace de "Más sobre este tema"', () => {
    for (const slug of GUIAS_SIN_TEMA)
      expect(temaVecinosParaRuta(`/guias/${slug}`), slug).toEqual([])
  })
})
