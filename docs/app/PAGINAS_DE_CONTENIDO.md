# Cómo crear una página de contenido

Receta para quien agrega una página editorial (un trámite, una ley, un precio explicado), sea una
persona o un agente. El marco de la página ya está hecho: vos escribís el contenido.

Una página de contenido son dos archivos:

- **El catálogo**, `app/utils/<tema>.ts`: los datos con su fuente y un objeto `<TEMA>_PAGE` con todo
  lo que rodea al texto (título, descripción, fuentes, preguntas, enlaces).
- **La página**, `app/pages/<ruta>.vue`: `<ContentPage :page="TEMA_PAGE">` con sus secciones adentro.

**¿Es sólo texto, tablas y pasos?** Entonces puede ser un dato y publicarse sin compilar: una guía en
JSON (`/guias/<slug>`, sale entera sin build) o el cuerpo de la página en JSON (`<JsonPage>`). Ver
`CONTENIDO_SIN_BUILD.md`. Lo que sigue es para la página con algo propio adentro.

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
