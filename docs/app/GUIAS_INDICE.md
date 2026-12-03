# El índice de guías (`/guias`)

Desde el 3/12/2026 el índice abre con lo que la gente lee, tiene buscador y filtro por tema, y dos
órdenes: «más leídas» y «más recientes».

## Por qué se rehízo

Medido el 2/12/2026 sobre la página publicada y 28 días de visitas uruguayas:

- La lista mostraba las 166 guías **en el orden de alta del catálogo**: abría con las de junio y una
  guía nueva quedaba última.
- 17 de las 20 guías más leídas estaban después de la posición 100, y ninguna entre las primeras 30.
  La más leída del sitio estaba en la posición 159: unas 61 pantallas de teléfono.
- El índice tuvo 28 vistas en 28 días contra 2.277 de las guías. Nueve de cada diez lectores llegan a
  una guía desde Google sin pasar por el índice.
- Las etiquetas de las tarjetas no servían de filtro: 134 distintas para 166 guías. Los 16 temas del
  sitio (`utils/guideHubs.ts`) sí, y el índice no los usaba.
- La página importaba `utils/guides.ts` entero (1,6 MB de fuente, con el cuerpo de cada guía) en el
  navegador, para listar títulos.

## Cómo está armado

- **Datos**: `GET /api/guides-index` devuelve una fila liviana por guía (slug, título, bajada, fecha,
  tema), los temas del filtro y el orden «más leídas». La página **no importa el catálogo**
  (`tests/unit/guideIndex.test.ts` lo vigila).
- **Orden «más leídas»**: `guideOrder` del documento público `sitetoppages`, que escribe
  `currency-site-analytics` una vez por día (`docs/analytics/PAGE_RANKING.md`). Son slugs y nada
  más: ninguna cifra por guía llega a la página. Las guías sin visitas siguen por fecha.
- **Sin dato no hay ranking**: ausente, mal formado o de más de tres días
  (`GUIDE_ORDER_MAX_AGE_DAYS`) el índice ordena por fecha, sin el selector de orden ni el bloque
  «Nuevas y actualizadas». La lectura de Mongo se guarda diez minutos por proceso y espera a lo
  sumo 1,5 s: hasta este cambio `/guias` no dependía de la base, y no puede frenarla.
- **«Nuevas y actualizadas»**: las tres de fecha más reciente, sólo en el índice sin filtros. Una
  guía recién publicada no tiene visitas todavía y por lecturas quedaría al fondo.
- **Temas**: un `label` corto por tema en `guideHubs.ts` (único; dos temas comparten el `tag`
  VIVIENDA). Chips desde 600 px, un `VSelect` en el teléfono. Una guía sin tema sólo aparece en
  «Todas».
- **Búsqueda**: en el navegador, sobre título, bajada y nombre del tema; sin tildes ni mayúsculas, y
  exige todas las palabras. Busca sobre el texto en español también en los otros idiomas.
- **URL**: `?tema=`, `?q=` y `?orden=recientes` reproducen el estado. Toda URL con filtro va
  `noindex, follow` y la canónica es `/guias`. Las 166 guías siguen enlazadas en el HTML del
  servidor del índice sin filtros, y el JSON-LD `ItemList` sigue ese mismo orden.
- **Caché de borde**: el índice se guarda una hora (`s-maxage=3600` en `nuxt.config.ts`), no las
  24 h de las guías: su orden cambia una vez por día y la copia que el borde guardó justo después
  de un deploy, antes de que existiera el orden, se quedó mostrando la lista por fecha.
- **Lógica pura** en `app/utils/guideIndex.ts` (filtrar, ordenar, agrupar por mes, leer y escribir
  la query, validar el orden).

## Lo que no se tocó

El título y la descripción que muestra Google (`guias.metaTitle`, `guias.metaDescription`): se
cambiaron el 21/11/2026 y su medición está abierta hasta el 19/12 (fila
`hubs-guias-faq-pizarra-entran-en-el-serp`). Este cambio se publicó dentro de esa ventana por
decisión del dueño y **sin fila propia** en el libro: el índice recibió 2 clics de Google en el mes,
así que la medición de `/guias` en esa fila no tenía señal que perder; las otras dos rutas de la
fila no se tocaron.

## Qué mirar después

- Vistas de `/guias` y de las guías en `/estadisticas-por-pagina`.
- Los clics y las exposiciones del bloque del pie de cada guía (abajo).

