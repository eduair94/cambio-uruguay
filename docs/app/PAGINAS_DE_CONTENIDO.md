# Cómo crear una página de contenido

Receta para quien agrega una página editorial (un trámite, una ley, un precio explicado), sea una
persona o un agente. El marco de la página ya está hecho: vos escribís el contenido.

Una página de contenido son dos archivos:

- **El catálogo**, `app/utils/<tema>.ts`: los datos con su fuente y un objeto `<TEMA>_PAGE` con todo
  lo que rodea al texto (título, descripción, fuentes, preguntas, enlaces).
- **La página**, `app/pages/<ruta>.vue`: `<ContentPage :page="TEMA_PAGE">` con sus secciones adentro.

## 1. Crearla

```bash
cd app
npm run new:page -- --example > ../.scratch/brief.json   # el molde; completalo
npm run new:page -- ../.scratch/brief.json --dry         # qué escribiría
npm run new:page -- ../.scratch/brief.json
```

Crea la página, el catálogo y su test, y la registra donde hace falta: menú y buscador
(`utils/siteNav.ts`), nombres en es/en/pt, tema (`utils/guideHubs.ts`), tramo de valor
(`classes/revenueplan/value.ts`) y libro de cambios (`docs/seo/experiments.json`). Al terminar dice lo
que falta. Donde hay que escribir deja `COMPLETAR`, y el test falla mientras quede uno.

### Con el cuerpo en el JSON

Si el brief trae `sections`, la página sale **entera**: no hay nada que escribir en el `.vue`. Cada
sección es `{ id, title, intro?, blocks }` y cada bloque, uno de éstos (`app/utils/pageBlocks.ts`):

| Bloque       | Qué lleva                                                              |
| ------------ | ---------------------------------------------------------------------- |
| `cards`      | `cards: [{ title, to?, image?, alt?, value?, note? }]`, de 2 a 24       |
| `text`       | `text`, con `**negrita**` y `[enlaces](/ruta)`                         |
| `list`       | `items`                                                                |
| `steps`      | `steps: [{ title?, text }]`                                            |
| `table`      | `caption`, `headers`, `rows`                                           |
| `stats`      | `stats: [{ label, value, note? }]`, de 2 a 4                           |
| `note`       | `tone`, `label?`, `title?`, `text`                                     |
| `calculator` | `rows` con un precio antes y después, o un porcentaje                  |

`npm run new:page -- --example` trae uno de muestra. **Es el mismo formato de una nota de
`/actualidad`** (`ACTUALIDAD.md`), con el mismo control y los mismos componentes (`<PageBlocks>`): un
bloque nuevo se agrega una vez en `pageBlocks.ts` y `PageBlock.vue`, y lo tienen los dos.

La imagen de una tarjeta es del sitio: un archivo de `public/img/` o una foto copiada a
`fotos.cambio-uruguay.com`. La de otro sitio se rechaza: se cae sola o no es nuestra para mostrar.

### Cuándo una página es un archivo y cuándo un dato

Cada `.vue` suma una ruta por idioma al build, y el build ya usa casi toda la memoria del runner
(`AGENTS.md`, «Deploy»). Por eso:

- **Una página que se escribe a mano**: el kit, de a una.
- **Muchas páginas del mismo tipo** (una por barrio, por modelo, por trámite): UNA ruta dinámica
  (`pages/<familia>/[slug].vue`) y un documento por página en la base, como `/actualidad/<slug>`,
  `/apps-hechas-en-uruguay/<slug>` o `/autos-usados-uruguay/precios/<slug>`. El cuerpo va en
  `sections`, se controla con `sectionIssues` al guardar y publicar no pide build. Cien mil
  documentos cuestan lo mismo que uno.

El formato aguanta esa cantidad; lo que la limita es tener algo propio que decir en cada una. Una
página por documento sólo se indexa si trae datos que las otras no tienen (los directorios lo miden:
mínimo de avisos, `noindex` debajo). Miles de textos parecidos hechos en serie son lo que Google llama
abuso de contenido a escala, y lo paga el sitio entero.

`section` es el `id` de una sección de `NAV_SECTIONS`; `hub.slug`, el de un tema de `guideHubs`. Si
una no existe, el comando lo dice y no escribe nada.

