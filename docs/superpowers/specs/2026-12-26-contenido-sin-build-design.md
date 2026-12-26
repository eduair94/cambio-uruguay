# Publicar contenido sin compilar el sitio

Fecha: 26/12/2026. Pedido del dueño: publicar páginas de contenido (la de patente de autos antiguos y
eléctricos es la primera) sin un deploy completo, con JSON y componentes, aplicado a las páginas de ese
tipo que ya existen y sin cambiar nada de lo que hoy anda.

## El problema

Una coma en una guía paga lo mismo que una función nueva: `nuxt build` (~6 min y casi toda la memoria
del runner), subida, swap, recarga de cuatro workers y purga de la caché. Las 183 guías ya son datos (el
tipo `Guide`, dibujado por una sola página); lo único que las ata al build es que viajan adentro.

Cómo se usa: `docs/app/CONTENIDO_SIN_BUILD.md`.

## La decisión

**El repositorio sigue siendo la única fuente. Lo que cambia es cómo llega el contenido al sitio.**

1. Cada publicación convierte el catálogo en un JSON (`app/.data/contenido/catalogo.json`) en el servidor.
   Lo arma `scripts/publish-content.mjs`, que ejecuta los módulos del catálogo: una guía que interpola
   una constante (`${BPC}`) sale con su valor, no congelada a mano.
2. El sitio lee ese archivo (`server/utils/liveContent.ts`, mira la fecha cada 5 s) y lo usa en lugar
   de lo compilado. **Sin archivo, o con uno roto, usa lo compilado**: es el sitio de hoy.
3. La huella que decide si hay que compilar deja afuera los archivos de contenido
   (`scripts/content-paths.txt`). Un PR que sólo toca contenido no compila: valida, escribe el JSON y
   purga la caché. Uno que toca además una línea de código compila como siempre.

### Por qué no la base de datos

`/actualidad` publica por API a Mongo, y para noticias está bien. Para las guías habría dos fuentes (el
código y la base) que se separan, un secreto más y páginas que dependen de que Mongo conteste. Con el
archivo no hay nada de eso: volver atrás es revertir el commit, los tests siguen leyendo el catálogo en
cada PR y con la base caída las guías se ven igual.

### Por qué no una ruta comodín en la raíz

Una página `/[slug]` recibiría cada URL inventada del sitio (hoy son 404 sin trabajo), volvería válida
cualquier ruta de un segmento para los tests de enlaces y para compartir, y competiría con los prefijos
de idioma. Una página nueva sin deploy vive en `/guias/<slug>`, una ruta que ya existe. Las páginas de la
raíz que ya existen conservan su archivo, que queda en una línea.

## Qué se puede escribir en JSON

- **Una guía** (`app/contenido/guias/<slug>.json`): el tipo `Guide` de siempre, con un campo nuevo y
  opcional. `sections[].blocks` son componentes: `text`, `list`, `steps`, `table`, `note`, `stats`,
  `norm` (la cita textual de una norma) y `component` (un componente del sitio, por nombre, de una lista
  cerrada). Su tema va en `app/contenido/temas.json`.
- **Una página de la raíz** (`app/contenido/paginas/<slug>.json`): lo que lleva `<ContentPage>` más las
  secciones con los mismos bloques. Su `.vue` es `<JsonPage :page="…" />`.

El texto lleva `**negrita**` y `[enlaces](/ruta)`, nunca HTML.

## A qué páginas se aplica

| Grupo | Cuántas | Qué se hace |
| --- | --- | --- |
| Guías (`/guias/<slug>`) | 183 | Todas. No cambia ningún texto ni el dibujo: cambia por dónde llegan |
| Páginas con `<ContentPage>` y texto fijo | 3 | `/bono-escolar-uruguay`, `/uruguay-abraza-asignacion-unificada` y `/ayuda-si-te-quedas-sin-techo-uruguay` pasan a datos. El HTML se comparó antes y después: queda igual |
| Páginas con `<ContentPage>` y calculadora, buscador o dato en vivo | 15 | Quedan como están. `component` permite pasarlas de a una cuando haya que reescribirlas |
| Páginas viejas armadas a mano, de texto fijo | ~28 | Quedan como están: pasarlas cambia su maquetado, y el pedido es que se vean igual |
| Directorios, herramientas, datos en vivo, cuenta | el resto | No es contenido |

## Qué no cambia

- **Sitemap**: las mismas URLs. Lee el catálogo vivo, así una guía nueva entra y una corregida lleva su
  fecha. Si el archivo falta, sale el catálogo compilado; nunca una lista más corta.
- **SEO**: la página escribe el mismo título, canónica y JSON-LD con los mismos datos.
- **Traducción, búsqueda por IA (RAG), llms.txt**: leen el HTML y el sitemap; no se enteran.
- **Tests**: el catálogo se sigue importando igual, así que los de siempre corren en cada PR.

## Lo que espera al próximo build

Una guía nueva aparece enseguida en su URL, el índice `/guias` y el sitemap. En el menú, el buscador, el
mapa del sitio y la página de su tema entra con el siguiente build completo, que en este repo es cosa de
horas.

## Fallas y qué pasa

| Falla | Resultado |
| --- | --- |
| El archivo no está, no se puede leer o no tiene la forma esperada | Se usa lo compilado y se avisa en el log |
| El contenido no pasa la validación al publicar | No se escribe; el run queda en rojo; el sitio sigue con lo anterior |
| Falla la publicación después de un deploy completo | El archivo viejo dice sobre qué build se publicó (`base`), así que el build nuevo lo ignora solo |
| Alguien suma a la lista un archivo que otra página usa | `contentPaths.test.ts` falla: esa página quedaría vieja sin aviso |