## Las más leídas al pie de cada guía

El índice tuvo 28 vistas en 28 días y las guías 2.277: la misma lista rinde donde están los
lectores. Hasta el 3/12/2026 una guía enlazaba otras de su tema y la página del tema, y no tenía
ninguna salida al resto ni al índice.

- Bajo «Para seguir con este tema» va **«Las guías más leídas este mes»**: las cuatro primeras del
  orden por visitas, sin la que se está leyendo, y «Ver las N guías» hacia `/guias`.
- `GET /api/guides-most-read?exclude=<slug>` devuelve esas filas. **Sin orden por visitas la lista
  vuelve vacía y el bloque no se dibuja**: una lista por fecha bajo ese título sería mentira.
- La lista es el mismo componente del índice (`components/GuideRowList.vue`); lo que comparten las
  dos rutas vive en `server/utils/guideIndexData.ts`.
- **Cómo se mide**: área de enlaces propia, `guide_most_read`, en `LINK_AREAS` (clics,
  `internal_navigation`) y en `RECOMMENDATION_AREAS` (exposiciones). Se compara con
  `guide_next_steps`, la lista del tema que tiene justo arriba: el 16/11/2026 esa lista ganaba un
  clic en el 17 % de sus exposiciones y la veía uno de cada cinco lectores, porque queda al final.
- **Sin fila en el libro de cambios**: toca las 166 guías a la vez y varias tienen una ventana de
  medición abierta, así que el libro no puede aislarla. La medida es la de las áreas.

## Carga (3/12/2026)

El dueño avisó el mismo día de la publicación que la página demoraba en cargar. Medido en la página
publicada con el Chrome de la OMEN 15 (carga en frío, anuncios y analítica bloqueados; "teléfono" =
390 px con la CPU frenada 4x):

- **No era el servidor ni el borde**: HTML en 0,2 s con copia en el borde y 0,7–0,9 s sin ella
  (igual que el resto del sitio), 48 KB comprimido.
- **El catálogo entero seguía viajando**: 1,47 MB de JS (~450 KB comprimidos) en dos archivos,
  precargados por el propio HTML. Ningún archivo del índice lo importa; lo agregaba el auto-import
  de Nuxt, que vio un PARÁMETRO llamado `guides` en `guideIndex.ts` (el nombre de un export de
  `utils/guides.ts`) y le escribió el import. El uso se descarta en el bundle; la carga del
  módulo, no. El test de entonces leía el fuente y pasaba.
- **Tres componentes por fila**: NuxtLink, RouterLink y un VIcon por cada una de las 166 filas,
  ~500 instancias que la página hidrata antes de responder a un toque. Sólo arrancar los VIcon
  costaba ~0,4 s en el teléfono simulado, para una flecha que en teléfono está oculta.
- **Un `Intl.DateTimeFormat` nuevo por fila**: ~0,2 s más por las 166 fechas.

Antes del arreglo, en el teléfono simulado: una tarea de 3,1–3,5 s durante la hidratación (contra
1,5–2,7 s de una guía o de `/paginas-mas-visitadas`), 1.030–1.100 KB de JS por la red (contra ~650).

Qué cambió:

- El parámetro se llama `catalogue`. `tests/unit/guideIndexBrowser.test.ts` corre el mismo
  `unimport` que usa Nuxt sobre cada módulo que el índice ejecuta en el navegador, ya compilado, y
  falla si le agrega algo de `utils/guides.ts` o `utils/guideHubs.ts`.
- `GuideRowList` es marcado plano: `<a href>` con UN manejador de clic delegado
  (`utils/spaLinks.ts`, el mismo patrón del pie y del menú del teléfono) y la flecha con la clase
  de la fuente de íconos. Comparada contra el VIcon publicado: cero píxeles de diferencia.
- Un formateador de fechas por lista.

Lo que sigue igual y es de todo el sitio: `/api/*` no se guarda en el borde (la regla de Cloudflare
cubre sólo páginas), así que entrar al índice DESDE otra página espera ~0,4–0,5 s la respuesta de
`/api/guides-index` del origen; el navegador sí la guarda 30 minutos. La regla que lo resolvería es
la misma que está pendiente para `/api/datos/*` (`docs/app/SEO_README.md`).

Para volver a medir: perfil de CPU y tareas largas por CDP sobre la URL publicada, comparando contra
otra página del sitio en la misma corrida (el número absoluto depende de la máquina).
