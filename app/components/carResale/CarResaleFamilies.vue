<!-- Sports cars and off-roaders by family, with the photo of one on sale: how many and what they ask. -->
<template>
  <div class="resale-families">
    <template v-for="group in groups" :key="group.title">
      <h3 class="cu-block-title mb-0">{{ group.title }}</h3>
      <PhotoTiles
        v-slot="{ item }"
        :items="group.tiles"
        icon="mdi-car-sports"
        :visible="8"
        more-label="Ver los demás"
        heading="h4"
      >
        <strong v-if="item.price" class="photo-tiles__figure">{{ item.price }}</strong>
        <span v-else class="photo-tiles__meta">Pocos avisos para decir un precio</span>
        <span class="photo-tiles__meta">
          <span class="text-no-wrap">{{ item.adverts }}</span>
          <span class="photo-tiles__dot"> · </span>
          <span class="photo-tiles__line text-no-wrap">{{ item.years }}</span>
        </span>
      </PhotoTiles>
    </template>
    <p v-if="missing.length" class="text-body-2 text-medium-emphasis mb-0">
      Hoy no hay ningún aviso de: <b>{{ missing.join(', ') }}</b
      >.
    </p>
  </div>
</template>

<script setup lang="ts">
import { resaleFamilyTile } from '~/utils/carResale'
import { CARS_PATH } from '~/utils/cars'
import type { PublicCarResaleFamily } from '~/utils/carsPublic'

const props = defineProps<{ families: readonly PublicCarResaleFamily[] }>()

const localePath = useLocalePath()

const GROUPS = [
  { title: 'Deportivos y descapotables', ids: ['deportivo', 'descapotable'] },
  { title: '4x4', ids: ['4x4'] },
] as const

const groups = computed(() =>
  GROUPS.map(({ title, ids }) => ({
    title,
    tiles: props.families
      .filter(family => family.adverts && (ids as readonly string[]).includes(family.group))
      .sort((a, b) => b.adverts - a.adverts)
      .map(family => ({
        ...resaleFamilyTile(family),
        href: family.search && localePath({ path: CARS_PATH, query: family.search }),
      })),
  })).filter(group => group.tiles.length)
)
const missing = computed(() =>
  props.families.filter(family => !family.adverts).map(family => family.label)
)
</script>

<style scoped>
.resale-families {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.resale-families > h3:not(:first-child) {
  margin-top: var(--cu-space-2);
}
</style>
