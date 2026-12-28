<!--
  The one way this site draws a list of questions: it takes the JSON and draws the accordion of
  Vuetify, one panel per question. No heading, no ad, no structured data: `FaqSection` is the block a
  page uses; this is for a page that writes its own heading or its own JSON-LD. No page draws its own
  list of questions: `faqCollapsible.test.ts` fails a <dl>, a list of cards or a panel written by hand
  (docs/app/REDACCION.md, "Preguntas frecuentes").

    <FaqPanels :items="faqs" />
    <FaqPanels :items="faqs" html />   the answers carry <strong> and <a>: only text of this repo

  An entry is `{ question, answer }` or, in older catalogues, `{ q, a }`, and optionally
  `short` (the answer in one line, read without opening it), `link` (a page of the site) and `source`
  or `sourceUrl` (where the answer comes from).

  Every answer travels in the server HTML although its panel starts closed (`eager`, the same rule
  as CollapsibleSection), so a crawler and the browser's own search read the answers. Several panels
  can be open at once: a reader compares two answers, and opening one never moves the one above.

  `#answer="{ item, index }"` draws an answer with something else than text (a table, a link in the middle).
  The JSON-LD keeps publishing `item.answer`, so both have to say the same.
-->
<template>
  <VExpansionPanels variant="accordion" multiple class="faq-panels" data-testid="faq-panels">
    <VExpansionPanel
      v-for="(item, index) in entries"
      :key="item.question"
      :data-faq-id="item.id"
      eager
    >
      <VExpansionPanelTitle>
        <span v-if="item.short">
          {{ item.question }}
          <span class="d-block text-caption text-medium-emphasis mt-1">{{ item.short }}</span>
        </span>
        <template v-else>{{ item.question }}</template>
      </VExpansionPanelTitle>
      <VExpansionPanelText>
        <slot name="answer" :item="item" :index="index">
          <ProseText
            :text="item.answer"
            :html="html"
            :class="{ 'cu-links': html }"
            class="cu-measure mb-0"
          >
            <NuxtLink v-if="item.link" :to="localePath(item.link.to)" class="faq-panels__link">{{
              item.link.label
            }}</NuxtLink>
          </ProseText>
        </slot>
        <a
          v-if="item.source"
          :href="item.source.url"
          target="_blank"
          rel="noopener noreferrer"
          class="faq-panels__link faq-panels__source text-body-2"
        >
          {{ item.source.label }}
          <VIcon size="14" icon="mdi-open-in-new" aria-hidden="true" />
        </a>
      </VExpansionPanelText>
    </VExpansionPanel>
  </VExpansionPanels>
</template>

<script setup lang="ts">
import { faqEntries, type FaqInput } from '~/utils/faqEntries'

const props = withDefaults(
  defineProps<{
    items: readonly FaqInput[]
    /** The answers are HTML. Never for what a visitor or another site wrote. */
    html?: boolean
  }>(),
  { html: false }
)

const localePath = useLocalePath()

const entries = computed(() => faqEntries(props.items))
</script>

<style scoped>
/* Straight inside a card the card is the box: lines between the rows, never two frames. */
.v-card > .faq-panels {
  border-width: thin 0 0;
  border-radius: 0;
}
/* What follows an answer, in the blue every link of the page has. */
.faq-panels__link {
  display: inline-block;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.faq-panels__source {
  margin-block-start: 0.75rem;
}
</style>
