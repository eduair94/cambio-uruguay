<!--
  Un local en alquiler o en venta y qué comida cerraría mejor ahí. Tocarlo abre la vista rápida, con sus fotos y sus
  cuentas; el aviso se abre desde ella.
  `bare`: sin marco, foto ni nombre, para el panel del mapa, que ya pone el nombre.
-->
<template>
  <component
    :is="bare ? 'div' : 'article'"
    :class="bare ? 'lc-card' : 'lc-card cu-listing-card'"
    :data-local="premise.id"
    data-testid="local-card"
  >
    <DirectoryCardPhoto
      v-if="!bare"
      :to="path"
      :href="premise.url"
      :title="premise.name"
      quick-view
      class="cu-listing-card__photo"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage
        :src="premise.image"
        alt=""
        icon="mdi-storefront-outline"
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="lc-card__body" :class="{ 'cu-listing-card__body': !bare }">
      <p class="lc-card__price">
        <strong class="cu-num">{{ premisePrice(premise) }}</strong>
        <span v-if="premise.op === 'alquiler'"> por mes</span>
      </p>
      <p class="text-medium-emphasis">
        <span>{{ formatCount(premise.m2) }} m²</span> ·
        <span translate="no">{{ premise.zoneName }}</span>
        <strong v-if="km !== null"> · {{ distanceLabel(km * 1000) }}</strong>
      </p>
      <h3 v-if="!bare" class="cu-listing-card__title lc-card__title">
        <DirectoryQuickLink
          :to="path"
          :href="premise.url"
          quick-view
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ premise.name }}</DirectoryQuickLink
        >
      </h3>

      <div class="lc-card__best">
        <p class="lc-card__kind">
          <VIcon size="20" aria-hidden="true">{{ kindOf(best.rubro).icon }}</VIcon>
          <strong>{{ kindOf(best.rubro).title }}</strong>
        </p>
        <ul class="cu-list-reset">
          <li>
            <span v-if="premise.op === 'venta'">Cubrirían los costos, alquilando</span>
            <span v-else>Cubrirían los costos</span>
            <strong class="cu-num">{{ formatCount(best.chance) }} de 100</strong>
          </li>
          <li>
            <span>Te quedaría por mes</span>
            <strong class="cu-num">{{ roughPesos(best.takesUyu) }}</strong>
          </li>
          <li>
            <span v-if="premise.op === 'venta'">Hay que poner, con el local</span>
            <span v-else>Hay que poner</span>
            <strong class="cu-num">{{ roughDollars(best.totalUsd) }}</strong>
          </li>
        </ul>
      </div>

      <p v-if="others.length" class="lc-card__others">
        <span>También:</span>{{ ' ' }}
        <template v-for="option in others" :key="option.rubro">
          <span>{{ kindOf(option.rubro).title.toLowerCase() }}</span>
          {{ option.share }}{{ ' ' }}
        </template>
      </p>

      <ul class="lc-card__why cu-list-reset text-medium-emphasis">
        <li v-for="fact in premiseFacts(premise)" :key="fact.icon">
          <VIcon size="18" aria-hidden="true">{{ fact.icon }}</VIcon>
          <span>{{ fact.text }}</span>
        </li>
      </ul>
      <VBtn color="primary" variant="tonal" class="lc-card__open" @click="emit('quick-view')">
        Ver las cuentas
        <span class="d-sr-only" translate="no">{{ premise.name }}</span>
      </VBtn>
    </div>
  </component>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import { distanceLabel } from '~/utils/bankosNearby'
import { premiseFacts, type PremiseCard, premisePrice } from '~/utils/negocioLocales'
import { premisePath } from '~/utils/negocioLocalesQuickView'
import { roughDollars, roughPesos, rubroOfKey as kindOf } from '~/utils/negocioNichos'

const props = withDefaults(
  defineProps<{ premise: PremiseCard; km?: number | null; bare?: boolean; eager?: boolean }>(),
  { km: null, bare: false, eager: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()
const localePath = useLocalePath()
const path = computed(() => {
  const own = premisePath(props.premise)
  return own && localePath(own)
})
const best = computed(() => props.premise.options[0]!)
const others = computed(() =>
  props.premise.options.slice(1).map(({ rubro, chance }, index, { length }) => ({
    rubro,
    share: `(${chance})${index < length - 1 ? ',' : ''}`,
  }))
)
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.lc-card) :where(p, h3) {
    margin: 0;
  }
}
.lc-card {
  position: relative;
}
.lc-card__body {
  display: flex;
  flex-direction: column;
  gap: var(--cu-space-2);
}
.lc-card__price strong {
  font-size: var(--cu-font-lead);
}
.lc-card__title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.lc-card__best {
  padding: var(--cu-space-3);
  border-radius: 8px;
  background: rgba(var(--v-theme-primary), 0.08);
}
.lc-card__kind {
  display: flex;
  gap: var(--cu-space-2);
  align-items: center;
}
.lc-card__best li {
  display: flex;
  gap: var(--cu-space-2);
  align-items: baseline;
  justify-content: space-between;
}
.lc-card__best li strong {
  white-space: nowrap;
}
.lc-card__why li {
  display: flex;
  gap: var(--cu-space-2);
  align-items: flex-start;
}
/* Sobre el enlace que cubre la tarjeta. */
.lc-card__open {
  z-index: 1;
  min-height: 44px;
  margin-top: auto;
}
</style>
