<!--
  Los modelos de una marca o los años de un modelo, en las tarjetas con foto del sitio (PhotoTiles). La
  foto es la de un aviso vigente; debajo, desde cuánto y cuántos hay.
-->
<template>
  <PhotoTiles v-slot="{ item }" :items="tiles" icon="mdi-car-outline" proper>
    <span v-if="item.from" class="photo-tiles__figure">
      desde <strong>{{ item.from }}</strong>
    </span>
    <span class="photo-tiles__meta">
      <span class="text-no-wrap">{{ item.adverts }}</span>
      <template v-if="item.years">
        <span class="photo-tiles__dot"> · </span>
        <span class="photo-tiles__line text-no-wrap">{{ item.years }}</span>
      </template>
    </span>
  </PhotoTiles>
</template>

<script setup lang="ts">
import type { CarTile } from '~/utils/carModelPage'

// `visible`, `more-label`, `eager` y `heading` son de PhotoTiles y le llegan tal cual.
const props = defineProps<{ items: readonly CarTile[] }>()
const tiles = computed(() => props.items.map(item => ({ ...item, alt: `${item.title} usado` })))
</script>
