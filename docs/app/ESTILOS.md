# Cómo escribir estilos en el app

Guía corta para quien escribe o cambia una página (persona o agente). El porqué del aspecto está en
`DESIGN.md`; acá está el CÓMO. Leela antes de escribir un `<style>`.

## El orden de búsqueda

Antes de escribir una regla, en este orden:

1. **Una prop de Vuetify.** El aspecto por defecto ya está en `app/utils/vuetifyDefaults.ts`
   (campos con borde, tarjeta plana, aviso tonal…). No se repite: una página escribe sólo lo que la
   aparta.
2. **Una utilidad de Vuetify.** Espacio (`mt-0`, `mb-4`, `ga-2`), tipo (`text-body-2`,
   `font-weight-bold`, `text-none`), flex (`d-flex`, `flex-wrap`, `align-center`), oculto para
   lectores de pantalla (`d-sr-only`). Nunca un `.sr-only` propio.
3. **Una primitiva `cu-*`** (`app/assets/css/primitives.css`, catálogo abajo).
4. **Un componente** que ya existe (`DataTableTools`, `CollapsibleSection`, `RecordCard`,
   `RowList`, `StepList`, `DialogHeader`, `FamiliaNav`…). Ver DESIGN.md, «Components».
   Una página de contenido entera: `ContentPage` y sus piezas (`PAGINAS_DE_CONTENIDO.md`).
5. **Recién entonces, CSS con alcance** en el componente, y sólo para lo que es de ESE componente
   (su grilla, su foto, su estado). Los valores salen de los tokens.

## Tokens (`app/assets/css/tokens.css`)

| Token                                                      | Valor                                              | Para                                                                                                             |
| ---------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `--cu-radius-xs/sm/md/lg/pill`                             | 4 / 8 / 12 / 16 / 999 px                           | controles / compactos / tarjetas y paneles / destacados / píldoras                                               |
| `--cu-space-1…6`                                           | 4 / 8 / 12 / 16 / 24 / 40 px                       | gaps y rellenos                                                                                                  |
| `--cu-section-gap`, `--cu-block-gap`                       | 32 / 24 px; 40 / 32 desde 960                      | entre secciones; a cada lado de una línea fina y entre los bloques del final                                     |
| `--cu-card-gap`                                            | 12 px; 16 desde 600; 24 desde 960                  | el aire entre las tarjetas de un `VRow` (lo toma solo)                                                           |
| `--cu-font-label/meta/list/secondary/body/lead/title/stat` | .75 / .8 / .875 / .95 / 1 / 1.075 / 1.25 / 1.5 rem | la escala de DESIGN.md                                                                                           |
| `--cu-font-section/content/page`                           | los tres clamp de los títulos                      | los ponen `.cu-section-title`, `.cu-content-title` y `.cu-page-title`; una cifra destacada también puede usarlos |
| `--cu-anchor-offset`                                       | 80px                                               | dónde cae un ancla `#x`: debajo de la barra fija (ver abajo)                                                     |
| `--cu-ink-soft`                                            | blanco .82 / negro .76                             | texto de entrada atenuado                                                                                        |
| `--cu-panel-fill`, `--cu-panel-stroke`                     | blanco .03/.08 · negro .02/.08                     | panel tranquilo                                                                                                  |
| `--cu-primary-ink` (en `critical.css`)                     | azul de acción como TEXTO                          | letras azules                                                                                                    |
| `--cu-warning-ink`, `--cu-info-ink`, `--cu-success-ink`    | ámbar/teal/verde oscurecidos en claro (≥ 4,5:1)    | etiquetas y avisos en TEXTO de 12–13 px                                                                          |

Los tokens de color cambian solos con el tema: **no se escribe una regla espejo
`.v-theme--light X`** para un color que tiene token. Un color de relleno, trazo o anillo sigue
siendo `rgb(var(--v-theme-…))`; uno de texto azul es `var(--cu-primary-ink)`, y uno de texto
ámbar, teal o verde, `var(--cu-warning-ink)` / `--cu-info-ink` / `--cu-success-ink` (los del tema
no llegan a 4,5:1 sobre blanco a 12 px).

