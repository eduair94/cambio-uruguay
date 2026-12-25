<!--
  Una muestra de avisos comparables, del más barato al más caro. Cada uno abre en otra pestaña: se
  miran varios seguidos, y volver atrás cerraría la vista rápida desde la que se los abrió.
-->
<template>
  <VBtn
    v-if="all"
    :href="localePath({ path: all.path, query: all.query })"
    target="_blank"
    rel="noopener nofollow"
    variant="outlined"
    append-icon="mdi-open-in-new"
    class="text-none"
    data-testid="comparables-all"
  >
    Ver todos en el directorio ({{ all.total }})
  </VBtn>
  <ul class="comparables-list cu-list-reset">
    <li v-for="item in items" :key="item.id" class="comparables-list__item">
      <div class="comparables-list__photo">
        <DirectoryCardImage :src="item.image" alt="" icon="mdi-image-off-outline" />
      </div>
      <div class="comparables-list__body">
        <div class="comparables-list__price">
          <span class="cu-num">{{ priceOf(item) }}</span>
          <span v-if="item.currency === 'UYU'" class="comparables-list__usd cu-num">
            ≈ {{ formatUSD(item.priceUsd, 0) }}
          </span>
          <VChip v-if="item.own" size="small" variant="tonal" color="primary">Este aviso</VChip>
        </div>
        <component
          :is="linkOf(item) ? 'a' : 'span'"
          class="comparables-list__title"
          :class="{ 'cu-link': linkOf(item) }"
          :href="linkOf(item) || undefined"
          :target="linkOf(item) ? '_blank' : undefined"
          :rel="linkOf(item) ? 'noopener nofollow' : undefined"
          >{{ item.title }}</component
        >
        <p class="comparables-list__meta">
          <template v-if="item.facts">{{ item.facts }} · </template>
          <span translate="no">{{ item.sourceName }}</span>
        </p>
        <p v-if="ago(item.publishedAt)" class="comparables-list__meta">
          Publicado <span>{{ ago(item.publishedAt) }}</span>
        </p>
        <!-- Sin ficha propia ya no está en el directorio: puede haberse vendido, no lo sabemos. -->
        <p v-if="!item.to && ago(item.lastSeen)" class="comparables-list__meta">
          Lo vimos por última vez <span>{{ ago(item.lastSeen) }}</span>
        </p>
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { formatUSD, formatUYU } from '~/utils/format'
import type { ComparableAdvert, ComparablesGroup } from '~/utils/listingComparables'
import { publishedAgo } from '~/utils/publishedAgo'

defineProps<{
  items: readonly ComparableAdvert[]
  /** Los publicados hoy con los mismos filtros, en otra pestaña. */
  all?: ComparablesGroup['all']
}>()
const { locale } = useI18n()
const localePath = useLocalePath()

const priceOf = (item: ComparableAdvert) =>
  item.currency === 'USD' ? formatUSD(item.price, 0) : formatUYU(item.price, 0)
/** La ficha propia si sigue publicado; si no, el aviso original. */
const linkOf = (item: ComparableAdvert) => (item.to ? localePath(item.to) : item.href)
const ago = (value: string | null) => publishedAgo(value, locale.value)
</script>

<style scoped>
.comparables-list {
  display: grid;
}
.comparables-list__item {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 12px;
  padding-block: 12px;
}
.comparables-list__item + .comparables-list__item {
  border-top: 1px solid var(--cu-panel-stroke);
}
.comparables-list__photo {
  aspect-ratio: 4 / 3;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border-radius: var(--cu-radius-sm);
  display: grid;
  overflow: hidden;
  place-items: center;
  align-self: start;
}
.comparables-list__body {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.comparables-list__body p {
  margin: 0;
}
.comparables-list__price {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  font-size: 1rem;
  font-weight: 700;
  gap: 2px 8px;
}
.comparables-list__usd {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
  font-weight: 400;
}
.comparables-list__title {
  font-size: var(--cu-font-list);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.comparables-list__meta {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8rem;
  line-height: 1.4;
}
</style>
