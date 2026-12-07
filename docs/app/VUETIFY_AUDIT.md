# Auditoría: controles hechos a mano contra componentes de Vuetify

Pedido del dueño del sitio, 30/11/2026: seguir auditando los elementos «inferiores» que se pueden
reemplazar por lo que da la biblioteca, conservando el aspecto del sitio con los ajustes del propio
framework y no con CSS por página. Viene a continuación del pedido de las tablas (ninguna se desliza
de costado en el teléfono; `VDataTable` preferido, o tarjetas).

Este documento dice qué se midió, qué se reemplazó, qué se queda como está y por qué, y qué falta.
Lo vigilan tres tests: `vuetifyDefaults`, `nativeControls` y `tablesMobileContract`.

## 1. Dónde vive el estilo del sitio

Hasta ese día `plugins/vuetify.ts` no declaraba ningún valor por defecto: cada página repetía el
aspecto del sitio a mano (397 de 425 campos escribían `variant="outlined"`, 578 de 627 avisos
`variant="tonal"`), y un control nuevo salía con el de fábrica si alguien se olvidaba.

Ahora `utils/vuetifyDefaults.ts` se lo dice una vez a Vuetify (`createVuetify({ defaults })`):

| Componente | Sin props sale |
|---|---|
| VTextField, VSelect, VAutocomplete, VCombobox, VTextarea, VNumberInput, VFileInput | con borde, 48 px |
| VCard | plana |
| VAlert | tonal |
| VTable, VDataTable | densidad cómoda |
| VDataTable | apilada por debajo de 960 px, sin `:mobile` |
| VExpansionPanels | acordeón |
| VBtnToggle | con borde |
| VSwitch | azul |

Reglas:

- Cada valor es el que ya usaba la mayoría. Donde no había mayoría (variante y tamaño de `VBtn`,
  tamaño de `VChip`, densidad de `VAlert`) no se declara nada.
- Sólo props de aspecto. Nada de `hide-details`, `mandatory` ni `clearable`.
- Un valor explícito gana. Para volver al de fábrica se escribe ese valor (`density="default"`).

El día que se activó no cambió ningún píxel: a los 320 usos que no declaraban la prop se les
escribió el valor de fábrica que venían mostrando. Se comprobó con un censo de clases de Vuetify por
variante y densidad, producción antes contra producción después del deploy: 38 páginas idénticas de
38, y 11 de 13 entre las escritas en kebab-case (en las otras dos faltó un bloque que llega tarde;
el HTML del servidor trae las mismas clases que antes). El censo encontró además un defecto del propio fijado, que no veía `<v-card>` en
kebab-case; fueron 63 usos más.

## 2. El inventario

Medido sobre los 650 archivos `.vue` de `pages/`, `components/` y `layouts/`, sólo en el
`<template>`:

| Hecho a mano | Había | Equivalente |
|---|---|---|
| `<table>` | 126 en 75 archivos | VDataTable (registros) o VTable |
| `<button>` | 100 en 64 | VBtn, VBtnToggle, VChipGroup |
| `<details>` | 75 en 50 | VExpansionPanels (lo hizo otro cambio del mismo día, ver 4) |
| `<input>` | 40 en 21 | VTextField, VCheckbox, VRadioGroup |
| `<select>` | 20 en 6 | VSelect, VAutocomplete |
| `<textarea>` | 2 en 2 | VTextarea |
| estrellas, spinners, `<progress>`, pestañas a mano | unas 30 | VRating, VProgressCircular, VProgressLinear, VTabs |

El resto del sitio ya era Vuetify: 1.411 `VBtn`, 1.579 `VCard`, 717 `VChip`, 650 `VAlert`, 435
campos de texto, 380 selectores, 377 `VTable`.

## 3. Qué se reemplazó

Barrido del 30/11/2026, en dos entregas: la base (los valores por defecto y los dos trinquetes) y
los reemplazos.

