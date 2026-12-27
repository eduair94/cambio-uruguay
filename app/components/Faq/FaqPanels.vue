<!--
  The accordion of questions, and nothing else: no heading, no ad, no structured data. `FaqSection`
  is the block a page uses; this is for a page that writes its own heading or its own JSON-LD.

  Every answer travels in the server HTML although its panel starts closed (`eager`, the same rule
  as CollapsibleSection), so a crawler and the browser's own search read the answers.

  `#answer="{ item }"` draws an answer with something else than text (a table, a link in the middle).
  The JSON-LD keeps publishing `item.answer`, so both have to say the same.
-->
<template>
  <VExpansionPanels variant="accordion">
    <VExpansionPanel v-for="item in entries" :key="item.question" :data-faq-id="item.id" eager>
      <VExpansionPanelTitle>
        <span v-if="item.short">
          {{ item.question }}
          <span class="d-block text-caption text-medium-emphasis mt-1">{{ item.short }}</span>
        </span>
        <template v-else>{{ item.question }}</template>
      </VExpansionPanelTitle>
      <VExpansionPanelText>
        <slot name="answer" :item="item">
          <ProseText :text="item.answer" class="mb-0">
            <NuxtLink v-if="item.link" :to="localePath(item.link.to)" class="faq-panels__link">{{
              item.link.label
            }}</NuxtLink>
          </ProseText>
        </slot>
      </VExpansionPanelText>
    </VExpansionPanel>
  </VExpansionPanels>
</template>

<script setup lang="ts">
interface FaqEntry {
  id?: string
  question: string
  answer: string
  /** The answer in one line, under the question: read without opening it. */
  short?: string
  link?: { to: string; label: string }
}

const props = defineProps<{
  /** A new catalogue writes `question` / `answer` (`FaqItem`); `q` / `a` is how older ones do. */
  items: readonly (FaqEntry | { q: string; a: string })[]
}>()

const localePath = useLocalePath()

const entries = computed<FaqEntry[]>(() =>
  props.items.map(item => ('q' in item ? { question: item.q, answer: item.a } : item))
)
</script>

<style scoped>
/* The optional link after an answer, in the blue every link of the page has. */
.faq-panels__link {
  display: inline-block;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
</style>
