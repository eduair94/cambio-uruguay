<!--
  Autos con foto, cada tarjeta un enlace entero: los modelos de una marca o los años de un modelo. La
  foto es la de un aviso vigente; debajo, desde cuánto y cuántos hay.

  Dos por fila en el teléfono y cuatro desde 600 px, siempre: así cuatro u ocho tarjetas cierran la
  última fila en todos los anchos. Con `visible`, las que siguen se pliegan y quedan en el HTML.

  Anclas comunes y un solo manejador de clic (utils/spaLinks.ts): la página de una marca tiene hasta
  treinta. No es `cu-listing-card`, que en el teléfono es un aviso por fila.
-->
<template>
  <div class="model-tiles" @click="onLinkClick">
    <template v-for="group in groups" :key="group.id">
      <component
        :is="group.folded ? CollapsibleSection : 'div'"
        v-if="group.items.length"
        :title="group.folded ? moreLabel : undefined"
      >
        <ul class="model-tiles__grid cu-list-reset">
          <li v-for="(item, index) in group.items" :key="item.key">
            <a :href="item.href" class="cu-surface model-tile">
              <div class="model-tile__photo">
                <DirectoryCardImage
                  :src="item.photo"
                  :alt="item.photo ? `${item.title} usado` : ''"
                  icon="mdi-car-outline"
                  :eager="!group.folded && index < eager"
                />
              </div>
              <div class="model-tile__body">
                <component :is="heading" class="model-tile__name" translate="no">{{
                  item.title
                }}</component>
                <span v-if="item.from" class="model-tile__price">
                  desde <strong>{{ item.from }}</strong>
                </span>
                <span class="model-tile__meta">
                  <span class="text-no-wrap">{{ item.adverts }}</span>
                  <template v-if="item.years">
                    <span class="model-tile__dot"> · </span>
                    <span class="model-tile__years text-no-wrap">{{ item.years }}</span>
                  </template>
                </span>
              </div>
            </a>
          </li>
        </ul>
      </component>
    </template>
  </div>
</template>

<script setup lang="ts">
import CollapsibleSection from '~/components/CollapsibleSection.vue'
import type { CarTile } from '~/utils/carModelPage'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const props = withDefaults(
  defineProps<{
    items: readonly CarTile[]
    /** Cuántas quedan a la vista; sin el dato, todas. */
    visible?: number
    /** El renglón que abre las demás. */
    moreLabel?: string
    /** Las que están en la primera pantalla: su foto no espera. */
    eager?: number
    heading?: 'h3' | 'h4'
  }>(),
  { visible: undefined, moreLabel: '', eager: 0, heading: 'h3' }
)
const groups = computed(() => [
  { id: 'shown', folded: false, items: props.items.slice(0, props.visible) },
  {
    id: 'folded',
    folded: true,
    items: props.visible === undefined ? [] : props.items.slice(props.visible),
  },
])
const onLinkClick = createSpaLinkHandler(path => navigateTo(path))
</script>

<style scoped>
.model-tiles {
  display: grid;
  gap: var(--cu-space-4);
}
.model-tiles__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-3);
}
@media (min-width: 600px) {
  .model-tiles__grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--cu-space-4);
  }
}
.model-tile {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease-out;
}
.model-tile:hover {
  border-color: rgba(var(--v-theme-primary), 0.6);
}
.model-tile:hover .model-tile__name {
  color: var(--cu-primary-ink);
}
/* El marco recorta la foto: el anillo de foco va por dentro. */
.model-tile:focus-visible {
  outline-offset: -3px;
}
.model-tile__photo {
  display: block;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.model-tile__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px 12px;
}
.model-tile__name {
  margin: 0;
  font-size: var(--cu-font-secondary);
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.model-tile__price {
  font-size: var(--cu-font-list);
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.model-tile__meta {
  font-size: var(--cu-font-meta);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* En el teléfono los años van en su renglón: el punto quedaba suelto al final del de arriba. */
@media (max-width: 599.98px) {
  .model-tile__dot {
    display: none;
  }
  .model-tile__years {
    display: block;
  }
}
</style>