## 2. Escribirla

```vue
<template>
  <ContentPage :page="HEALTH_CARD_PAGE">
    <template #lead>La respuesta primero, con <strong>la cifra</strong>.</template>

    <KeyNote icon="mdi-cash-off" label="El orden que te ahorra la plata">Pedí primero…</KeyNote>

    <PageSection id="cuando-es-gratis" title="Cuándo no se paga" intro="Dos condiciones juntas.">
      <StepList :steps="STEPS" />
      <template #note>Lo que hay que saber de lo de arriba, en chico.</template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { HEALTH_CARD_PAGE, STEPS } from '~/utils/healthCard'
</script>
```

**No escribas lo que ya pone `<ContentPage>`:** contenedor, h1, `useSeoMeta`, canónica, JSON-LD,
imagen social, migas, compartir, preguntas con su anuncio, «Seguí por acá» y «Fuentes». El layout
agrega debajo las páginas relacionadas, la opinión y el anuncio del cierre.

Qué usar para cada cosa:

| Querés mostrar                            | Usá                                                               |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Una sección con su título                 | `<PageSection id title intro>`; aclaración al pie, `#note`        |
| Lo que nadie puede pasar por alto         | `<KeyNote label>` o `<KeyNote title>`; `tone="warning"` si cuesta |
| Opciones para elegir, con su foto         | `<PhotoTiles :items>`; lo de abajo del nombre, con su slot        |
| Dos a cuatro cifras juntas                | `<StatRow :stats>`                                                |
| Una tabla corta (importes, plazos, casos) | `<FactTable :headers :items>`                                     |
| Una tabla larga, con búsqueda y orden     | `<DataTableTools>` (los mismos `headers` / `items`)               |
| Un paso a paso                            | `<StepList :steps>`                                               |
| Lo que dice una norma, textual            | `<NormCard headline quote article url>`                           |
| Dos a cuatro cosas lado a lado            | `<CompareTable>`                                                  |
| Fuentes oficiales que se contradicen      | `<SourceDiscrepancyAlert>`                                        |
| Algo que se pliega                        | `<CollapsibleSection>`                                            |
| Un comentario al pasar                    | `<VAlert>`                                                        |
| Invitar a otra página en medio del texto  | un enlace en la oración, o `.cu-callout`                          |

### Cuando ninguna pieza alcanza: un componente propio

El cuerpo de la página es libre: adentro de `<ContentPage>` va cualquier componente. Elegí el primer
escalón que resuelva lo que necesitás:

1. **La pieza, con sus props.**
2. **La pieza, con lo de adentro cambiado por un slot:**

   | Pieza         | Slot                          | Qué reemplaza                                   |
   | ------------- | ----------------------------- | ----------------------------------------------- |
   | `PageSection` | `#title` `#intro` `#note`     | Cada texto, para poner enlaces o cifras         |
   | `KeyNote`     | `#block`                      | El párrafo: varios, una lista, un botón         |
   | `StatRow`     | `#default="{ stat }"`         | El contenido de cada tarjeta                    |
   | `FactTable`   | `#item.<columna>="{ value }"` | Una celda                                       |
   | `NormCard`    | por defecto                   | La explicación; la cita y el artículo quedan    |
   | `FaqPanels`   | `#answer="{ item }"`          | Una respuesta; el JSON-LD publica `item.answer` |
   | `PageSources` | por defecto y `#after`        | El texto de arriba y de abajo de la lista       |

3. **Un componente tuyo**, en `app/components/<tema>/<Tema><Nombre>.vue`. Con
   `"components": ["CostCalculator"]` en el brief, `new:page` lo crea y lo pone en la página. Va en una
   sección `free`, que le deja el espacio y el texto sin tocar:

   ```vue
   <PageSection id="calcular" title="Cuánto te toca" free>
     <RentTaxCreditCalculator />
   </PageSection>
   ```