| Hecho a mano | Había | Quedan | Qué pasó |
|---|---|---|---|
| `<select>` | 20 | 0 | `VSelect`; `VAutocomplete` donde la lista es larga (comparación de barrios) |
| `<textarea>` | 2 | 0 | `VTextarea` |
| `<input>` | 40 | 10 | `VTextField`, `VCheckbox`, `VRadioGroup`. Los 10 que quedan son 8 campos trampa para bots y dos combobox propios (la paleta de búsqueda y la dirección de referencia) |
| `<button>` | 100 | 44 | `VBtn`; `VChipGroup` o `VBtnToggle` donde era un grupo con uno elegido. 43 se quedan con motivo (ver 4) y 1 falta |
| `<table>` | 126 | 105 | 21 pasaron a `VTable` o `VDataTable`. Las demás ya se apilan con `cu-mobile-cards`: son deuda de marcado, no de comportamiento |
| estrellas dibujadas | 9 lugares | 0 | `VRating` de sólo lectura, con medias estrellas |
| `<meter>`, pestañas, esqueletos a mano | 4 | 0 | `VProgressLinear`, `VTabs`, `VSkeletonLoader` |

Con cada control se fue su hoja de estilos (borde, foco, hover, modo oscuro). El saldo del barrido en
`pages/` y `components/` es de unas 1.350 líneas menos, y ninguna línea agregada pinta por dentro a
un componente de Vuetify (`:deep(.v-…)`), usa `!important`, ni vuelve a poner una tabla a deslizarse.

Lo que el reemplazo cambió a la vista, que es el objetivo y conviene saberlo:

- Los campos que tenían estilo propio (pizarra, buscador, calculadora de cada casa, análisis de
  alquileres, estimador, primer alquiler) pasan al campo del sitio: rótulo flotante dentro del borde,
  48 px de alto.
- Las opciones que eran baldosas con borde (reclamo de compra cancelada, formulario de sugerencias,
  encuesta de alquileres) pasan a radios y casillas.
- Los grupos de filtros de `/mejores-bancos-uruguay`, `/mejores-prestamos-uruguay` y
  `/tarjetas-de-debito-uruguay` pasan de píldoras rellenas a chips con borde y tilde, como los demás
  `VChipGroup` del sitio.
- Los `VBtn` salen en mayúsculas, como todo botón del sitio; un nombre propio o un dato (un banco,
  una pregunta, un atajo con su conteo) lleva `text-none`.

Y un defecto que estaba publicado y se fue con el barrido: en `/mejores-bancos-uruguay` las tres
filas de «Primeros con tus criterios» eran un `<button>` sin reset y salían con el aspecto de
fábrica del navegador (fondo gris, borde en relieve).

## 4. Qué se queda nativo, y por qué

`tests/unit/nativeControls.test.ts` lleva dos listas que entre las dos tienen que dar exactamente lo
que hay: `DEBT` (falta reemplazar, sólo puede bajar) y `KEEP` (se queda a propósito, con el motivo
escrito al lado). Un control nativo nuevo pone la CI en rojo.

Los motivos de `KEEP` son de cuatro familias:

- **Campos trampa para bots.** Ocultos, con `tabindex="-1"`; una persona nunca los ve.
- **Un `<button>` que no es un botón de acción con texto**: la miniatura de una foto, la fachada de
  un video, una tarjeta o una fila entera clickeable, el encabezado ordenable de una tabla, un asa
  dibujada sobre un gráfico. `VBtn` trae alto, relleno y tipografía de botón y los rompería.
- **Texto que tiene que partirse en varias líneas** dentro de un control angosto: `VBtn` no parte.
- **Un combobox con su propio modelo de teclado** (la paleta de búsqueda).

`<details>` no se cuenta en ese test porque tiene el suyo. El mismo día, por decisión del dueño, todo
plegable pasó a ser un panel de Vuetify (`CollapsibleSection` para un bloque, `VExpansionPanels` para
una lista), con el contenido en el HTML por `eager` y un solo aspecto en `assets/css/collapsibles.css`.
Lo vigila `tests/unit/collapsiblesVuetify.test.ts`, que deja como `<details>` sólo tres menús
desplegables. Lo que se resignó a sabiendas: abrir antes de hidratar y que el buscador del navegador
despliegue un panel cerrado.

