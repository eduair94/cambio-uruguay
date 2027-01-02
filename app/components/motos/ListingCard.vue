<template>
  <!--
    La misma ficha que autos (components/cars/ListingCard.vue): la foto manda en el teléfono y en la
    tarjeta (assets/css/listing-cards.css), y el título es el enlace que la cubre entera. Lo que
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
      <DirectoryCardImage
        :src="moto.picture"
        :alt="moto.title"
        icon="mdi-motorbike"
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <ClosedMark :closed="moto.closed" />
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
      <div class="moto-card__facts">
        <DirectoryCardFacts :facts="facts" />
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
        <p v-if="financing" class="moto-card__cc" data-testid="moto-financing-line">
          <VIcon size="16" aria-hidden="true">mdi-cash-multiple</VIcon>
          <span class="moto-card__cc-note">Financia</span>
          <span class="moto-card__cc-value">{{ financing }}</span>
        </p>
      </div>
      <div class="cu-listing-card__foot">
        <div class="cu-listing-card__where">
          <p v-if="place" class="cu-listing-card__meta">{{ place }}</p>
          <p class="cu-listing-card__meta cu-listing-card__source">{{ moto.sourceName }}</p>
        </div>
        <MotosCompareLink v-if="!moto.closed" :moto-key="moto.key" />
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { advertFinancingShort } from '~/utils/advertFacts'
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
    /** Está en la primera pantalla: su foto no espera a que se baje. */
    eager?: boolean
  }>(),
  { quickView: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()
const localePath = useLocalePath()
const financing = computed(() => advertFinancingShort(props.moto.advert))
const displacement = computed(() => motoDisplacementText(props.moto))
const displacementSource = computed(() => motoDisplacementSource(props.moto))
const facts = computed(() =>
  [
    String(props.moto.year),
    motoKmLabel(props.moto.km),
    props.moto.type ? MOTO_TYPE_LABEL[props.moto.type] : null,
    props.moto.fuel === 'electrica' ? 'Eléctrica' : null,
  ].filter((fact): fact is string => Boolean(fact))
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
/* Sólo dibuja algo en la lista del teléfono: ahí la cilindrada es una etiqueta más de la fila. */
.moto-card__facts {
  display: contents;
}
.moto-card__cc {
  display: flex;
  flex-wrap: wrap;
  /* El valor y su nota tienen distinto tamaño: centrados, cada uno apoyaba a otra altura. */
  align-items: baseline;
  gap: 0 4px;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
}
.moto-card__cc > .v-icon {
  align-self: center;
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

@media (min-width: 360px) and (max-width: 599px) {
  .cu-listing-grid .moto-card__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-block: 4px;
  }
  .cu-listing-grid .moto-card__facts > :deep(.cu-listing-card__facts) {
    display: contents;
  }
  .cu-listing-grid .moto-card__cc {
    padding: 2px 8px;
    border-radius: 8px;
    background: rgba(var(--v-theme-on-surface), 0.08);
  }
}
@media (min-width: 600px) {
  .moto-card__title {
    display: block;
    overflow: visible;
  }
}
</style>