**Anclas dentro de la página.** La barra de arriba es fija, así que `critical.css` le da a todo
`id` dentro de `.v-main` un `scroll-margin-top: var(--cu-anchor-offset)` con especificidad cero
(`:where()`): un `href="#x"` nuevo ya cae debajo de la barra sin escribir nada. En una página con el índice de
secciones (`listing/SectionNav`) el token vale 136px solo: son dos barras. Un componente que
queda bajo una barra más alta (filtros pegajosos, pestañas) escribe su propio `scroll-margin-top`,
que gana.

**Una barra pegajosa bajo la del sitio** va con `top: var(--cu-header-offset)` y
`transition: top var(--cu-header-motion)`, nunca `top: 64px`: en el teléfono la barra del sitio se
esconde al bajar (`composables/useSiteHeader.ts`) y el número fijo deja un hueco de 64 px por el que
se ve pasar la lista. El token vale 64px o 0px. Tampoco `--v-layout-top` de Vuetify: el servidor la
manda en 0. Un `scroll-margin-top` sí cuenta siempre con la barra a la vista. Lo vigila
`tests/unit/siteHeader.test.ts`.

**Blanco con transparencia es un valor del tema oscuro.** `rgba(255, 255, 255, .03)` de fondo o
`.08` de borde es blanco sobre blanco en el tema claro: el recuadro desaparece. Para un recuadro va
`.cu-panel` o los tokens `--cu-panel-fill` / `--cu-panel-stroke`; para una línea de tabla o un
borde con otra opacidad, `rgba(var(--v-border-color), a)` (blanco en oscuro, negro en claro, el
mismo número). La excepción es un bloque oscuro en los dos temas (un héroe, una foto, lo
que en la plantilla lleva la clase `.on-dark`): esa regla lo declara con un comentario
`/* on-dark */` como primera línea.

Un acento de tema (`rgba(var(--v-theme-warning), .5)`) se lee en los dos temas: **no se le pone
encima una regla `.v-theme--light X { border-color: … }`** que lo apague (veinte guías lo tuvieron
apagado en claro hasta el 5/12/2026).

## Primitivas (`app/assets/css/primitives.css`)

| Clase                | Qué es                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `.cu-panel`          | recuadro tranquilo: fondo, borde de 1 px, radio 12                                                                             |
| `.cu-callout`        | caja azul que manda a una herramienta o página relacionada                                                                     |
| `.cu-lead`           | párrafo de entrada (1.075rem, 1.65)                                                                                            |
| `.cu-ink-soft`       | tinta atenuada en los dos temas (con `.cu-lead` en las guías)                                                                  |
| `.cu-eyebrow`        | kicker azul en mayúsculas sobre un título                                                                                      |
| `.cu-list`           | sangría de una lista dentro del texto                                                                                          |
| `.cu-sources`        | lista «Fuentes» al pie (con `.cu-list`)                                                                                        |
| `.cu-sources-stack`  | fuentes como columna de enlaces sin viñetas                                                                                    |
| `.cu-band`           | cabecera azul con letra blanca (degradé `--cu-band-fill`, legible en los dos)                                                  |
| `.cu-num`            | cifra en tabla o desglose: tabular, a la derecha, sin cortar                                                                   |
| `.cu-term`           | un término de una fórmula                                                                                                      |
| `.cu-formula`        | la línea de una fórmula: términos y `.cu-formula-op` (operadores) en fila                                                      |
| `.cu-term-law`       | el término que fija la ley; `.cu-term-result`, el que obtiene el lector                                                        |
| `.cu-note`           | nota corta donde iría una lista (todavía no hay datos, nada que comparar)                                                      |
| `.cu-honeypot`       | campo trampa para bots (nunca `display: none`)                                                                                 |
| `.cu-stretched-link` | enlace cuyo clic cubre toda su tarjeta (la tarjeta lleva `position: relative`)                                                 |
| `.cu-link`           | enlace tranquilo: tinta de enlace, semibold, sin subrayado (en el `<a>`)                                                       |
| `.cu-links`          | lo mismo para todos los `<a>` de un contenedor (listas, HTML inyectado)                                                        |
| `.cu-icon-link`      | enlace con su ícono en el encabezado de una página (se suma a `.cu-link`)                                                      |
| `.cu-target`         | control suelto (un «ver más», un botón de orden): 24 px de alto como mínimo                                                    |
| `.cu-list-reset`     | lista de maquetación: sin viñetas, margen ni sangría                                                                           |
| `.cu-surface`        | tarjeta sobre el color de superficie con borde fino (grillas, libros)                                                          |
| `.cu-cover`          | imagen que llena su caja recortando (`object-fit: cover`)                                                                      |
| `.cu-compare-keys`   | los tres colores que identifican a cada modelo en `cars/compare/*`                                                             |
| `.cu-edge-fade`      | fila que se desliza de costado: desvanece el borde que tiene más (`useScrollEdges`)                                            |
| `.cu-scroll-stable`  | caja con scroll propio (columna de filtros): reserva el lugar de la barra, fina, para que abrir un grupo no angoste los campos |
| `.cu-page-title`     | H1 editorial (clamp 1.55–2.5rem, 800, balanceado)                                                                              |
| `.cu-section-title`  | H2 editorial (clamp 1.35–1.75rem, 700, 1.2)                                                                                    |
| `.cu-content-title`  | título que es contenido: un producto, un comercio (clamp 1.5–2.125rem, 300)                                                    |
| `.cu-block-title`    | H2 de un bloque de ficha o herramienta (1.25rem, 700, 1.3; sin margen)                                                         |
| `.cu-listing-title`  | H1 de la ficha de un aviso, junto a `cu-section-title`: sin margen, parte palabras                                             |
| `.cu-listing-price`  | lo que pide el aviso, la única cifra grande (clamp 1.5–2.125rem, 800, 1.15)                                                    |
| `.cu-gap-above`      | el aire arriba de una sección (`--cu-section-gap`), en vez de `mt-10`                                                          |
| `.cu-gap-below`      | lo mismo debajo, en vez de `mb-10` o `mb-12`; una de las dos por página                                                        |
| `.cu-tail-block`     | un bloque del pie que pone el layout: línea fina y 24 adentro                                                                  |
| `.cu-tail-lead`      | la bajada de ese bloque (0.875rem, tinta media)                                                                                |

