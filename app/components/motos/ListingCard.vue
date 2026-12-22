<template>
  <!--
    La misma ficha que autos (components/cars/ListingCard.vue): fila con foto en el celular,
    tarjeta con foto 3:2 desde 600 px, y el título como enlace que cubre la tarjeta entera. Lo que
    cambia es lo que se lee: la cilindrada va con su base (≈ si es estimada) y el tipo de moto.
  -->
  <article class="moto-card cu-listing-card" :data-moto-key="moto.key">
    <DirectoryCardPhoto
      :to="localePath(motoAvisoPath(moto.key))"
      :title="moto.title"
      :quick-view="quickView"
      class="cu-listing-card__photo"
      @quick-view="emit('quick-view')"
    >
      <img
        v-if="moto.picture && !failed"
        :src="moto.picture"
        :alt="moto.title"
        class="cu-cover"
        loading="lazy"
        width="360"
        height="240"
        referrerpolicy="no-referrer"
        @error="failed = true"
      />
      <span v-else class="cu-listing-card__nophoto"><VIcon icon="mdi-motorbike" size="40" /></span>
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <div v-if="moto.priceDrop || risk || moto.specs?.uniqueOwner" class="cu-listing-card__badges">
        <span v-if="moto.priceDrop" class="cu-listing-card__tag cu-listing-card__tag--drop">
          Bajó {{ motoMoney(moto.priceDrop.from - moto.price, moto.currency) }}
        </span>
        <span v-if="risk" class="cu-listing-card__tag cu-listing-card__tag--flag">{{ risk }}</span>
        <span
          v-if="moto.specs?.uniqueOwner"
          class="cu-listing-card__tag cu-listing-card__tag--plain"
          >Único dueño</span
        >
      </div>
      <!-- Con `quickView`, tocar la tarjeta (el título la cubre) abre la vista rápida; la ficha se
           abre desde ahí (9/12/2026). Ctrl, Cmd o el botón del medio siguen yendo al enlace. -->
      <h3 class="moto-card__title cu-listing-card__title">
        <DirectoryQuickLink
          :to="localePath(motoAvisoPath(moto.key))"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ motoName(moto) }}</DirectoryQuickLink
        >
      </h3>
      <p v-if="sellerTitle" class="moto-card__seller-title">«{{ sellerTitle }}»</p>
      <p class="cu-listing-card__price">
        {{ motoMoney(moto.price, moto.currency) }}
        <span v-if="moto.priceConverted" class="text-caption text-medium-emphasis">
          (≈ {{ motoUsd(moto.priceUsd) }})
        </span>
        <span v-if="moto.currencyInferred" class="text-caption text-medium-emphasis">
          (moneda estimada)
        </span>
      </p>
      <p class="cu-listing-card__meta">{{ facts }}</p>
      <p
        v-if="displacement"
        class="moto-card__cc"
        :title="displacementSource ?? undefined"
        data-testid="moto-displacement"
      >
        <VIcon size="16" aria-hidden="true">mdi-engine-outline</VIcon>
        <span class="moto-card__cc-value">{{ displacement }}</span>
        <span v-if="motoDisplacementEstimated(moto)" class="moto-card__cc-note">estimada</span>
      </p>
      <p v-if="place" class="cu-listing-card__meta">{{ place }}</p>
      <p class="cu-listing-card__meta cu-listing-card__source">{{ moto.sourceName }}</p>
      <MotosCompareLink :moto-key="moto.key" />
    </div>
  </article>
</template>

<script setup lang="ts">
import {
  MOTO_RISK_GUIDE,
  MOTO_TYPE_LABEL,
  motoAvisoPath,
  motoDisplacementEstimated,
  motoDisplacementSource,
  motoDisplacementText,
  motoKmLabel,
  motoMoney,
  motoName,
  motoPlace,
  motoSellerTitle,
  motoUsd,
} from '~/utils/motos'
import type { MotoPublicListing } from '~/utils/motosPublic'

const props = withDefaults(
  defineProps<{
    moto: MotoPublicListing
    /** La foto abre la vista rápida de la lista (docs/app/MODO_REPASO.md); sin ella, la ficha. */
    quickView?: boolean
  }>(),
  { quickView: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()
const localePath = useLocalePath()
const failed = ref(false)
const displacement = computed(() => motoDisplacementText(props.moto))
const displacementSource = computed(() => motoDisplacementSource(props.moto))
const facts = computed(() =>
  [
    String(props.moto.year),
    motoKmLabel(props.moto.km),
    props.moto.type ? MOTO_TYPE_LABEL[props.moto.type] : null,
    props.moto.fuel === 'electrica' ? 'Eléctrica' : null,
  ]
    .filter(Boolean)
    .join('\u00A0· ')
)
const place = computed(() => motoPlace(props.moto))
const sellerTitle = computed(() => motoSellerTitle(props.moto))
// `?? []`: durante un despliegue la API todavía puede contestar filas sin `risks`.
const risk = computed(() => {
  const first = (props.moto.risks ?? []).find(item => item.severity === 'alta')
  return first ? (MOTO_RISK_GUIDE[first.category]?.label ?? null) : null
})
</script>

<style scoped>
.moto-card__cc {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
}
.moto-card__cc-note {
  font-size: 0.75rem;
  font-weight: 400;
  opacity: 0.8;
}
.moto-card__seller-title {
  margin: 0;
  font-size: 0.8rem;
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (min-width: 600px) {
  .moto-card__title {
    display: block;
    overflow: visible;
  }
}
</style>
