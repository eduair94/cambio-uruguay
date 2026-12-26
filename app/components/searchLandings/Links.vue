<!--
  Searches that have a page of their own (utils/searchLandings/), as links: under each directory and
  under each of those pages. Only in Spanish, like the pages.
-->
<template>
  <nav v-if="locale === 'es' && rows.length" class="cu-gap-above" :aria-labelledby="id">
    <h2 :id="id" class="cu-section-title mb-4">{{ heading }}</h2>
    <LinkRows :items="rows" :visible="visible" more-label="Ver más búsquedas" />
  </nav>
</template>

<script setup lang="ts">
import type { SearchLanding } from '~/utils/searchLandings/core'

const props = withDefaults(
  defineProps<{
    landings: readonly SearchLanding[]
    /** The page being read: it does not link to itself. */
    current?: string
    heading?: string
    visible?: number
  }>(),
  { current: '', heading: 'Búsquedas frecuentes', visible: 8 }
)
const { locale } = useI18n({ useScope: 'global' })
const id = useId()
const rows = computed(() =>
  props.landings
    .filter(landing => landing.path !== props.current)
    .map(landing => ({ to: landing.path, href: landing.path, label: landing.name }))
)
</script>
