# Contenido que se publica sin compilar

Las guías (`/guias/<slug>`) y las páginas cuyo texto es un dato salen al sitio sin `nuxt build`. Se
trabaja igual que siempre, por PR; lo que cambia es que un PR que toca sólo contenido no espera un
build: el deploy valida el catálogo, lo escribe en un archivo del servidor y purga la caché.

Diseño y alternativas descartadas: `docs/superpowers/specs/2026-12-26-contenido-sin-build-design.md`.

## Escribir

El texto lleva `**negrita**` y `[enlaces](/ruta)`, `https://…` o `tel:`; nunca HTML.

### Una guía nueva

1. `app/contenido/guias/<slug>.json`: los campos del tipo `Guide` (`utils/guides.ts`).
2. Su línea en `app/contenido/guias/index.ts`: `import` y `guideFile(…)` en la lista.
3. Su tema en `app/contenido/temas.json`: `{ "<slug del tema>": ["<slug de la guía>"] }`.
4. Un enlace desde el texto de otra guía (`INTERCONEXIONES.md`).
5. `npx vitest run guideMeasurementSlugs temaIndex -u`: regenera las dos listas que lleva el build.

Cada sección lleva `heading`, `body` y `blocks`. **Nada de bloques de texto densos** (pedido del dueño,
27/12/2026; `guideDensity.test.ts` lo vigila):

- `body` es la respuesta al título, en una o dos frases y texto plano (hasta 280 caracteres; el test
  corta en 420). Tiene que alcanzarle a quien lee sólo eso.
- El resto va en `blocks`: requisitos, casos y excepciones en `list`; lo que tiene orden, en `steps`; lo
  que se compara, en `table`; las cifras que se vinieron a buscar, en `stats`; lo que cuesta plata si se
  ignora, en una `note` (una por sección). `text` es para lo que de verdad es una explicación.
- La condición va pegada a lo que condiciona, y lo que ya dijo `body` no se repite.

### Una página de la raíz

Cuando la página es texto de punta a punta y necesita su propia URL: `app/contenido/paginas/<slug>.json`
(o `.ts` si calcula sus filas), con los campos de `JsonPage` (`utils/jsonPage.ts`), su línea en
`contenido/paginas/index.ts` y el archivo de la ruta:

```vue
<template>
  <JsonPage :page="page" />
</template>

<script setup lang="ts">
import source from "~/contenido/paginas/<slug>.json";
import { jsonPageFile } from "~/utils/jsonPage";

const page = jsonPageFile(source);
</script>
```

**La primera vez compila**, porque la ruta es código; las correcciones siguientes, no. Los registros
(menú, tema, tramo, libro de cambios) son los de `PAGINAS_DE_CONTENIDO.md`. Si tiene calculadora,
buscador o datos en vivo, es una página con `<ContentPage>`.

### Los bloques

| `type`       | Dibuja                    | Campos                                                    |
| ------------ | ------------------------- | --------------------------------------------------------- |
| `text`       | Uno o más párrafos        | `text` (párrafos separados por una línea en blanco)       |
| `list`       | `BulletList`              | `items`                                                   |
| `steps`      | `StepList`                | `steps: [{ title?, text }]`, `headings: false`            |
| `table`      | `FactTable`               | `headers: [{ title, align?, prose? }]`, `rows`, `caption` |
| `note`       | `KeyNote`                 | `tone`, `text`, `label?`, `title?`, `icon?`               |
| `cards`      | `PhotoTiles`              | `cards: [{ title, to?, image?, alt?, value?, note? }]`    |
| `stats`      | `StatRow`                 | `stats: [{ label, value, note? }]`                        |
| `norm`       | `NormCard`                | `headline`, `quote`, `article`, `url`, `detail?`          |
| `calculator` | Calculadora de un aumento | `rows`                                                    |
| `component`  | Un componente del sitio   | `name`, de `BLOCK_COMPONENTS`                             |

Son los mismos de `/actualidad`. `component` es una lista cerrada en `utils/contentBlocks.ts`; sumar uno
es código: el nombre ahí y su rama en `components/ContentBlock.vue`.

