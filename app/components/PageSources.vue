<!--
  «Fuentes»: where the page's facts come from and the day they were read. The last block of a page.
  `ContentPage` draws it; a page with its own layout uses it alone. The default slot goes over the
  list, `after` under it.
-->
<template>
  <section v-if="sources.length" id="fuentes">
    <h2 class="cu-block-title mb-3">Fuentes</h2>
    <p
      v-if="verifiedAt || note || $slots.default"
      class="cu-measure text-body-2 text-medium-emphasis mb-3"
    >
      <template v-if="verifiedAt">Leídas el {{ formatIsoDay(verifiedAt, locale) }}. </template>
      <slot>{{ note }}</slot>
    </p>
    <ul class="cu-list cu-sources">
      <li v-for="source in sources" :key="source.url + source.label">
        <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
        <template v-if="source.publisher"> · {{ source.publisher }}</template>
      </li>
    </ul>
    <div v-if="$slots.after" class="cu-measure text-body-2 text-medium-emphasis mt-3">
      <slot name="after" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import type { PageSource } from '~/utils/pageSeo'

withDefaults(
  defineProps<{
    sources: readonly PageSource[]
    /** ISO day they were last read. */
    verifiedAt?: string
    note?: string
  }>(),
  { verifiedAt: '', note: '' }
)

const { locale } = useI18n()
</script>