4. **Otra parte del marco**, con un slot de `<ContentPage>`. El título, la canónica y el JSON-LD se
   escriben igual:

   | Slot               | Reemplaza                            | Lo que tiene que traer                                                       |
   | ------------------ | ------------------------------------ | ---------------------------------------------------------------------------- |
   | `#head`            | El encabezado entero                 | El único `h1` de la página                                                   |
   | `#faq="{ items }"` | Cómo se dibujan las preguntas        | Las respuestas a la vista del buscador (en el HTML del servidor)             |
   | `#foot`            | Preguntas, «Seguí por acá» y fuentes | `<FaqSection>`, `<PageNextSteps>` y `<PageSources>`, en el orden que quieras |

   Si falta algo de eso, `contentPages.test.ts` lo dice.

Un componente propio decide su forma, no su estilo: se arma con las bases del sitio (`SurfaceCard`,
`StatTile`, `DecimalField`, los campos de Vuetify) y los tokens de `assets/css/tokens.css`. Los
tests de estilo (tamaños de letra, colores, anchos, nada que salte al pasar el mouse) leen
`components/` igual que `pages/`. Cuando una segunda página lo necesita, deja de ser del tema: se
sube a `components/`, con props para lo que cambia, y se agrega a la tabla de arriba y a `DESIGN.md`.

Ejemplos reales: `credito-fiscal-por-alquiler-uruguay.vue` (con calculadora propia), `carne-de-salud-uruguay.vue`, `multa-por-alcohol-al-volante-uruguay.vue` y
`renovar-cedula-de-identidad-uruguay.vue`. El índice completo de piezas está en `DESIGN.md`, «Find it
before you write it».

## El piso de una página nueva (dueño, 26/12/2026)

Se arma pensando en quien la usa, no en el dato que hay:

1. **Se ve de qué habla.** Las opciones van en tarjetas con foto, `<PhotoTiles>` o un bloque `cards`; la
   tabla completa va después, plegada en `<CollapsibleSection>`, para quien quiere comparar.
2. **El lector elige.** Si la respuesta depende de él (cuánto gasta, qué le importa), se le pregunta
   arriba con uno o dos controles y la lista cambia en el momento.
3. **La respuesta primero**, en dos oraciones, y después el detalle.

`contentPages.test.ts` exige lo primero: una página del kit sin ninguna imagen lo pone en rojo. Las de
antes están en `contentPages.withoutPictures.json`, que sólo se achica. Ejemplo:
`mejores-autos-para-revender-uruguay.vue`.

**La página casi nunca necesita `<style>`.** `<p>`, `<ul>` y `<ol>` pelados ya salen con su medida, su
interlineado y su sangría, y `PageSection` pone el espacio entre bloques.

**Cuando la página no es un texto** (un directorio, una herramienta, datos en vivo), tiene su propio
armado, y usa las piezas sueltas: `usePageSeo(() => ({ … }))` para todo el SEO, `<PageHead>` o
`<ToolShell>`, `<FaqSection>`, `<PageSources>`.

## 3. Que se encuentre

- Enlazala desde el **texto** de una o dos páginas del tema (`INTERCONEXIONES.md`).
- `npm run i18n:translate`: el nombre del menú en los demás idiomas.
- `npx vitest run tests/unit/temaIndex.test.ts -u`: el índice de temas.

## 4. Comprobarla

```bash
npx vitest run tests/unit/contentPages.test.ts tests/unit/pageKit.test.ts
```

| Test                       | Qué cuida                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `contentPages.test.ts`     | Encuentra la página sola: largo de título y descripción, fuentes con URL, enlaces que existen, ids sin repetir, nada sin escribir, el marco completo y sin repetir |
| `pageKit.test.ts`          | Que ninguna página nueva escriba a mano SEO, fuentes, preguntas o nota destacada                                                                                   |
| `newPage.test.ts`          | Que `new:page` siga encajando en los registros de hoy                                                                                                              |
| `contentPageSlots.test.ts` | Que cada slot del kit reemplace lo que dice y nada más                                                                                                             |
| `pageSeo.test.ts`          | Lo que escribe `usePageSeo`: meta, canónica y JSON-LD                                                                                                              |

`pageKit.baseline.json` lista las páginas viejas que todavía escriben eso a mano. Sólo se achica: una
página nueva no se agrega ahí, y al pasar una vieja al kit se la saca.