La imagen de una tarjeta es del sitio: un archivo de `public/img/` (uno nuevo compila) o una foto copiada
a `fotos.cambio-uruguay.com`. Se rechazan la de otro sitio y la de un aviso de Facebook, que se borra. Una guía o una página nueva lleva al menos una
(`PAGINAS_DE_CONTENIDO.md`, «El piso de una página nueva»).

Un ícono tiene que estar en el código del sitio, porque la fuente se recorta en el build. Si es nuevo, va
a `CONTENT_ICONS` (`utils/contentBlocks.ts`), y ese cambio compila.

## Qué sale enseguida y qué espera

| Enseguida                                                       | Con el próximo build                                   |
| --------------------------------------------------------------- | ------------------------------------------------------ |
| La página o la guía, con su título, canónica y datos            | El menú y la página principal de un tema nuevo         |
| El índice `/guias`, «más leídas», `/temas` y el mapa del sitio  | `guideMeasurementSlugs.json` (qué guías miden lectura) |
| El buscador del encabezado, `/buscar` y el del asistente        | El aviso a IndexNow de una dirección nueva             |
| El sitemap (el XML se cachea una hora), `llms.txt`, `llms-full` | La cantidad de guías de `/pediste-lo-hicimos`          |
|                                                                 | «Más sobre este tema» al pie de una guía nueva         |

El catálogo compilado también viaja al navegador, y ése es el del último build: por eso la guía, la
página y las listas de guías preguntan a `/api/content/…` si hay algo más nuevo
(`composables/useLiveContent.ts`). Contesta `null` casi siempre. Una página nueva que liste guías desde
`utils/guides.ts` usa `useLiveGuideList()`: si no, una guía retirada le queda enlazada.

## Cómo funciona

1. `scripts/content-paths.txt` lista los archivos de contenido. `scripts/build-tree.sh` calcula la
   huella de `app/` sin ellos, y la usan `deploy.sh` y el job `build-app`.
2. Si la huella es la del build vivo, `deploy.sh` corre `scripts/publish-content.mjs`: ejecuta el
   catálogo (`utils/contentCatalog.ts`), lo valida, lo compara con `/api/content/version` y, si cambió,
   escribe `app/.data/contenido/catalogo.json` de una vez y espera a que todos los workers lo sirvan.
   Recién ahí se purga el borde. No hay recarga de pm2.
3. El build lleva anotado el árbol del que salió (`.output/.build-tree`). Si `main` ya tiene código más
   nuevo, no se publica encima del build viejo: ese contenido sale con el deploy de ese código.
4. `server/utils/liveContent.ts` mira el archivo cada 5 s. El archivo dice sobre qué build se publicó
   (`base`): el build siguiente ya trae ese texto y lo ignora.

| Falla                                        | Resultado                                                          |
| -------------------------------------------- | ------------------------------------------------------------------ |
| No hay archivo                               | Lo compilado: es el estado normal                                  |
| El archivo está roto o incompleto            | Se sigue sirviendo lo anterior, con un aviso en el log             |
| El contenido no pasa la validación           | No se escribe, el deploy queda en rojo, el sitio sigue igual       |
| La publicación se corta antes de purgar      | Queda `.data/contenido/purga-pendiente`; el deploy siguiente purga |
| El texto de un componente o una página común | No está en la lista: compila                                       |
| Un archivo de la lista lo importa otra cosa  | `contentPaths.test.ts` falla: ese texto quedaría viejo sin aviso   |

**Volver atrás** es revertir el commit: sale por el mismo camino, en minutos.

```bash
node scripts/publish-content.mjs --check                        # valida y dice cuántas hay
curl -s https://cambio-uruguay.com/api/content/version          # hash servido y hash compilado
```

## Los tests

| Test                                            | Qué cuida                                                              |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| `contentCatalog.test.ts`                        | El catálogo sin errores, enlaces, íconos, temas, un archivo por ruta   |
| `contentPaths.test.ts`                          | Que lo de la lista sólo lo use el catálogo, y la huella                |
| `liveContent.test.ts`, `publishContent.test.ts` | Que nunca se sirva menos que lo compilado; la publicación entera       |
| `deployBuildFingerprint.test.ts`                | Que se publique sólo cuando no hay que compilar, y se purgue si cambió |
