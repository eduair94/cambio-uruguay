<!--
  Una oferta de /monopatines-electricos-uruguay o /bicicletas-electricas-uruguay, con foto.

  Es la MISMA fila que la lista de texto publicaba antes (`MovilidadOffer`, del documento del
  catálogo), no una consulta nueva: la foto viaja desde el 2026-09-22 en la propia oferta
  (`EquiparOffer.image`) y nunca es la URL de Facebook Marketplace, porque esas son del vendedor y
  vencen — una tarjeta construida sobre una de ésas se rompe sola en unos días.

  Tiene su propio componente y no reusa `EquiparListingCard` porque recibe otro dato (la oferta del
  documento del catálogo, no una fila del directorio), con el tipo (`variantLabel`, lo que compara la
  banda de arriba) y el enlace a la ficha de la tienda. El DIBUJO es el mismo: la tarjeta de aviso
  compartida en su forma de producto (assets/css/listing-cards.css), igual que la del directorio que
  esta misma página muestra más abajo.
-->
<template>
  <article class="cu-listing-card cu-listing-card--product">
    <!-- Con `quickView`, un toque abre la ficha emergente; el enlace sigue siendo el aviso original. -->
    <DirectoryQuickLink
      :href="offer.url"
      :quick-view="quickView"
      class="cu-listing-card__photo cu-listing-card__photo--product"
      :class="{ 'mv-card__photo--shop': offer.source !== 'facebook' && offer.condition === 'new' }"
      :aria-label="
        quickView
          ? `Fotos y datos de ${offer.title}`
          : `${offer.title} (abre el aviso en ${sourceLabel})`
      "
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage :src="offer.image" :alt="offer.title" :icon="icon" />
    </DirectoryQuickLink>

    <div class="cu-listing-card__body">
      <div class="cu-listing-card__badges">
        <span
          class="cu-listing-card__pill"
          :class="
            offer.condition === 'used'
              ? 'cu-listing-card__pill--used'
              : 'cu-listing-card__pill--new'
          "
        >
          {{ offer.condition === 'used' ? 'Usado' : 'Nuevo' }}
        </span>
        <span class="cu-listing-card__pill cu-listing-card__pill--plain">{{ variantLabel }}</span>
      </div>

      <h3 class="cu-listing-card__title cu-listing-card__title--product">
        <DirectoryQuickLink
          :href="offer.url"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ offer.title }}</DirectoryQuickLink
        >
      </h3>

      <p class="cu-listing-card__price">
        {{ movilidadMoney(offer.priceUyu)
        }}<span v-if="offer.currency === 'USD'" class="mv-card__usd">{{
          movilidadUsd(offer.price)
        }}</span>
      </p>
      <p
        v-if="move"
        class="cu-listing-card__move"
        :class="move.down ? 'cu-listing-card__move--down' : 'cu-listing-card__move--up'"
      >
        {{ move.text }}
      </p>

      <p class="cu-listing-card__meta cu-listing-card__meta--product cu-listing-card__source">
        <NuxtLink
          v-if="storeKey"
          :to="localePath(`/tiendas-online-uruguay/${storeKey}`)"
          class="cu-link mv-card__store"
          >{{ sellerLabel }}</NuxtLink
        >
        <template v-else>{{ sellerLabel }}</template>
        <span class="text-no-wrap"> · visto el {{ movilidadShortDate(offer.observedAt) }}</span>
      </p>
    </div>
  </article>
</template>

<script setup lang="ts">
import { priceChangeLabel } from '~/utils/priceHistory'
import { storeSlugForSeller } from '~/utils/storeDirectory'
import {
  movilidadMoney,
  movilidadSellerLabel,
  movilidadShortDate,
  movilidadUsd,
  type MovilidadOffer,
} from '~/utils/movilidad'

const props = defineProps<{
  offer: MovilidadOffer
  /** El tipo dentro de la categoría ("Urbano o estándar"): es contra esa banda que se compara. */
  variantLabel: string
  /** `monopatin-electrico` / `bicicleta-electrica`: decide el ícono del aviso sin foto. */
  categoria: string
  /** El toque abre la ficha emergente de la lista. */
  quickView?: boolean
}>()
const emit = defineEmits<{ 'quick-view': [] }>()

const localePath = useLocalePath()

const SOURCE_LABELS: Record<MovilidadOffer['source'], string> = {
  store: 'la tienda',
  mercadolibre: 'Mercado Libre',
  facebook: 'Facebook Marketplace',
}
const sourceLabel = computed(() => SOURCE_LABELS[props.offer.source])
const icon = computed(() =>
  props.categoria === 'bicicleta-electrica' ? 'mdi-bicycle-electric' : 'mdi-scooter-electric'
)

const sellerLabel = computed(() => movilidadSellerLabel(props.offer.seller, props.offer.source))

// El nombre del vendedor enlaza a su ficha sólo si esa tienda TIENE ficha (la ruta 404s de verdad
// si no), y nunca desde Facebook: el nombre visible de un particular de Marketplace no es la
// identidad de una empresa. Misma regla que las páginas hermanas.
const storeProfileKeys = useStoreProfileKeys()
const storeKey = computed(() => {
  if (props.offer.source === 'facebook') return null
  const key = storeSlugForSeller(props.offer.seller)
  return key && storeProfileKeys.value.includes(key) ? key : null
})

/** "bajó 9 %": la variación del PROPIO aviso, cuando tenemos dos lecturas suyas. */
const move = computed(() => {
  const series = props.offer.priceHistory
  const label = priceChangeLabel(series?.changePct ?? null)
  if (!series || !label || series.points.length < 2) return null
  return { text: label, down: (series.changePct ?? 0) < 0 }
})
</script>

<style scoped>
/* The shared listing card in its product shape (assets/css/listing-cards.css); only this card's here. */
.mv-card__usd {
  display: block;
  font-size: 0.75rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* A shop photographs the whole vehicle on white: across a phone the crop cut its deck or handlebar. */
@media (min-width: 360px) and (max-width: 599px) {
  .mv-card__photo--shop :deep(img) {
    object-fit: contain;
    background: #fff;
  }
}
/* Above the title's link, which covers the card: the store's profile is its own destination. */
.mv-card__store {
  position: relative;
  z-index: 1;
}
</style>
