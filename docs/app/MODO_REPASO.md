# Modo repaso de la vista rápida

Desde el 5/12/2026, la vista rápida de los catálogos con filtros
(`components/directory/QuickView.vue`, compartida) sirve también para **repasar** una lista: ir aviso
por aviso, sacar de la lista lo que no interesa y guardar lo que sí, para volver o comparar después.
Tocar cualquier parte de una tarjeta (la foto o el título, que la cubre) la abre, y la ficha es un
paso que se da desde ahí, «Ver ficha completa» (desde el 9/12/2026; antes el título iba directo a la
ficha). El enlace queda en el href: Ctrl/Cmd/Shift, el botón del medio y los buscadores siguen
yendo a la ficha. En escritorio la vista rápida es de 1280 × 880 px (o lo que entre) y tiene «Pantalla
completa» (tecla F), con Anterior y Siguiente con su palabra; la elección se recuerda
(`cu_quick_view_expanded_v1`, `useReviewPreferences`).

| catálogo | dónde | ficha propia | guardados |
|---|---|---|---|
| alquileres | `pages/alquileres-uruguay.vue` | sí | favoritos de siempre (`utils/rentalSaved.ts`) |
| autos | `pages/autos-usados-uruguay/index.vue` | sí | `cu_saved_v1:autos`, compara hasta 3 |
| ventas | `components/property-sales/Directory.vue` | sí | favoritos de siempre, vista «Guardados» de la lista |
| motos | `pages/motos-usadas-uruguay/index.vue` | sí | `cu_saved_v1:motos`, compara hasta 3 |
| computadoras | el directorio y `/oportunidades-computadoras-usadas-uruguay` | sí | `cu_saved_v1:computadoras`, compartidos por las dos páginas |
| cortadoras | `components/cortacesped/Directory.vue` | **no** | `cu_saved_v1:cortadoras`, cada fila lleva al aviso original |
| locales para comida | `components/negocioLocales/Results.vue` y `Map.vue` | sólo los alquileres | `cu_saved_v1:locales-comida` |

Ventas pasó de un visor de fotos a la vista rápida completa (fotos de la galería de la ficha, precio
por m², condiciones arriba). Sin ficha propia (cortadoras), el botón principal de la vista rápida es
el aviso original.

Hay dos maneras de verlo y la persona elige (el botón de cartas/ficha en el encabezado de la vista
rápida, guardado en `localStorage` `cu_review_layout_v1`):

- **Ficha** (por defecto): la vista rápida de siempre, con **Ocultar** y **Guardar** al pie. En el
  teléfono, deslizar el TEXTO de costado pasa al aviso siguiente o al anterior.
- **Cartas**: un mazo al estilo de las apps de citas (`components/directory/SwipeDeck.vue`). Arrastrar
  la carta a la derecha la guarda, a la izquierda la oculta; tocar el centro abre la ficha; los
  tercios de los costados cambian de foto.

## Por qué así

Comp con antes/después (claro y oscuro, teléfono y escritorio):
https://claude.ai/artifact/WJVqjNucp92BPHRjWFHDtz

Lo que salió de mirar a los que ya lo hacen:

- **El mazo solo no alcanza para una decisión cara.** Apartment List probó el swipe puro para
  alquileres y lo terminó acompañando con la lista y los filtros: una vivienda o un auto se miran con
  datos, no con una foto. Por eso la ficha es la vista por defecto y el mazo es una opción.
- **La lista sigue mandando.** Ocultar saca el aviso de ESTA lista (la grilla y la vista rápida); el
  orden, los filtros y la paginación no cambian. Arriba de la grilla queda «Ocultaste N avisos · Ver
  ocultos» (`components/directory/HiddenNotice.vue`) para devolverlos uno por uno o todos.
- **Guardar no le avisa a nadie.** Lo oculto vive sólo en este navegador. Lo guardado, además, en la
  cuenta de quien entró (`docs/app/LISTAS_EN_LA_CUENTA.md`). Sin cuenta, lo único que sale es una pregunta anónima por los avisos de Facebook guardados (`/api/facebook/estado`,
  sin cuenta, ids sin registrar) para marcar lo que se vendió. «Avisarme si se vende», que sí crea una
  suscripción en el servidor (con cuenta), es otro botón y otro circuito: `docs/app/RENTAL_ALERTS.md`.

## Reglas (las vigila `tests/unit/reviewMode.test.ts`)

- **Nunca sólo el gesto** (WCAG 2.5.1 y 2.5.7): cada gesto tiene su botón con palabra (Ocultar,
  Guardar, Deshacer, Ver ficha) y su tecla en escritorio (G guarda, O oculta, ←/→ cambian de aviso).
- **Un gesto por zona**: en la ficha, deslizar cambia de aviso sólo si empezó en el texto; la foto
  sigue cambiando de foto. Nada que empiece en un control, un deslizador, un `[data-no-swipe]` o algo
  con scroll horizontal cuenta como gesto (`startsInHorizontalScroller`).
