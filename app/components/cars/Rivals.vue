<!--
  «Hay 3 Gol 2021 más baratos»: el aviso contra los del mismo modelo y año, con el que menos pide, el
  de menos kilómetros por esta plata y el botón a todos ellos en el directorio, del más barato al más
  caro. Las cuentas y los textos, en utils/carRivals.ts.
-->
<template>
  <section class="car-rivals cu-panel" :aria-labelledby="titleId" data-testid="car-rivals">
    <div class="car-rivals__head">
      <VIcon
        :icon="ICONS[text.tone]"
        size="22"
        class="car-rivals__icon"
        :class="`car-rivals__icon--${text.tone}`"
        aria-hidden="true"
      />
      <div>
        <h3 :id="titleId" class="car-rivals__title">{{ text.title }}</h3>
        <p class="car-rivals__note">{{ text.note }}</p>
      </div>
    </div>

    <ul v-if="rivals.picks.length" class="cu-list-reset car-rivals__list">
      <li v-for="pick in rivals.picks" :key="pick.car.key" class="car-rivals__item">
        <span class="car-rivals__photo">
          <img
            v-if="pick.car.picture"
            class="cu-cover"
            :src="pick.car.picture"
            alt=""
            width="96"
            height="72"
            loading="lazy"
            referrerpolicy="no-referrer"
          />
          <VIcon v-else icon="mdi-car-outline" size="28" aria-hidden="true" />
        </span>
        <div class="car-rivals__body">
          <p class="car-rivals__kind">{{ KIND_LABELS[pick.kind] }}</p>
          <p class="car-rivals__price">
            {{ formatCarUsd(pick.car.priceUsd) }}
            <span v-if="car.condition !== 'new'" class="car-rivals__km">{{
              formatCarKm(pick.car.km)
            }}</span>
          </p>
          <NuxtLink
            :to="localePath(carPath(pick.car.key))"
            class="car-rivals__link cu-link cu-stretched-link"
            >{{ pick.car.title }}</NuxtLink
          >
          <ul class="cu-list-reset car-rivals__diffs">
            <li
              v-for="diff in differences(pick.car)"
              :key="diff.what"
              :class="`car-rivals__diff--${diff.tone}`"
            >
              <VIcon
                v-if="diff.tone !== 'same'"
                :icon="diff.tone === 'better' ? 'mdi-check' : 'mdi-minus'"
                size="16"
                aria-hidden="true"
              />{{ diff.text }}
            </li>
          </ul>
        </div>
      </li>
    </ul>

    <div v-if="rivals.listed > 1" class="cu-actions">
      <!-- `nofollow`: una lista filtrada, `noindex` (nuxt.config.ts, robots). -->
      <VBtn
        color="primary"
        variant="tonal"
        class="cu-cta-btn"
        rel="nofollow"
        prepend-icon="mdi-sort-ascending"
        :to="localePath(carRivalsLocation(car))"
        data-cta="car-same-year"
      >
        Ver los {{ rivals.listed.toLocaleString('es-UY') }} {{ carRivalsName(car) }}
      </VBtn>
    </div>
    <p v-if="rivals.picks.length" class="car-rivals__note">
      Pueden ser otra versión, caja o motor: mirá el título antes de comparar.
    </p>
  </section>
</template>

<script setup lang="ts">
import {
  carDifferences,
  carRivalsLocation,
  carRivalsName,
  carRivalsText,
  type CarRivalPick,
  type CarRivals,
} from '~/utils/carRivals'
import { carPath, formatCarKm, formatCarUsd } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = defineProps<{ rivals: CarRivals; car: PublicCarListing }>()
const localePath = useLocalePath()
const titleId = useId()

const ICONS = {
  cheaper: 'mdi-tag-arrow-down-outline',
  lowest: 'mdi-check-decagram-outline',
  none: 'mdi-car-search-outline',
} as const
const KIND_LABELS: Record<CarRivalPick['kind'], string> = {
  cheapest: 'El que menos pide',
  'fewer-km': 'Por esta plata, el de menos km',
}
const text = computed(() => carRivalsText(props.rivals, props.car))
/** El año es el mismo: sólo plata y kilómetros. */
const differences = (other: PublicCarListing) => carDifferences(props.car, other)
</script>

<style scoped>
.car-rivals {
  display: grid;
  gap: 16px;
  align-content: start;
  padding: 16px;
}
.car-rivals__head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
}
.car-rivals__icon--cheaper,
.car-rivals__icon--lowest {
  color: var(--cu-success-ink);
}
.car-rivals__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  text-wrap: balance;
}
.car-rivals__note {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-rivals__list {
  display: grid;
  gap: 16px;
}
.car-rivals__item {
  position: relative;
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}
.car-rivals__photo {
  display: grid;
  place-items: center;
  width: 96px;
  height: 72px;
  overflow: hidden;
  border-radius: var(--cu-radius-sm);
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.car-rivals__body {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.car-rivals__kind {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
}
.car-rivals__price {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.car-rivals__km {
  margin-left: 4px;
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-rivals__link {
  overflow: hidden;
  font-size: 0.875rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.car-rivals__diffs {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}
.car-rivals__diffs li {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}
.car-rivals__diff--better {
  font-weight: 600;
  color: var(--cu-success-ink);
}
</style>
