<!-- Las marcas con su logo y cuántos avisos (o `note`) tienen, cada una a su página. -->
<template>
  <div class="brand-grid" @click="onLinkClick">
    <template v-for="group in groups" :key="group.id">
      <component
        :is="group.folded ? CollapsibleSection : 'div'"
        v-if="group.brands.length"
        :title="group.folded ? 'Más marcas' : undefined"
      >
        <ul class="brand-grid__list cu-list-reset">
          <li v-for="brand in group.brands" :key="brand.slug">
            <a :href="localePath(pathOf(brand.slug))" class="cu-surface brand-tile">
              <CarsBrandMark :slug="brand.slug" />
              <span class="brand-tile__name" translate="no">{{ brand.name }}</span>
              <span v-if="noteOf(brand)" class="brand-tile__count">{{ noteOf(brand) }}</span>
            </a>
          </li>
        </ul>
      </component>
    </template>
  </div>
</template>

<script setup lang="ts">
import CollapsibleSection from '~/components/CollapsibleSection.vue'
import { carBrandPath } from '~/utils/carBrandPage'
import { carModelAdverts } from '~/utils/carModelPage'
import { createSpaLinkHandler } from '~/utils/spaLinks'

interface BrandTile {
  slug: string
  name: string
  listings?: number
  /** Lo que va debajo del nombre en lugar de los avisos. */
  note?: string
}
const props = withDefaults(
  defineProps<{
    brands: readonly BrandTile[]
    /** La página de cada marca: por defecto, la de sus autos usados. */
    pathOf?: (slug: string) => string
    /** Cuántas se ven sin abrir nada. 12: cuatro filas de tres en el teléfono y dos de seis en el escritorio. */
    inSight?: number
  }>(),
  { pathOf: carBrandPath, inSight: 12 }
)
const noteOf = ({ note, listings }: BrandTile): string =>
  note ?? (listings === undefined ? '' : carModelAdverts(listings))
const localePath = useLocalePath()
const groups = computed(() => [
  { id: 'shown', folded: false, brands: props.brands.slice(0, props.inSight) },
  { id: 'folded', folded: true, brands: props.brands.slice(props.inSight) },
])
const onLinkClick = createSpaLinkHandler(path => navigateTo(path))
</script>

<style scoped>
.brand-grid {
  display: grid;
  gap: var(--cu-space-4);
}
.brand-grid__list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--cu-space-3);
}
@media (min-width: 600px) {
  .brand-grid__list {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
.brand-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  padding: 12px 4px;
  color: inherit;
  text-align: center;
  text-decoration: none;
  transition: border-color 0.15s ease-out;
}
.brand-tile:hover {
  border-color: rgba(var(--v-theme-primary), 0.6);
  color: var(--cu-primary-ink);
}
.brand-tile__name {
  margin-top: 8px;
  font-size: var(--cu-font-list);
  font-weight: 700;
  line-height: 1.3;
}
.brand-tile__count {
  font-size: var(--cu-font-label);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
