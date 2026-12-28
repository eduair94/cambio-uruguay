<!--
  Reusable FAQ block. Renders a visible accordion AND injects matching FAQPage
  JSON-LD via the existing $seo.generateFAQData. Visible text === schema text
  because both come from the same `items` prop. Answers are plain text.
-->
<template>
  <section class="faq-block py-8" data-testid="faq-block">
    <VContainer>
      <VRow>
        <VCol cols="12">
          <h2 v-if="heading" class="cu-section-title mb-4">{{ heading }}</h2>

          <FaqPanels :items="items" />
        </VCol>
      </VRow>
    </VContainer>
  </section>
</template>

<script setup lang="ts">
import type { FaqItem } from '~/utils/faqAnswers'

const props = withDefaults(
  defineProps<{ items: FaqItem[]; heading?: string; emitSchema?: boolean }>(),
  { heading: '', emitSchema: true }
)

// Schema lives in useFaqSchema, shared with FaqSection (the full-page-width variant), so the two
// can never drift apart. This component keeps its own centred container on purpose.
useFaqSchema(
  () => props.items,
  () => props.emitSchema
)
</script>
