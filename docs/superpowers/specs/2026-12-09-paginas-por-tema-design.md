# Páginas de cada tema, ordenadas por atención (`/paginas`, `/paginas/<tema>`)

Fecha: 2026-12-09. Spec y plan auto-aprobados por orden permanente del dueño.

## Por qué

El menú por temas (#717) termina cada panel con «Ver las N páginas de {tema}». Hasta hoy ese enlace
caía en `/mapa-del-sitio#seccion-<id>`: una lista plana de enlaces con ícono, sin descripción, en el
orden en que se escribieron en `siteNav.ts`, con otros 16 temas arriba y abajo. El pedido: páginas
propias para ese «Ver las páginas», visualmente atractivas, con filtros y ordenadas por cuánta
atención recibe cada una.

## Qué se construye

- **`/paginas/<tema>`**, una por cada uno de los 17 temas de `NAV_SECTIONS` (slug en castellano,
  `utils/sitePages.ts`). Cabecera con el ícono, el nombre y la bajada del tema. Abajo, las páginas
  del tema con este orden: las tres más visitadas como tarjetas grandes (podio) y el resto en una
  grilla de tarjetas. Cada tarjeta muestra el ícono, el título, la meta-descripción real de la
  página, un medidor de atención de cinco barras, el puesto de la página entre todas las del sitio
  y la marca «En alza» si corresponde.
- **`/paginas`**: el índice. Todas las páginas de todos los temas, con el mismo cuerpo y un filtro
  por tema.
- **Filtros** (en los dos): búsqueda por texto (título, descripción y palabras clave), nivel de
  atención («Las más visitadas» = top 30 del sitio, «En alza», todas) y orden («Más visitadas» /
  «A–Z»). En el índice también hay tema: chips desde 600 px y un select en el teléfono, igual que
  `/guias`. Todo filtro queda en la URL (un filtro es un enlace) y una URL filtrada va
  `noindex, follow`.
- **Menú**: «Ver las N páginas» (`NavMoreMenu`, `MobileNavList`) apunta a `/paginas/<tema>`. El
  `/mapa-del-sitio` sigue igual: es el camino de los rastreadores a la cola larga.

## De dónde sale la atención

- Del documento PÚBLICO `sitetoppages` (job `currency-site-analytics`, diario). Se agrega
  `pageOrder`: las rutas publicables (`isPublicListable`) en el orden del ranking, hasta 600. Es el
  mismo orden que da el puesto en `/paginas-mas-visitadas`. Sale **sólo el orden**, como
  `guideOrder`: ninguna cifra por página nueva sale a público. «En alza» es la lista `rising`, que
  ya es pública.
- Medidor = tramo del puesto en el sitio: ≤10 → 5 barras, ≤30 → 4, ≤100 → 3, ≤300 → 2, ranqueada →
  1, sin dato → 0 («Sin visitas medidas todavía»).
- Hasta que el job escriba `pageOrder` (la corrida diaria después del deploy), el orden se arma con
  las 100 de `pages`. Un documento ausente, mal formado o de más de 3 días vale «sin orden» (la
  misma regla que `guideIndex.ts`). Sin orden, la página ordena A–Z y lo dice.
- La lectura no puede frenar la página: caché por proceso de 10 min, tope de 1,5 s y reintento al
  minuto (el patrón de `server/utils/guideIndexData.ts`, que se generaliza en lugar de copiarse).

## Descripciones

`siteNav.ts` sólo tiene títulos. La descripción de cada tarjeta es la `<meta name="description">`
de la página publicada, bajada por `app/scripts/page-blurbs.mjs` a `app/utils/pageBlurbs.generated.ts`
(generado y versionado). La lee sólo el servidor (`/api/site-pages`), así no entra al bundle. Si
una página nueva no tiene descripción, la tarjeta sale sin ella. Se regenera a mano con el script.

## No-objetivos

- No publicar vistas por página más allá de las que ya publica `/paginas-mas-visitadas`.
- No reemplazar `/mapa-del-sitio`.
- No incluir la cola larga de catálogos (cada guía, cada herramienta, cada casa): las páginas de un
  tema son las entradas de `NAV_SECTIONS`.
- Sin fila en `docs/seo/experiments.json`: es navegación, no un cambio pensado para mover tráfico
  de búsqueda.

## Enfoques considerados

1. **Páginas propias por tema con el orden del documento público (elegido).** Se reutiliza el
   patrón ya probado de `guideOrder`. Sólo hay que agregar un campo a un documento que ya existe.
2. Ordenar con `pages` (top 100) sin tocar el backend. Es más rápido, pero la mitad de las páginas
   de cada tema quedaría sin dato y ordenada al azar. Se usa sólo como respaldo.
3. Ordenar por el ranking privado (`sitepagerankings`) desde una ruta pública. Descartado: rompe la
   regla de que ninguna ruta pública lee el documento privado.