- **El scroll vertical es del navegador**: `touch-action: pan-y` en el texto y en la carta. El eje se
  decide a los 10 px; cuenta a los 80 px (la carta pide 110) o con un golpe rápido de 30 px o más
  (`utils/swipeGesture.ts`).
- **Todo se deshace, sin tapar nada**: en la ficha, ocultar deja «Aviso oculto · Deshacer» en la
  franja de la ayuda; en las cartas, el botón Deshacer deshace lo último (guardar u ocultar). No es
  el aviso flotante del sitio (`UndoSnackbar`) a propósito: abajo tapaba Ocultar/Guardar y los
  botones de las cartas, que se tocan uno tras otro, y arriba el encabezado (lo midió el e2e en el
  teléfono). Cerrar la vista rápida olvida el último paso; lo oculto vuelve desde «Ver ocultos».
- Un aviso oculto deja un `<div class="d-none">` en la grilla: `useInfiniteFeed` cuenta un elemento
  por aviso entre los bordes del scroll.
- La primera vez aparece una línea de ayuda (gesto en el teléfono, teclas en escritorio) con
  «Probar cartas»; se cierra para siempre (`cu_review_hint_v1`).
- **En el teléfono el precio se ve sin bajar** (desde el 22/12/2026). La foto es 4:3 sólo mientras
  deja 184 px para el título y el precio, medidos contra el alto real de la zona que se desliza
  (`cqh`), con la línea de ayuda o sin ella; no hay tira de miniaturas (quedan las flechas y «Foto n
  de N»), y todo lo que llega después de abrir va DEBAJO del precio. Se abre de una vez, sin velo ni
  fundido: la lista se ponía gris, después se veía a través del popup y recién ahí quedaba quieto.
  Lo vigilan `tests/unit/quickViewShell.test.ts` y `tests/e2e/rentals-quick-view.spec.ts`.
- **En escritorio el popup no cambia de tamaño** (desde el 24/12/2026). La tarjeta de Facebook trae
  una foto y las demás llegan después de abrir: al aparecer la tira de miniaturas el popup crecía
  93 px, se volvía a centrar y movía los botones (o, si ya ocupaba todo el alto, se achicaba la
  foto). Ahora el alto y el ancho son fijos y la tira tiene su lugar desde el principio
  (`reserve-strip` de `components/directory/Gallery.vue`). Lo vigilan los mismos dos tests.

## Qué se guarda

| clave de `localStorage` | qué | tope |
|---|---|---|
| `cu_hidden_v1:<catálogo>` (`alquileres`, `autos`, `ventas`, `motos`, `computadoras`, `cortadoras`) | avisos ocultos | 500, se olvidan a los 60 días |
| `cu_saved_v1:<catálogo>` (`autos`, `motos`, `computadoras`, `cortadoras`) | avisos guardados | 60, no vencen |
| `cu_fb_sold_seen_v1` | los avisos de Facebook que ya no están a la venta y esta persona ya vio (`id~estado`) | 200, se olvidan los más viejos |
| `cu_review_layout_v1` | `detail` o `cards` | — |
| `cu_review_hint_v1` | la ayuda ya se cerró | — |

Alquileres y ventas guardan en sus favoritos de siempre. Los demás no tenían: ahora tienen
«Guardados (n)» (`components/directory/SavedButton.vue`) y su panel
(`components/directory/SavedPanel.vue`), que compara si el catálogo tiene comparador.

Cada marca lleva sólo lo necesario para dibujarla sin volver a pedir el aviso (título, precio ya
escrito, una foto **https**, una línea de datos y, en un catálogo sin ficha, el enlace https al
aviso original), nunca nada de quien la hizo
(`utils/listingMarks.ts`). Lo leído se sanea: JSON roto, repetidas y fotos que no son https se
descartan.

## Eventos

`review_hide`, `review_save` (`layout`, `saved`), `review_undo` (`kind`), `review_swipe`
(`direction`), `review_layout` (`layout`) y `quick_view` (abrir), todos con `feed` = el catálogo.

## Piezas

Un catálogo nuevo pone tres cosas: su modelo de vista rápida (una función pura, `utils/<x>QuickView.ts`,
que devuelve `QuickViewModel` con el ayudante `quickFacts`, y su `…ListingMark` para guardar), la
foto y el título de la tarjeta con `DirectoryCardPhoto` y `DirectoryQuickLink` (`quick-view` +
evento `quick-view`) y, en la página,
`useDirectoryReview` + `DirectoryReviewDialogs` + `DirectoryHiddenNotice` + `DirectoryUnavailableNotice` +
`DirectorySavedButton`.
Ejemplo corto: `pages/motos-usadas-uruguay/index.vue`.

- `composables/useDirectoryReview.ts`: sobre `useListingReview`, todo lo que la página cableaba a
  mano: el aviso abierto, la lista de guardados (o los favoritos que el catálogo ya tenía, en
  `saved`), volver a la tarjeta al cerrar y cerrar al cambiar de búsqueda.
