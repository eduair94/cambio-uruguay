<!--
  FAQ block that keeps the width of the page it sits in.

  `FaqBlock` mounts its own `<VContainer>` and clamps to `md=10 / lg=8`, which is right for the
  home embed and the FAQ hub but wrong inside a page that already has a container: the questions
  end up visibly narrower than every section above them. This variant renders no container and no
  column, so it inherits whatever width its parent section uses.

  The questions are always the accordion of `FaqPanels`, with every answer in the server HTML. Until
  2026-12-27 a prop `expanded` drew them as running text, and 119 pages used it: that mode is gone and
  does not come back (docs/app/REDACCION.md). Same FAQPage JSON-LD as FaqBlock, via `useFaqSchema`.

  The default slot (`items`) draws the questions some other way; the heading, the ad and the JSON-LD
  stay here.
-->
<template>
  <section class="faq-section" data-testid="faq-block">
    <!-- La unidad intermedia de las páginas de contenido: entre lo que la página explica y sus
         preguntas, que es el corte de sección que comparten las 70 páginas que usan este bloque.
         Sólo dibuja en densidad `normal` (useAds.ts: en `light`, en las calculadoras y en las rutas
         sin anuncios no aparece), así que con el cierre del layout la página llega a su tope de
         `maxAdSlots('normal')` = 2. Una página que ya pone su propia unidad `in-article` pasa
         `:ad="false"`: faqSectionAd.test.ts lo exige. -->
    <AdSlot v-if="ad" placement="in-article" class="faq-section__ad" />
    <h2 v-if="heading" :id="headingId" class="cu-section-title mb-3">{{ heading }}</h2>

    <slot :items="items"><FaqPanels :items="items" /></slot>
  </section>
</template>

<script setup lang="ts">
import type { FaqItem } from '~/utils/faqAnswers'

const props = withDefaults(
  defineProps<{
    items: FaqItem[]
    heading?: string
    /** Ancla del título, para el índice de la página: la sección empieza con un anuncio. */
    headingId?: string
    emitSchema?: boolean
    /** La unidad intermedia antes de las preguntas. `false` si la página ya pone la suya. */
    ad?: boolean
  }>(),
  { heading: '', headingId: undefined, emitSchema: true, ad: true }
)

useFaqSchema(
  () => props.items,
  () => props.emitSchema
)
</script>

<style scoped>
/* Separación superior propia. FaqBlock la trae en su `py-8`; esta variante no renderiza container
   ni columna, así que sin esto el <h2> queda pegado al bloque anterior (era el caso en las 6
   páginas que la usan, y una de ellas ya lo parchaba con un `mt-8` local).
   Es `margin`, no `padding`, para que colapse con el margen inferior del hermano anterior y nunca
   sume el doble. */
.faq-section {
  margin-block-start: var(--cu-section-gap);
}

/* La unidad abre la sección con su propio margen (32px, AdSlot.vue); el título va debajo. */
.faq-section__ad {
  margin-block-start: 0;
}
</style>