## 5. Las tablas

Recorridas las 312 rutas estáticas en producción el 30/11 (547 tablas), midiendo cada tabla contra
su envoltorio:

- a 360 px se deslizaban 10 tablas en 5 rutas que el trinquete estático no veía;
- a 740 px (el teléfono acostado), 36 tablas en 26 rutas.

Tres salidas, en orden de preferencia: `VDataTable` para registros (ordena y se apila sola hasta
960 px); `cu-mobile-cards` más `cu-stack-md` para una tabla chica o explicativa que no entra entre
600 y 960 px; o hacer que entre, sacando un `nowrap` o un `min-width` propio.

Qué se hizo con las 31 páginas donde algo se deslizaba o se cortaba:

- **11 tablas pasaron a `VDataTable`** (de 23 a 34 en el sitio): brechas, cruces, cotizaciones por
  país y fuentes de `/cotizaciones-de-la-region`; la comparativa de `/que-empresa-abrir-uruguay`;
  casas de `/analiticas`; modelos de monopatines y de bicicletas; emisores de
  `/clonacion-de-tarjetas-uruguay`; fuentes de `/origen-del-trafico`; tramos de precio del sommier.
  El valor de la fila es el número crudo y el slot lo formatea, así ordena bien.
  La fila apilada de Vuetify reparte cada celda en dos mitades, rótulo y valor. Dos columnas piden
  otra cosa desde sus `headers`, con `cellProps`: la del nombre del registro (`cu-cell-title`: ancho
  entero y sin el rótulo «Modelo», que no informa) y una de prosa (`cu-cell-prose`: rótulo arriba,
  texto desde la izquierda). Las dos reglas viven una vez en `responsive-tables.css`.
- **36 tablas en 17 archivos llevan `cu-stack-md`**: las que no tiene sentido ordenar (terminan en
  una fila de resumen, o son prosa) y las que viven dentro de `TableTools`.
- **El resto entró** sacando lo que la ensanchaba: un `min-width` de 780 o de 1.050 px en la tabla,
  anchos mínimos por celda, `nowrap` en encabezados.

`TableTools` muestra su menú «Ordenar» mientras la tabla está en tarjetas. Hasta este barrido eso era
«por debajo de 600 px»; con `cu-stack-md` es hasta 960. Sin ese cambio una tabla apilada dentro de
`TableTools` no se podía ordenar de ninguna forma entre 600 y 960 px.

`/tiendas-online-uruguay` se probó como `VDataTable` y se devolvió a `TableTools` con
`cu-stack-md`: `VDataTable` trae búsqueda y orden, pero no los filtros por columna que la página ya
ofrecía. Un `VDataTable` con esos filtros es trabajo aparte (ver 7).

Dos causas que no eran una tabla: `/privacidad` se ensanchaba 14 px por una URL escrita como texto de
un enlace (una palabra sin punto de corte), y las celdas cortadas de monotributo y de sueldo líquido
eran rótulos de tarjeta más anchos que la tarjeta; se acortó el rótulo, el encabezado de la columna
conserva el texto entero.

## 6. Lo que encontró la suite e2e después del merge

