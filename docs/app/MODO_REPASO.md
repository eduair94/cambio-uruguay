# Modo repaso de la vista rápida

Desde el 5/12/2026, la vista rápida de `/alquileres-uruguay` y de `/autos-usados-uruguay`
(`components/directory/QuickView.vue`, compartida) sirve también para **repasar** una lista: ir aviso
por aviso, sacar de la lista lo que no interesa y guardar lo que sí, para volver o comparar después.
Ventas no tiene vista rápida y no lo tiene.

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
- **Guardar no le avisa a nadie**: ni al anunciante ni a nosotros. Todo vive en este navegador.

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

## Qué se guarda

| clave de `localStorage` | qué | tope |
|---|---|---|
| `cu_hidden_v1:alquileres`, `cu_hidden_v1:autos` | avisos ocultos | 500, se olvidan a los 60 días |
| `cu_saved_v1:autos` | autos guardados | 60, no vencen |
| `cu_review_layout_v1` | `detail` o `cards` | — |
| `cu_review_hint_v1` | la ayuda ya se cerró | — |

Alquileres guarda en su lista de favoritos de siempre (`utils/rentalSaved.ts`, panel `SavedPanel`
con comparación). Autos no tenía favoritos: ahora tiene «Guardados (n)» en el encabezado del
directorio (`components/cars/SavedPanel.vue`), que compara hasta tres en
`/autos-usados-uruguay/comparar`.

Cada marca lleva sólo lo necesario para dibujarla sin volver a pedir el aviso (título, precio ya
escrito, una foto **https** y una línea de datos), nunca nada de quien la hizo
(`utils/listingMarks.ts`). Lo leído se sanea: JSON roto, repetidas y fotos que no son https se
descartan.

## Eventos

`review_hide`, `review_save` (`layout`, `saved`), `review_undo` (`kind`), `review_swipe`
(`direction`) y `review_layout` (`layout`), todos con `feed` = `alquileres` o `autos`.

## Piezas

- `composables/useListingReview.ts`: la lista sin ocultos, «Aviso N de total», el índice del aviso
  abierto por CLAVE (y cerrarlo si sale de la lista), ocultar, guardar, avanzar y deshacer. Cada página
  sólo le da su lista, su total y sus guardados. No traduce nada: corre en el setup de la página, que
  ya tiene su `useI18n` local, y un segundo `useI18n` local en el mismo componente se ignora sin error
  (el texto saldría como su clave). Los textos viven en la vista rápida.
- `components/directory/ListingRow.vue`: la fila de las tres listas cortas (favoritos de alquileres,
  autos guardados, ocultos), con casilla adelante y acción al final.
- `composables/useListingMarks.ts`: la lista en `localStorage`, compartida entre componentes y
  pestañas (evento `storage`).
- `composables/usePointerSwipe.ts`: el gesto con pointer events (captura sólo cuando el eje es x y
  se traga el clic que sigue a un arrastre).
- `composables/useReviewPreferences.ts`: ficha o cartas, y la ayuda.
