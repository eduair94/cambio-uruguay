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

Ejemplos reales: `carne-de-salud-uruguay.vue`, `multa-por-alcohol-al-volante-uruguay.vue` y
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

| Test                   | Qué cuida                                                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contentPages.test.ts` | Encuentra la página sola: largo de título y descripción, fuentes con URL, enlaces que existen, ids sin repetir, nada sin escribir, nada repetido del marco |
| `pageKit.test.ts`      | Que ninguna página nueva escriba a mano SEO, fuentes, preguntas o nota destacada                                                                           |
| `newPage.test.ts`      | Que `new:page` siga encajando en los registros de hoy                                                                                                      |
| `pageSeo.test.ts`      | Lo que escribe `usePageSeo`: meta, canónica y JSON-LD                                                                                                      |

`pageKit.baseline.json` lista las páginas viejas que todavía escriben eso a mano. Sólo se achica: una
página nueva no se agrega ahí, y al pasar una vieja al kit se la saca.
