<!-- Locales publicados en una zona, con su precio contra lo que suele pedirse. El alquiler abre su ficha; la venta, el aviso. -->
<template>
  <PhotoTiles
    :items="tiles"
    icon="mdi-storefront-outline"
    :visible="4"
    more-label="Ver los demás locales"
    proper
  >
    <template #default="{ item }">
      <strong class="photo-tiles__figure">{{ item.price }}</strong>
      <span class="photo-tiles__meta">
        <span>{{ formatCount(item.m2) }} m²</span>
        <span class="photo-tiles__dot">·</span>{{ ' ' }}
        <span class="photo-tiles__line">
          <template v-if="item.against <= -NOTABLE">
            {{ formatCount(-item.against) }} % menos que lo habitual
          </template>
          <template v-else-if="item.against >= NOTABLE">
            {{ formatCount(item.against) }} % más que lo habitual
          </template>
          <template v-else>Lo habitual en la zona</template>
        </span>
      </span>
    </template>
  </PhotoTiles>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import type { ShopOffer } from '~/utils/negocioNichos'

const props = defineProps<{ offers: readonly ShopOffer[] }>()
const localePath = useLocalePath()

/** Menos que esto no se nota: la cuenta se equivoca más. */
const NOTABLE = 10
const tiles = computed(() =>
  props.offers.map(offer => ({
    key: offer.key ?? offer.url!,
    title: offer.title,
    photo: offer.image,
    alt: '',
    href: offer.key ? localePath(`/alquileres/${offer.key}`) : offer.url,
    price: `${offer.op === 'venta' ? 'US$' : '$'}\u00A0${formatCount(offer.price)}`,
    m2: offer.m2,
    against: offer.against,
  }))
)
</script>
