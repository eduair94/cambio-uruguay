<!--
  Which car to buy to sell later: the reader says what matters to them and what they can spend, and
  gets the models as cards with a photo. The table with every figure folds under them.
-->
<template>
  <div class="resale-picker">
    <div class="resale-picker__controls">
      <div v-if="goals.length > 1">
        <p :id="goalId" class="text-body-2 font-weight-bold mb-2">¿Qué te importa más?</p>
        <VBtnToggle
          v-model="goal"
          mandatory
          color="primary"
          class="cu-btn-grid"
          :aria-labelledby="goalId"
          data-testid="resale-goal"
        >
          <VBtn v-for="option in goals" :key="option.value" :value="option.value">{{
            option.label
          }}</VBtn>
        </VBtnToggle>
      </div>
      <VSelect
        v-model="budget"
        :items="RESALE_BUDGETS"
        label="Cuánto querés gastar"
        variant="outlined"
        density="comfortable"
        hide-details
        class="resale-picker__budget"
        data-testid="resale-budget"
      />
    </div>

    <EmptyResults
      v-if="!total"
      art="autos"
      title="Ningún modelo cumple las dos elecciones"
      clearable
      @clear="budget = 0"
    >
      Probá con otro monto.
    </EmptyResults>
    <p v-else class="text-body-2 mb-0" aria-live="polite">
      <template v-if="total === 1">Un solo modelo cumple lo que elegiste.</template>
      <template v-else-if="goal === 'keep'">
        <b>{{ total }}</b> modelos, del que más conserva el precio al que menos.
      </template>
      <template v-else-if="goal === 'fast'">
        <b>{{ total }}</b> modelos de venta rápida, del más rápido al menos.
      </template>
      <template v-else>
        <b>{{ total }}</b> modelos que conservan más que el del medio y además son de venta rápida.
      </template>
    </p>

    <PhotoTiles
      v-if="total"
      v-slot="{ item }"
      :items="picks"
      icon="mdi-car-outline"
      :visible="8"
      more-label="Ver los demás modelos"
      :eager="2"
      proper
      data-testid="resale-models"
    >
      <span class="photo-tiles__figure"
        >Conserva <strong>{{ item.keep }}</strong></span
      >
      <span v-if="item.tier" class="photo-tiles__meta resale-picker__speed">
        <LevelMeter :level="SPEED[item.tier].level" />{{ SPEED[item.tier].label }}
      </span>
      <span class="photo-tiles__meta"
        >Piden <span class="text-no-wrap">{{ item.asked }}</span></span
      >
    </PhotoTiles>

    <CollapsibleSection title="Comparar todos los modelos en una tabla" icon="mdi-table">
      <CarResaleModelsTable :models="data.models" />
    </CollapsibleSection>
  </div>
</template>

<script setup lang="ts">
import { RESALE_BUDGETS, RESALE_GOALS, resalePicks, resaleTile } from '~/utils/carResale'
import { carMarketPath } from '~/utils/cars'
import type { PublicCarResaleSnapshotData, PublicCarSaleSpeedTier } from '~/utils/carsPublic'

const props = defineProps<{ data: PublicCarResaleSnapshotData }>()

const SPEED: Record<PublicCarSaleSpeedTier, { level: 1 | 2 | 3; label: string }> = {
  fast: { level: 3, label: 'Venta rápida' },
  normal: { level: 2, label: 'Venta normal' },
  slow: { level: 1, label: 'Venta lenta' },
}

const localePath = useLocalePath()
const goalId = useId()
const goal = ref<(typeof RESALE_GOALS)[number]['value']>('keep')
const budget = ref<number>(0)

/** A goal no model meets (the job has not measured how fast they go yet) is not offered. */
const goals = computed(() =>
  RESALE_GOALS.filter(option => resalePicks(props.data, option.value, 0).length)
)
const picks = computed(() =>
  resalePicks(props.data, goal.value, budget.value).map(model => ({
    ...resaleTile(model, goal.value),
    href: localePath(carMarketPath(model.marketSlug)),
  }))
)
const total = computed(() => picks.value.length)
</script>

<style scoped>
.resale-picker {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.resale-picker__controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-4);
  align-items: flex-end;
}
.resale-picker__controls > :first-child:not(:only-child) {
  flex: 3 1 320px;
}
.resale-picker__budget {
  flex: 1 1 220px;
}
.resale-picker__speed {
  display: inline-flex;
  flex-wrap: wrap;
  /* On a phone the words go under the bars: air on both sides of them. */
  gap: var(--cu-space-1) var(--cu-space-2);
  margin-top: var(--cu-space-1);
  align-items: center;
}
</style>
