<!--
  El costo de tenerlo en la tarjeta de un aviso, como botón que abre su desglose (comp aprobado el
  2026-12-03). Las cifras las precalcula la corrida de autos (classes/autos/ownership.ts); acá sólo se elige
  la de los kilómetros y la cobertura con que la persona está mirando.

  El panel se monta con el primer toque: una lista tiene 24 tarjetas y casi ninguna se abre.
-->
<template>
  <div v-if="car.ownership" class="car-cost" data-testid="car-monthly-cost">
    <VBtn
      v-if="monthly !== null"
      ref="trigger"
      block
      variant="tonal"
      color="primary"
      class="car-cost__open"
      aria-haspopup="dialog"
      :aria-expanded="open"
      data-testid="car-cost-open"
      @pointerenter.once="loadPanel"
      @click="toggle"
    >
      <span class="car-cost__content">
        <strong>{{ formatCarUyu(monthly) }} por mes</strong>
        <VIcon
          icon="mdi-chevron-down"
          size="20"
          class="car-cost__chevron"
          :class="{ 'car-cost__chevron--open': open }"
          aria-hidden="true"
        />
        <span class="car-cost__note">{{ carCoverNote(preference.cover) }}</span>
        <!-- A la vista alcanza la flecha (dueño, 2026-12-03); a quien no la ve se lo dice el texto. -->
        <span class="d-sr-only">Ver el desglose</span>
      </span>
    </VBtn>
    <p class="car-cost__patente">
      Patente {{ formatCarPatente(car.ownership.patente) }} por año
      <span class="car-cost__note">({{ carPatenteShortSource(car.ownership.patente) }})</span>
    </p>

    <CostPanel
      v-if="used"
      v-model="open"
      :car="car"
      :preference="preference"
      :adjustable="adjustable"
      :activator="trigger?.$el"
      @use="emit('use', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import {
  CAR_COST_DEFAULT,
  carCoverNote,
  carMonthlyCost,
  carPatenteShortSource,
  formatCarPatente,
  formatCarUyu,
  type CarCostPreference,
} from '~/utils/carOwnership'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = withDefaults(
  defineProps<{
    car: PublicCarListing
    preference?: CarCostPreference
    /** La lista puede mirarse entera con otro seguro u otros kilómetros (`use`). */
    adjustable?: boolean
  }>(),
  { preference: () => CAR_COST_DEFAULT, adjustable: false }
)
const emit = defineEmits<{ use: [preference: CarCostPreference] }>()

const track = useTrack()
const trigger = ref<ComponentPublicInstance | null>(null)
const open = ref(false)
const used = ref(false)
const monthly = computed(() => carMonthlyCost(props.car.ownership, props.preference))

/** El mouse que se acerca o el dedo que toca ya piden el panel: el clic lo encuentra listo. */
const loadPanel = () => import('~/components/cars/CostPanel.vue')
const CostPanel = defineAsyncComponent(loadPanel)

async function toggle() {
  if (!used.value) {
    used.value = true
    track('car_cost_breakdown', { cover: props.preference.cover })
    await nextTick()
  }
  open.value = !open.value
}
</script>

<style scoped>
.car-cost {
  display: grid;
  gap: 8px;
  font-variant-numeric: tabular-nums;
}
.car-cost__open {
  /* Encima del enlace del título, que cubre la tarjeta entera; la patente queda debajo y lleva a la ficha. */
  position: relative;
  z-index: 1;
  min-height: 48px;
  padding: 8px 8px 8px 12px;
  border: 1px solid rgba(var(--v-theme-primary), 0.45);
  border-radius: 8px;
  font-size: 0.8rem;
  letter-spacing: normal;
  text-transform: none;
}
.car-cost__open :deep(.v-btn__content) {
  width: 100%;
}
.car-cost__content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 0 8px;
  width: 100%;
  text-align: start;
  font-weight: 400;
  line-height: 1.35;
  color: rgb(var(--v-theme-on-surface));
}
.car-cost__content strong {
  font-size: 1rem;
  white-space: nowrap;
}
.car-cost__chevron {
  grid-area: 1 / 2 / span 2;
  place-self: center end;
  color: var(--cu-primary-ink);
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.car-cost__chevron--open {
  transform: rotate(180deg);
}
.car-cost__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.car-cost__patente {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
}
@media (prefers-reduced-motion: reduce) {
  .car-cost__chevron {
    transition: none;
  }
}
</style>