Para apartarse, la página agrega su clase y una regla con alcance con SÓLO la diferencia:

```vue
<div class="cu-panel warn-card">…</div>
<style scoped>
.warn-card {
  border-color: rgba(var(--v-theme-warning), 0.5);
}
</style>
```

### Reglas de la hoja de primitivas

- Sin `@layer` y una clase por selector: se comportan como el CSS con alcance que reemplazaron
  (ganan a Vuetify y a sus utilidades; la regla propia de la página, 0,2,0, les gana a ellas).
- Sin márgenes salvo que la pieza los tenga siempre. Un `<p>` conserva el `1em` del navegador (el
  sitio no lo resetea): si una página lo quiere en cero escribe `mt-0` en la plantilla.
- Una primitiva nueva entra sólo cuando la misma pieza ya está copiada en tres o más archivos, y en
  el mismo commit se migran esas copias. `tests/unit/stylePrimitives.test.ts` exige que esté en
  esta tabla.

## Tarjeta de aviso (`app/assets/css/listing-cards.css`)

La tarjeta de los directorios de avisos (autos, motos, computadoras, cortadoras, equipar la casa,
monopatines y bicicletas). La LISTA de un directorio va siempre en `cu-listing-grid`, la única grilla
(la de autos: columnas de 210 px y 16 de aire desde 600 px); `--homes` las pide de 280 px y `--rows`
de 520 px. Adentro de ella, entre 360 y 599 px, **la foto va primero**: a todo el ancho y 4:3
(pedido del dueño, 22/12/2026; alquileres desde el 4/12), **dentro de una caja con borde y con 16 px
entre avisos** (pedido del dueño, 27/12/2026: sin caja no se entendía dónde terminaba un aviso y
empezaba el siguiente). Debajo de la foto el texto usa todo el ancho: los datos cortos en pastillas
(`directory/CardFacts`), los que llevan rótulo en dos columnas (`__specs`) y un pie con filete
(`__foot`) que junta el lugar y la fuente con la acción. Es la
regla para toda lista de avisos («siempre», 26/12/2026): también los «parecidos» del pie de una ficha van
en la grilla, y los rankings de lo más visto, con `photo` de `directory/ListingRow`. Fuera de ella y
abajo de 360 px, el teléfono sigue con la FILA compacta. La imagen
es `directory/CardImage` (foto, ícono si falta o falla, `whole` para la foto de tienda, `eager` en
el primer aviso). Hasta el 5/12/2026
cada directorio tenía una copia idéntica y las copias derivaban (la de motos había perdido el
`flex-grow` del cuerpo y su fuente no llegaba al pie).