La suite e2e (Playwright) no bloquea el merge y termina unos 25 minutos después. El barrido pasó
lint, los tests unitarios y una pasada en navegador por las 73 páginas tocadas, se publicó, y la
suite le encontró después nueve fallas nuevas. Cuatro eran defectos de la página; las otras, specs
que seguían buscando el control de antes. Todo quedó arreglado el mismo día (#514, #515, #519), y
la suite terminó con menos fallas que antes del barrido (16 contra 21, ninguna atribuible).

Los cuatro defectos, que son las cuatro cosas a mirar en el próximo reemplazo:

- **Un `VSelect` con modelo `''` esconde su placeholder.** Para Vuetify una cadena vacía ya es una
  elección. El estimador de alquileres dejó de mostrar «Elegí un barrio» y «Cargando zonas…»; el
  `<select>` nativo lo mostraba con su `<option value="">`. El modelo vacío se pasa como `null`.
- **Tres `VBtn size="large"` en fila no bajan de unos 82 px cada uno.** A 320 px las respuestas de
  la encuesta de `/alquileres-uruguay` hacían la tarjeta 16 px más ancha que su columna. La pasada
  en navegador medía a 390 px y no lo vio; el spec mide a 320.
- **`VTextField` pone el `role` en el `<input>` y también en su envoltorio.** El campo «Dirección
  o esquina», un combobox ARIA propio, quedó con dos combobox, uno sin `aria-expanded`. Volvió a
  ser un `<input>` nativo y está en `KEEP`.
- **Una tabla que sólo existe con datos del visitante no la ve ninguna medición.** La comparación
  de «Mis guardados» (una columna de 190 px por vivienda: 726 px en una pantalla de 333) no entra
  en el test de plantillas, porque sus columnas salen de un `v-for`, ni en el rastreo de
  producción, porque sólo aparece al guardar propiedades. Ahora es una tarjeta por propiedad por
  debajo de 960 px.

Por eso un cambio de controles o de disposición en páginas con spec e2e se abre en borrador: el
borrador corre la suite y no se mergea solo. Se comparan sus fallas con las de la corrida anterior
(la suite tiene fallas viejas, así que el total no dice nada) y recién entonces se pasa a listo.

Para ver una página como la ve un visitante nuevo, y no con las preferencias guardadas de quien
mide, sirve un contexto de navegador limpio (incógnito): ahí aparece la encuesta que el propio
perfil tiene pospuesta, y se pueden guardar propiedades sin tocar los datos de nadie.

## 7. Qué falta

Nada de lo que este documento contó como deuda de controles: `DEBT` de
`nativeControls.test.ts` está vacío en sus cinco etiquetas desde el 2/12/2026 (el último era el
botón «Sacar» de `MovilidadCompareTable.vue`, ahora un `VBtn` de texto). Lo que sigue a mano
está en `KEEP`, con su motivo. La sección 9 cuenta qué se hizo con los avisos y las tarjetas, y
la decisión que queda abierta.

Lo que este documento listaba acá como deuda de diseño previa, el borde de color de un solo lado,
se pagó el 1/12/2026 en un barrido propio: eran 93 declaraciones en 63 archivos (no los 59 del
primer conteo, que no veía las franjas disfrazadas de `transparent` ni de sombra interior), más una
barra dibujada con `::before` en los títulos de las herramientas. Qué va en su lugar está en
DESIGN.md, «The No Side Tab Rule», y `tests/unit/noSideTab.test.ts` falla si vuelve una. Con él se
fueron los radios de 14 px de `/cuanto-sale-transferir-un-auto-uruguay`.

## 8. El barrido de tablas del 1/12/2026

Las dos primeras líneas de «Qué falta» se pagaron juntas.

**Las 105 `<table>` nativas.** 96 pasaron a `<VTable>` y 3 a `<DataTableTools>` (estaban dentro de
`TableTools`). Con la etiqueta se fue de cada página lo que reimplementaba a la biblioteca: relleno
de celdas, líneas entre filas, tipografía del encabezado, `border-collapse`, y los envoltorios cuyo
único trabajo era el scroll de costado, que `VTable` ya trae. Quedó lo que es de los datos de cada
tabla: alineación, anchos, una fila destacada, un total.

Seis se quedan nativas, con motivo escrito en `KEEP` de `nativeControls.test.ts`: el almanaque de
feriados (una grilla de siete columnas, no registros), el recuadro para incrustar, el panel del
gráfico de `/analiticas` y tres grillas de comparación cuyo encabezado va pegado a la página o
cuya caja se recorre con el teclado, que la caja con scroll propia de un `VTable` rompería.
`DEBT.table` quedó vacío.

**`TableTools` → `DataTableTools`.** Las 22 tablas que lo usaban, en 18 páginas, ya armaban sus
filas con un `v-for` sobre datos, así que ninguna necesitaba un componente que leyera el DOM. El
nuevo es el `VDataTable` de Vuetify (`VDataTableServer`, porque ordena y filtra él y no la tabla)
con buscador y filtros encima. El orden es un clic en el encabezado; apilada, el selector
«Ordenado por» que trae Vuetify (el componente no agrega un botón propio: se probó, y eran dos
controles para lo mismo). La regla
que cuesta si se saltea: buscar, filtrar y ordenar leen lo que la celda DICE, y eso ahora lo
declara cada columna con `text`. `TableTools` se borró.

**Cómo se midió.** En el servidor de casa y en la PC de trabajo no había memoria para un servidor de
desarrollo ese día, así que se midió en el CI, contra el build de producción que la suite e2e ya
compila: `tests/e2e/table-audit.spec.ts` abre cada página estática con una tabla a 360 y a 740 px,
mide si alguna se puede deslizar de costado y, con la entrada `shots`, guarda una captura de cada
una. Queda como red permanente de la regla, que hasta ese día se medía a mano.

## 9. Avisos y tarjetas hechos a mano (2/12/2026)

La sección 7 hablaba de «unos 600 elementos» detectados por nombre de clase (`note`, `callout`,
`box`…). Contados por FORMA —un elemento HTML común cuya clase, en el `<style>` de su archivo, le
da fondo y relleno, más borde o radio— son 246: la mayoría de los 600 eran párrafos de nota sin
caja, que no tienen nada que reemplazar.

**19 cajas con color de estado** (fondo de `warning`, `error`, `success` o `info`). Son un
`VAlert` hecho a mano, y 11 pasaron a serlo: la salvedad de la comparación de autos, el ahorro de
la vista rápida, el error del buzón, el aviso de app no oficial, los dos de equipar la casa, la
nota de productos, el cerrojo de salida, el «Ojo» de las tarjetas sin recibo, la oportunidad de una
computadora y los números mal de comprar en cuotas. Con el componente llegan el contraste que
`critical.css` ya le corrige a los avisos tonales en los dos temas y el ícono del tipo; se va de
cada página el fondo, el relleno, el radio y el `display: flex` que acomodaba el ícono. Donde la
caja no tenía ícono va `color` y no `type`, para no sumarle uno.

Ocho se quedan como están, porque no son un mensaje:

- `.red-flags` (`/alquilar-en-uruguay`): el contenedor de una lista, con un `VAlert` propio abajo.
- `.honest-gap` y `.mercosur-section`: secciones enteras de la página, con título y acción.
- `.sale-detail__conditions`: una sección de la ficha de venta, en serie con las demás.
- `.rental-page__safety` y `.rental-page__stay`: la ficha de alquiler tiene su propia familia de
  notas (`rental-page__note`); pasar dos de ellas la partiría.
- `.anomaly-report` y su marca en el teléfono: `/analiticas`, que es un tablero con diseño propio.

**227 cajas neutras** en 124 archivos: tarjetas y paneles. **No se convierten**, y el motivo es de
la biblioteca, no de tiempo:

- La tarjeta del sitio tiene 12 px de radio y un filete de 1 px. La escala de radios de Vuetify es
  4, 8 y 24: no hay 12. Por eso las 1.591 `VCard` que ya existen también llevan su radio y su
  borde en el CSS de cada página.
- El relleno tonal del sitio es del 2 al 4 %; `variant="tonal"` de Vuetify tiñe al 12 %.
- Con eso, cambiar `<article class="x-card">` por `<VCard class="x-card">` deja el mismo CSS
  escrito y le suma un componente a cada tarjeta, en listas que dibujan decenas: costo sin mejora.

**La decisión se tomó el 3/12/2026: sí, sólo el radio.** Toda `VCard` sale con 12 px (16 en un
diálogo) desde la capa `vuetify-overrides.cu-cards` de `critical.css`. El borde no entró: sigue
siendo decisión de cada superficie. Lo que sigue era el planteo:

La decisión era de diseño y era una sola: que la tarjeta del sitio viva en la
configuración. Sería una regla en la capa `vuetify-overrides` (`.v-card` con 12 px) más un
`border` por defecto donde corresponda, y recién entonces cada página podría borrar su radio y su
borde, y las 227 cajas a mano tendrían a qué convertirse. Cambia el aspecto de toda `VCard` que hoy
no declara su radio (salen con los 4 px de fábrica), así que antes hay que medir cuántas son y
mirarlas.

Lo que sí salió del inventario:

- **Una caja invisible en el tema claro.** De las 37 cajas con blanco o azul marino literal, 36
  están en una franja siempre oscura (`.on-dark`) o tienen su regla para el claro.
  `.rec-box` de `/dolar/records` no: fondo y borde en blanco al 4 y al 8 %. Ahora usa las tintas
  del tema.
- **La escala de radios se había corrido otra vez.** 62 declaraciones fuera de 4 / 8 / 12 / 16:
  36 de 14 px, 14 de 10, 9 de 6 y tres píldoras escritas como la mitad del alto. Volvieron a la
  escala y `tests/unit/radiusScale.test.ts` las cuenta (DESIGN.md, «Shapes»).
- **Tres barras animaban `width`**, que rehace el layout en cada cuadro. Las dos que son un
  relleno dentro de una pista crecen ahora con `transform`; la de distribución, que son tramos
  repartiéndose el ancho, perdió la transición.

## 10. Una sola tabla (3/12/2026)

Pedido del dueño con capturas de `/prestamo-sin-recibo-de-sueldo-uruguay` en el teléfono: línea doble a
la izquierda del buscador, «5 de 14 filas · VER TODAS» pegado al marco, «Ordenado por» suelto en un
hueco. Aprobó la comp con una condición: que las etiquetas no desparejen las filas.

**Causa.** `DataTableTools` no tenía marco ni relleno propios y cada página le ponía el suyo (una
`VCard` con borde, un `div`, nada). Y la fila apilada de fábrica de Vuetify es un renglón por dato, sin
encabezado: 261 px por registro.

**Qué quedó.**

- `components/DataTableTools.vue` trae marco, barra, ficha apilada, hojas de filtros y de orden, y pie.
  Lo usan las 25 tablas que ya lo tenían y 25 `VDataTable` más (`:tools="false"` en las cortas).
- `assets/css/responsive-tables.css` es una piel y una geometría para todas: `VTable`, `VDataTable` y
  el componente. Cada distancia es un token `--cu-table-*`.
- 14 `VDataTable` siguen sueltos porque traen paginación, buscador o estado propios (histórico,
  sucursales, pizarra, marcas con descuento, modelos de monopatín y bicicleta, tráfico). Toman la
  misma piel.
- 175 primeras celdas de tablas a mano perdieron un rótulo que no informaba («Concepto» arriba del
  concepto): en la ficha son el encabezado.

**Cosas que muerden.**

- Las capas de CSS en `nuxt dev` no tienen el orden de producción: la piel de escritorio (encabezado,
  relleno) sólo se juzga en un build. La ficha apilada va fuera de capa y sí se ve igual.
- Una utilidad de Vuetify (`d-md-none`) pierde contra `display: flex` de un `<style scoped>`: la barra y
  el pie del componente se esconden con su propia clase.
- La fila apilada de Vuetify trae `align-items: center` en la celda: una celda `flex` tiene que
  declarar `stretch`.

## Cómo se vuelve a medir

- El censo estático: contar las cinco etiquetas en el `<template>` de cada `.vue`, como hace
  `audit()` en `nativeControls.test.ts`.
- Las tablas: en el navegador, a 360 y a 740 px, `table.scrollWidth` contra el `clientWidth` de su
  envoltorio (`.v-table__wrapper` o el padre), y cada ancestro con `overflow-x: auto`. El desborde
  de la página da 0 aunque la tabla se deslice adentro.
- El aspecto: censo de clases `v-<componente>--variant-*` y `--density-*` antes y después del
  cambio, esperando la hidratación y recorriendo la página entera.
