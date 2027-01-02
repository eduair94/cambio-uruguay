<!--
  Things the reader can pick, each with its photo and the whole card a link: the models of a brand, the
  years of a model, the kinds of a product. A list of options is these cards, not a table: the table
  goes after, for whoever compares.

    <PhotoTiles :items="tiles" icon="mdi-car-outline" :visible="8" more-label="Ver los demás" />

  Two per row on a phone and four from 600 px, always: so four or eight cards close the last row at
  every width. With `visible`, the rest folds and stays in the HTML.

  Under the name, `value` and `note`; the default slot (`item`) draws something else there, with the
  classes `photo-tiles__figure` (the figure) and `photo-tiles__meta` (what goes with it). Two facts in
  one meta: `photo-tiles__dot` between them and `photo-tiles__line` on the second.

  Plain anchors and one click handler (utils/spaLinks.ts): a page of a brand has up to thirty. Not a
  `cu-listing-card`, which on a phone is one advert per row.
-->
<template>
  <div class="photo-tiles" @click="onLinkClick">
    <template v-for="group in groups" :key="group.id">
      <component
        :is="group.folded ? CollapsibleSection : 'div'"
        v-if="group.items.length"
        :title="group.folded ? moreLabel : undefined"
      >
        <ul class="photo-tiles__grid cu-list-reset">
          <li v-for="(item, index) in group.items" :key="item.key">
            <component
              :is="item.href ? 'a' : 'div'"
              :href="item.href || undefined"
              v-bind="/^https?:/.test(item.href ?? '') ? OUTSIDE : {}"
              class="cu-surface photo-tiles__card"
            >
              <div class="photo-tiles__photo" :class="{ 'photo-tiles__photo--screen': screen }">
                <DirectoryCardImage
                  :src="item.photo"
                  :backup="item.backup"
                  :alt="item.photo ? (item.alt ?? item.title) : ''"
                  :icon="icon"
                  :eager="!group.folded && index < eager"
                  :whole="whole"
                />
                <span v-if="item.badge" class="photo-tiles__badge">{{ item.badge }}</span>
              </div>
              <div class="photo-tiles__body">
                <component
                  :is="heading"
                  class="photo-tiles__name"
                  :translate="proper ? 'no' : undefined"
                  >{{ glueFigures(item.title) }}</component
                >
                <slot :item="item">
                  <strong v-if="item.value" class="photo-tiles__figure">{{
                    glueFigures(item.value)
                  }}</strong>
                  <span v-if="item.note" class="photo-tiles__meta">{{
                    glueFigures(item.note)
                  }}</span>
                </slot>
              </div>
            </component>
          </li>
        </ul>
      </component>
    </template>
  </div>
</template>

<script setup lang="ts" generic="T extends PhotoTile">
import CollapsibleSection from '~/components/CollapsibleSection.vue'
import { glueFigures } from '~/utils/ogCardText'
import type { PhotoTile } from '~/utils/photoTile'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const props = withDefaults(
  defineProps<{
    items: readonly T[]
    /** What a card without a photo shows: the icon of the subject. */
    icon?: string
    /** How many stay in sight; without it, all of them. */
    visible?: number
    /** The line that opens the rest. */
    moreLabel?: string
    /** The ones on the first screen: their photo does not wait. */
    eager?: number
    heading?: 'h3' | 'h4'
    /** The names are proper names: they are never translated. */
    proper?: boolean
    /** A cut-out on white (a part, a product) is shown whole instead of cropped. */
    whole?: boolean
    /** Captures of a web page: the photo keeps their 16:10, so no heading is cut. */
    screen?: boolean
  }>(),
  {
    icon: 'mdi-image-outline',
    visible: undefined,
    moreLabel: '',
    eager: 0,
    heading: 'h3',
    proper: false,
    whole: false,
    screen: false,
  }
)
defineSlots<{ default?: (scope: { item: T }) => unknown }>()

const groups = computed(() => [
  { id: 'shown', folded: false, items: props.items.slice(0, props.visible) },
  {
    id: 'folded',
    folded: true,
    items: props.visible === undefined ? [] : props.items.slice(props.visible),
  },
])
/** A card that opens a shop's advert opens it aside: the list stays where it was. */
const OUTSIDE = { target: '_blank', rel: 'noopener noreferrer nofollow' }
const onLinkClick = createSpaLinkHandler(path => navigateTo(path))
</script>

<style scoped>
.photo-tiles {
  display: grid;
  gap: var(--cu-space-4);
}
.photo-tiles__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-3);
}
@media (min-width: 600px) {
  .photo-tiles__grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--cu-space-4);
  }
}
.photo-tiles__card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s ease-out;
}
a.photo-tiles__card:hover {
  border-color: rgba(var(--v-theme-primary), 0.6);
}
a.photo-tiles__card:hover .photo-tiles__name {
  color: var(--cu-primary-ink);
}
/* The frame clips the photo: the focus ring goes inside. */
.photo-tiles__card:focus-visible {
  outline-offset: -3px;
}
.photo-tiles__photo {
  position: relative;
  display: block;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.photo-tiles__photo--screen {
  aspect-ratio: 16 / 10;
}
.photo-tiles__badge {
  position: absolute;
  inset-block-start: var(--cu-space-2);
  inset-inline-start: var(--cu-space-2);
  max-width: calc(100% - 2 * var(--cu-space-2));
  padding: 2px 8px;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: var(--cu-primary-ink);
  font-size: var(--cu-font-meta);
  font-weight: 700;
  line-height: 1.5;
}
.photo-tiles__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px 12px;
}
.photo-tiles__name {
  margin: 0;
  font-size: var(--cu-font-secondary);
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
/* The slot's content is the caller's: `:slotted` reaches it, the bare class the default one. */
.photo-tiles__figure,
.photo-tiles__body > :slotted(.photo-tiles__figure) {
  font-size: var(--cu-font-list);
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.photo-tiles__meta,
.photo-tiles__body > :slotted(.photo-tiles__meta) {
  font-size: var(--cu-font-meta);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* On a phone the second fact has its own line: the dot was left alone at the end of the first. */
@media (max-width: 599.98px) {
  .photo-tiles__body :slotted(.photo-tiles__dot) {
    display: none;
  }
  .photo-tiles__body :slotted(.photo-tiles__line) {
    display: block;
  }
}
</style>
