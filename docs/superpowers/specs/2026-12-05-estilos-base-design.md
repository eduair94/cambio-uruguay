# Estilos: tokens, primitivas y trinquete (diseño)

Pedido del dueño (5/12/2026): refactor completo del SCSS, los estilos propios y los componentes para
sacar código duplicado y basura, con buenas prácticas de UI/UX y de hojas de estilo, sin romper nada
del diseño, y que se pueda mantener y escalar con una IA.

## Lo medido (5/12/2026, `main` a336e22)

- 684 archivos con estilos, 74.537 líneas, 12.616 reglas. 672 SFC con `<style>`; los globales
  (`assets/css/*`) son 3.300 líneas ya ordenadas en capas (`cu-reset`, `cu-panels`, `cu-tables`…).
- La duplicación NO está en los globales: está en las páginas, que reimplementan las mismas ~15
  piezas una y otra vez, cada una con su par oscuro/claro escrito a mano:
  - párrafo de entrada `.lead` (≈50 páginas), con `rgba(255,255,255,.82)` + `.v-theme--light .lead`;
  - recuadro `rgba(255,255,255,.03)` / borde `.08–.09` / 12 px + su par claro (≈50 páginas);
  - kicker `.eyebrow` (13), lista de fuentes `.sources-list` (≈30), aviso azul `.cta-*` (22),
    `.sr-only` propio (36 archivos, cuando Vuetify ya trae `d-sr-only`), campo trampa (5),
    enlace estirado `::after` (6), cifra tabular a la derecha (10), fórmula `.term` (8)…
- No hay tokens de espaciado, radio ni tipo: `12px` de radio escrito 558 veces, 166 tamaños de
  letra distintos, 499 colores literales.

## Intención

Que el estilo de una pieza repetida se escriba UNA vez, que el modo claro salga de un token y no de
una regla espejo, y que una IA (o una persona) que escribe una página nueva encuentre el catálogo en
un solo lugar y no pueda volver a copiar la pieza sin que la CI lo diga.

## Objetivos / no objetivos / anti-objetivos

- **Objetivos:** tokens de diseño en CSS (radio, espacio, tipo, tintas y superficies por tema);
  una hoja de primitivas `cu-*` para las piezas repetidas; migrar las páginas a esas primitivas;
  un trinquete que cuente la deuda y sólo la deje bajar; una guía corta para agentes.
- **No objetivos:** rediseñar nada; cambiar el sistema de capas existente; tocar los globales que
  ya están bien (`collapsibles`, `dialogs`, `records`, `responsive-tables`); migrar a MD3; tocar
  el CSS de componentes que resuelven algo único.
- **Anti-objetivos:** cualquier cambio que se vea. Una normalización se acepta sólo si la diferencia
  es imperceptible (≤ 0,02 de alfa en un fondo o borde de recuadro) y queda listada en el PR.

## Enfoques considerados

1. **Mixins/`@extend` de SCSS por pieza.** Saca la duplicación del fuente pero no del CSS emitido,
   obliga a `lang="scss"` en 600 bloques y no da un nombre de clase que el HTML pueda llevar. No.
2. **Clases utilitarias tipo Tailwind.** Choca con Vuetify (que ya trae utilidades) y con la regla
   del dueño de usar las primitivas del framework. No.
3. **Tokens + primitivas semánticas globales + trinquete (elegido).** Vuetify sigue siendo la base
   (sus utilidades `d-sr-only`, `mb-4`, `text-*` se usan donde existen); lo que Vuetify no trae y el
   sitio repite vive en `assets/css/primitives.css` con nombre `cu-*`; los valores vienen de
   `assets/css/tokens.css`. Es el patrón que el sitio ya usa para `cu-actions`, `cu-btn-grid` y
   `cu-panels`, así que no hay un estilo nuevo que aprender.

## Diseño

- `tokens.css` (primero en `nuxt.config` `css`): `:root` con `--cu-radius-*`, `--cu-space-*`,
  `--cu-font-*` (la escala de DESIGN.md) y `--cu-measure`; y bajo `.v-theme--dark` /
  `.v-theme--light` las tintas y superficies por tema (`--cu-ink-lead`, `--cu-panel-bg`,
  `--cu-panel-stroke`…). Un token por rol, nunca por página.
- `primitives.css`: SIN capa, una clase por selector (especificidad 0,1,0), para que se comporten
  como el CSS con alcance que reemplazan y para que la regla propia de una página (0,2,0) siga
  ganando cuando la página se aparta.
- Migración: por archivo, se borra la regla duplicada, se pone la clase `cu-*` en la plantilla y
  queda en la hoja sólo lo que aparta a esa página (otro color de borde, otro margen).
- Trinquete `tests/unit/styleDebt.test.ts`: cuenta por archivo los pares espejo
  `.v-theme--light X` de piezas que ya tienen token, los `.sr-only` propios y los bloques que
  duplican una primitiva; la cifra declarada tiene que dar EXACTA (baja con cada migración, no sube).
- Guía para agentes: `docs/app/ESTILOS.md` + una línea en `app/AGENTS.md` y en DESIGN.md.

## Verificación

Diff de estilos computados: un spec de Playwright (`tests/e2e/style-snapshot.spec.ts`, sólo corre
cuando se lo pide por nombre) abre las rutas tocadas a 360 y 1280 px, en tema claro y oscuro, con
movimiento reducido, y guarda el `getComputedStyle` de cada elemento visible. Se corre en el CI
(workflow E2E por `workflow_dispatch`, build de producción, artefacto) sobre `main` + spec y sobre
la rama; las diferencias se comparan y cada una tiene que estar en la lista de normalizaciones.

## Lo que queda para después

Olas siguientes con el mismo método: tipografía de títulos de sección, grillas de tarjetas, fichas
de directorio (`ListingCard` ×5), colores literales que no son de recuadro. El trinquete marca dónde.