| Clase                                                                     | Pieza                                                                                                                                           |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `.cu-listing-card`                                                        | el marco (en el `<article>`)                                                                                                                    |
| `__photo`, `__nophoto`, `__whole`                                         | la foto 4:3 / 3:2, el ícono sin foto y la foto entera sobre blanco                                                                              |
| `__body`                                                                  | la columna de datos                                                                                                                             |
| `__badges`, `__tag`, `__tag--drop/flag/plain`                             | etiquetas de radio fijo (teal, ámbar, atenuada)                                                                                                 |
| `__title`, `__price`                                                      | título a dos renglones y precio                                                                                                                 |
| `__meta`                                                                  | una línea de datos atenuada (lugar, km, fuente)                                                                                                 |
| `__source`                                                                | con `__meta`: la línea que va al pie de la tarjeta                                                                                              |
| `__facts`, `__fact`                                                       | los datos cortos (año, km, motor), de `directory/CardFacts`: una línea con «·»; pastillas en el teléfono                                        |
| `__specs`, `__foot`, `__where`                                            | envoltorios que sólo existen en el teléfono (`display: contents` en lo demás): datos con rótulo en dos columnas, pie con filete, lugar y fuente |
| `--product` (+ `__photo--product`, `__title--product`, `__meta--product`) | forma de producto: foto cuadrada en la fila y 4:3 en la tarjeta, título semibold, datos que envuelven                                           |
| `__pill`, `__pill--new/used/plain`                                        | qué ES el aviso (nuevo, usado, su tipo), relleno; `__tag` es una señal sobre su precio                                                          |
| `__move`, `__move--down/up`                                               | cómo se movió el precio del propio aviso                                                                                                        |

Lo que distingue a una tarjeta va en su propia clase y su estilo con alcance, con SÓLO la
diferencia (`car-card--row`, `pc-card__price` tabular, el título de autos sin cortar en
escritorio). Ninguna otra hoja escribe `.cu-listing-card…`: `tests/unit/listingCards.test.ts`.

## Lo que la CI vigila

- `tests/unit/styleDebt.test.ts`: copias de primitivas, espejos de tema y `.sr-only` propios que
  quedan por migrar, archivo por archivo. La cifra sólo baja: al migrar un archivo, se baja su
  entrada; una copia nueva pone la CI en rojo. También cuenta `darkOnlySurface` (blanco con
  transparencia de fondo o borde sin regla del tema claro ni comentario `on-dark`) y
  `lightHidesAccent` (la regla clara que apaga un acento). Las dos están en cero.
  Desde la ola 3 (5/12/2026) cuenta también las copias de `cu-link(s)`, `cu-list-reset`,
  `cu-surface`, `cu-cover`, `cu-page-title`, `cu-section-title`, `cu-sources(-stack)`, `cu-num`,
  `cu-term`, `cu-stretched-link` y el panel escrito con `on-surface`. Lo que queda en la línea base
  son reglas que no se migraron a propósito (la copia ganaba a otra regla que a la primitiva le
  ganaría, o la clase no se puede poner desde la plantilla: celdas de `VDataTable`, `:deep(img)`).
- `tests/unit/scopedStyles.test.ts`, `primaryInkToken.test.ts`, `resetsInLayer.test.ts`,
  `vuetifyDefaults.test.ts`, `nativeControls.test.ts`: las reglas anteriores, que siguen vigentes.

## Cómo probar que un refactor no cambió nada

`app/tests/e2e/style-snapshot.spec.ts` guarda el estilo computado de cada elemento visible de las
rutas de `style-snapshot.routes.json` a 360 y 1280 px en los dos temas. Se corre en el CI sobre la
base y sobre la rama (`gh workflow run e2e.yml --ref <rama> -f spec=tests/e2e/style-snapshot.spec.ts`)
y se comparan los artefactos. En `nuxt dev` el orden de las capas no es el de producción: el aspecto
fino se mide con el build de producción.