- `components/directory/ReviewQuickView.vue`: la vista rápida de un catálogo a partir de su modelo;
  un bloque propio va en su slot (autos: costo mensual, seguridad, consumo).
  `components/directory/ReviewDialogs.vue` la junta con el panel de guardados.
- `components/directory/QuickLink.vue`: el enlace del título de la tarjeta (y el de la foto, que lo
  envuelve `components/directory/CardPhoto.vue`). Con vista rápida, un toque la abre y Ctrl/Cmd/Shift
  o el botón del medio siguen abriendo el enlace; sin ella, lleva a la ficha (o al aviso original,
  en otra pestaña). La tarjeta de inmuebles (`property/Card`) lo usa con su prop `quickView`.
- `useInfiniteFeed().offset`: cuántos avisos hay antes del primero cargado, para «Aviso N de total».

- `composables/useListingReview.ts`: la lista sin ocultos, «Aviso N de total», el índice del aviso
  abierto por CLAVE (y cerrarlo si sale de la lista), ocultar, guardar, avanzar y deshacer. Cada página
  sólo le da su lista, su total y sus guardados. No traduce nada: corre en el setup de la página, que
  ya tiene su `useI18n` local, y un segundo `useI18n` local en el mismo componente se ignora sin error
  (el texto saldría como su clave). Los textos viven en la vista rápida.
- `components/directory/ListingRow.vue`: la fila de las listas cortas (favoritos de alquileres,
  guardados, ocultos), con casilla adelante y acción al final. Con `href` abre el aviso original en
  otra pestaña.
- `composables/useFacebookAvailability.ts`: qué guardados de Facebook ya no están a la venta
  (vendido, reservado, pausado; docs/app/FB_FOTOS.md). Pregunta una vez por página, al leerse la lista
  de `localStorage`, a `GET /api/facebook/estado?ids=` (hasta 60 ids de Facebook, `public, max-age=300`,
  sin registrar nada; un guardado de otra fuente no tiene id y no se pregunta). El panel de guardados
  (`SavedPanel.vue`) pone la etiqueta (`FacebookStateChip.vue`) y manda al final lo no disponible, sin
  quitarlo, y nunca lo propone para comparar (`compareSelection`; si la persona lo marca a mano, se
  queda); `UnavailableNotice.vue` avisa arriba de la lista, una vez por `id~estado`, y abrir la
  lista lo da por visto. «Mi lista» de equipar usa lo mismo para sus propias líneas.
- `components/directory/WatchSaleButton.vue`: «Avisarme si se vende», debajo del precio de la vista
  rápida de un aviso de Facebook (`QuickView` recibe el `watch-feed` de `ReviewQuickView`, que es el
  `feed` del catálogo). Al tocarlo guarda el aviso (si no lo estaba) y abre el diálogo de alertas;
  `ReviewDialogs` monta el diálogo (`RentalAlertDialogHost`); motos (que ya monta el suyo) lo apaga con
  `:alert-host="false"` y autos tiene el suyo en la página.
- `composables/useListingMarks.ts`: la lista en `localStorage`, compartida entre componentes y
  pestañas (evento `storage`).
- `composables/usePointerSwipe.ts`: el gesto con pointer events (captura sólo cuando el eje es x y
  se traga el clic que sigue a un arrastre).
- `composables/useReviewPreferences.ts`: ficha o cartas, y la ayuda.

## De la ficha al siguiente resultado (12/12/2026)

Pedido del dueño: desde la ficha de un auto, pasar al anterior o al siguiente de la búsqueda «como
en el popup», amigable para personas mayores. `useListingReview` escribe en `sessionStorage`
(`cu_sequence_v1:<feed>`) la lista que se ve, sin ocultos y en el orden de la pantalla, con la
búsqueda, el desplazamiento de páginas y el total; la ficha la lee con `useListingNeighbors` y
`listing/SequenceNav` la dibuja dos veces: arriba una fila («Volver a los resultados», «Auto 3 de
48», «Anterior», «Siguiente», 48 px y con palabras; en el teléfono, desde el 28/12/2026, «Volver a los
resultados» ocupa el lugar de las migas en `listing/Topbar` y la fila queda en una sola línea) y al final dos tarjetas con foto, título y precio
de adónde llevan. Las flechas del teclado hacen lo mismo salvo dentro de un campo, la galería, unas
pestañas o un diálogo. Un aviso que no estaba en la lista (un «parecido», un enlace compartido) no
muestra nada; la lista caduca a las 2 h. Al llegar desde la lista se lee antes de dibujar (sin
salto); en una carga completa se lee al montar, para no romper la hidratación. Hoy la usa la ficha
de autos (evento GA4 `listing_sequence`, con `via` bar/cards/key); otra ficha la suma con las dos
líneas de `pages/autos-usados-uruguay/[key].vue`.

- `utils/listingSequence.ts` (+ `tests/unit/listingSequence.test.ts`), `composables/useListingNeighbors.ts`,
  `components/listing/SequenceNav.vue`.
