<!-- A land advert in a list, on the common property card (`property/Card.vue`). -->
<template>
  <PropertyCard
    :layout="layout"
    :photo-first="photoFirst"
    :data-land-key="land.key"
    :title="land.title"
    :to="localePath(landPath(land.key))"
    :place="landPlace(land)"
    :facts="landFactsLine(land)"
    :feature-notes="features"
    :marks="landCardMarks(land)"
    marks-label="Lo que hay que mirar"
    :source="landSourceName(land.source)"
    :seller="land.sellerName"
    :seen="`visto ${propertyCardDay(land.lastSeen, locale)}`"
    :seen-at="land.lastSeen"
    :original="land.url"
    original-label="Ver aviso original"
    original-rel="noopener noreferrer nofollow"
    :detail-label="quickView ? 'Vista rápida' : 'Ver ficha'"
    :image="land.image"
    :viewer="quickView"
    :quick-view="quickView"
    viewer-label="Ver fotos"
    no-photo-label="Sin fotos"
    no-photo-icon="mdi-terrain"
    @photo="emit('quick-view')"
    @quick-view="emit('quick-view')"
  >
    <template #price>
      <p class="property-card__price">{{ price }}</p>
      <p v-if="notes.note" class="property-card__soft">{{ notes.note }}</p>
      <p v-if="notes.unit" class="property-card__soft">{{ notes.unit }}</p>
    </template>
    <template v-if="savable" #photo-action>
      <VBtn
        :aria-label="`${saved ? 'Quitar de guardados' : 'Guardar'}: ${land.title}`"
        :aria-pressed="saved"
        :icon="saved ? 'mdi-heart' : 'mdi-heart-outline'"
        size="44"
        variant="text"
        color="link"
        data-testid="land-save"
        @click="emit('save')"
      />
    </template>
  </PropertyCard>
</template>

<script setup lang="ts">
import { landPath, landSourceName, type LandCard } from '~/utils/land'
import {
  landCardMarks,
  landFactsLine,
  landFeatureLabels,
  landPlace,
  landPriceNotes,
  landPriceText,
} from '~/utils/landText'
import { propertyCardDay, type PropertyCardMark } from '~/utils/propertyCard'

const props = withDefaults(
  defineProps<{
    land: LandCard
    /** From 960 px: `tile` (photo on top, for grids) or `row` (photo on the left). */
    layout?: 'tile' | 'row'
    /** On the phone, the photo across the top (lists); without it, the compact row (the map). */
    photoFirst?: boolean
    /** The photo and the title open the quick view of the list; without it, the advert's page. */
    quickView?: boolean
    /** Draws the heart; `saved` says how. */
    savable?: boolean
    saved?: boolean
  }>(),
  { layout: 'tile', photoFirst: false, quickView: false, savable: false, saved: false }
)
const emit = defineEmits<{ 'quick-view': []; save: [] }>()
const localePath = useLocalePath()
const { locale } = useI18n({ useScope: 'global' })

const price = computed(() => landPriceText(props.land.price).main)
const notes = computed(() => landPriceNotes(props.land))
/** More than this and the card is all labels: the rest is on the advert's page. */
const FEATURES_SHOWN = 4
const features = computed<PropertyCardMark[]>(() => [
  ...landFeatureLabels(props.land)
    .slice(0, FEATURES_SHOWN)
    .map(text => ({ id: text, text })),
  ...(props.land.ownerDirect?.declared ? [{ id: 'owner', text: 'Dueño directo' }] : []),
  ...(props.land.twins
    ? [
        {
          id: 'twins',
          text: 'Está en más de un aviso',
          note: 'Otro aviso parece ofrecer el mismo terreno: compará los precios.',
        },
      ]
    : []),
])
</script>
