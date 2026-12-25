<!--
  El desglose que abre el costo de una tarjeta: con qué seguro, cuántos kilómetros y de qué está hecha la
  cifra. Los renglones son los de la ficha (`carCostItems` sobre los `costs` de `/api/cars/costos/<aviso>`), así que las dos
  pantallas no pueden decir otra cosa; mientras llegan se ve el total, que ya vino con la lista.
-->
<template>
  <component
    :is="smAndDown ? VBottomSheet : VMenu"
    v-model="open"
    v-bind="overlay"
    :aria-labelledby="titleId"
  >
    <VCard class="cost-panel" data-testid="car-cost-panel">
      <DialogHeader
        title="Costo de tenerlo"
        :title-id="titleId"
        close-label="Cerrar"
        class="cost-panel__header"
        @close="close"
      />
      <VCardText class="cost-panel__body">
        <div aria-live="polite">
          <p class="text-body-2 text-medium-emphasis mb-1">
            {{ car.brand }} {{ car.model }} {{ carYearText(car) ?? '0 km' }}
          </p>
          <p v-if="monthly !== null" class="cost-panel__total" data-testid="car-cost-panel-total">
            <strong>{{ formatCarUyu(monthly) }}</strong> por mes
          </p>
          <p v-if="monthly !== null" class="text-body-2 text-medium-emphasis mb-0">
            {{ formatCarUyu(monthly * 12) }} por año, {{ note }}
          </p>
        </div>

        <VProgressLinear v-if="loading" indeterminate color="primary" aria-label="Cargando" />
        <p v-else-if="!costs" class="text-body-2 mb-0">
          No pudimos cargar el desglose. En la ficha del aviso está completo.
        </p>
        <template v-else>
          <VehiclesCoverPicker
            v-model:cover="cover"
            v-model:own="ownText"
            v-model:zone="zone"
            :options="insurance?.covers(zone) ?? []"
            :zones="insurance?.zones"
          />
          <div>
            <p :id="kmId" class="text-body-2 font-weight-bold mb-2">Kilómetros por año</p>
            <VBtnToggle
              v-model="km"
              mandatory
              color="primary"
              class="cu-btn-grid cost-panel__km"
              :aria-labelledby="kmId"
            >
              <VBtn v-for="value in CAR_COST_KM" :key="value" :value="value">
                {{ value.toLocaleString('es-UY') }}
              </VBtn>
            </VBtnToggle>
          </div>
          <VehiclesCostTable :items="items" :format="perMonth" />
          <!-- Discreto a propósito: el formulario vive en la ficha, que lo abre al llegar por el ancla. -->
          <p class="cost-panel__answer">
            <NuxtLink :to="answerPath" data-testid="car-cost-insurance-answer">
              ¿Ya lo aseguraste? Contá cuánto pagás
            </NuxtLink>
          </p>
        </template>
      </VCardText>
      <div class="cost-panel__foot">
        <VBtn
          :to="localePath(carPath(car.key))"
          variant="outlined"
          class="text-none"
          data-testid="car-cost-detail"
          @click="keepChoice"
        >
          Ver la ficha
        </VBtn>
        <VBtn
          v-if="adjustable && cover !== 'own'"
          color="primary"
          variant="flat"
          class="text-none"
          data-testid="car-cost-use"
          @click="use"
        >
          Usar en la lista
        </VBtn>
        <p v-else-if="adjustable" class="cost-panel__own">Tu cotización vale para este auto.</p>
      </div>
    </VCard>
  </component>
</template>

<script setup lang="ts">
import { VBottomSheet, VMenu } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import type { CarInsightCosts } from '~/utils/carInsight'
import {
  CAR_COST_KM,
  CAR_INSURANCE_ANSWER_ANCHOR,
  carCoverNote,
  carMonthlyCost,
  carOwnInsurance,
  formatCarUyu,
  type CarCostKm,
  type CarCostPreference,
} from '~/utils/carOwnership'
import { carPath, carYearText } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'
import {
  carCostItems,
  carInsuranceChoices,
  vehicleCostSummary,
  type VehicleCover,
  type VehicleZone,
} from '~/utils/vehicleCosts'

const props = defineProps<{
  car: PublicCarListing
  preference: CarCostPreference
  adjustable: boolean
  /** El botón que lo abre: en escritorio el menú sale de ahí, y ahí vuelve el foco al cerrar. */
  activator?: HTMLElement
}>()
const emit = defineEmits<{ use: [preference: CarCostPreference] }>()
const open = defineModel<boolean>({ required: true })
const { smAndDown } = useDisplay()
const localePath = useLocalePath()
const titleId = useId()
const kmId = useId()
/**
 * Lo abre y lo cierra el botón de la tarjeta, no Vuetify. En escritorio es un VMenu que se comporta como el
 * diálogo que anuncia el botón: sin `retainFocus`, adentro de la vista rápida el Tab se iba del panel; sin
 * `activatorProps`, VMenu reescribe el botón como «menú». Tocar una opción no lo cierra.
 */
const overlay = computed(() => ({
  activator: props.activator,
  openOnClick: false,
  activatorProps: { 'aria-haspopup': 'dialog', 'aria-expanded': String(open.value) },
  ...(smAndDown.value
    ? { scrollable: true }
    : {
        role: 'dialog',
        retainFocus: true,
        openOnArrow: false,
        closeOnContentClick: false,
        location: 'end center' as const,
        offset: 8,
        width: 420,
        maxWidth: 420,
      }),
}))
/** Adentro de la vista rápida un VMenu no devuelve el foco al botón cuando lo cierra la cruz. */
function close() {
  open.value = false
  props.activator?.focus({ preventScroll: true })
}

const cover = ref<VehicleCover>(props.preference.cover)
const km = ref<CarCostKm>(props.preference.km)
const ownText = ref('')
// La lista puede haber cambiado de seguro con este panel ya montado. Cada valor por su lado: `preference` es
// otro objeto con cada filtro, y cambiar los km no puede borrar la cotización que la persona escribió.
watch(
  () => props.preference.cover,
  next => {
    cover.value = next
  }
)
watch(
  () => props.preference.km,
  next => {
    km.value = next
  }
)

const costs = ref<CarInsightCosts | null>(null)
const loading = ref(false)
/** Se pide al abrir; si falló, la próxima vez que se abre se pide de nuevo. */
async function load() {
  if (costs.value || loading.value) return
  loading.value = true
  costs.value = await $fetch<{ costs: CarInsightCosts | null }>(
    `/api/cars/costos/${encodeURIComponent(props.car.key)}`,
    { retry: 0 }
  )
    .then(response => response.costs)
    .catch(() => null)
  loading.value = false
}
watch(
  open,
  isOpen => {
    if (isOpen) void load()
  },
  { immediate: true }
)

const costPreference = useCarCostPreference()
const insurance = computed(() => (costs.value ? carInsuranceChoices(costs.value) : null))
/** Dónde dijo la persona que va a tener el auto; sin decirlo, la zona del aviso. */
const chosenZone = ref<VehicleZone>(costPreference.value?.zone ?? null)
const zone = computed<VehicleZone>({
  get: () => chosenZone.value ?? insurance.value?.zone ?? null,
  set: next => {
    chosenZone.value = next
    // La zona es de la persona: el próximo panel y la ficha arrancan de acá, aunque no toque «Ver la ficha».
    costPreference.value = { ...(costPreference.value ?? props.preference), zone: next }
  },
})
const ownUyu = computed(() => carOwnInsurance(ownText.value).annualUyu)
const { unit: economyUnit } = useCarEconomyUnit()
const items = computed(() =>
  costs.value
    ? carCostItems(costs.value, {
        kmYear: km.value,
        cover: cover.value,
        ownInsuranceUyu: ownUyu.value,
        zone: zone.value,
        economyUnit: economyUnit.value,
      }).filter(item => item.cash)
    : []
)
/** La cifra de la lista es la de la zona del aviso: con otra zona, el todo riesgo se suma acá. */
const otherZone = computed(
  () =>
    cover.value === 'total' &&
    chosenZone.value !== null &&
    !!costs.value &&
    chosenZone.value !== (costs.value.insurance?.zone ?? null)
)
/** La cifra de la tarjeta manda cuando es la misma cuenta: evita un peso de diferencia por redondeo. */
const monthly = computed(() => {
  const listed =
    cover.value === 'own' || otherZone.value
      ? null
      : carMonthlyCost(props.car.ownership, { km: km.value, cover: cover.value })
  if (listed !== null || !items.value.length) return listed
  return Math.round(vehicleCostSummary(items.value, km.value).cashAnnualUyu / 12)
})
const note = computed(() => {
  if (cover.value !== 'own') return carCoverNote(cover.value)
  return ownUyu.value ? 'con el seguro que escribiste' : carCoverNote('soa')
})
function use() {
  if (cover.value === 'own') return
  open.value = false
  emit('use', { km: km.value, cover: cover.value })
}
/** La ficha abre con este seguro, estos kilómetros y la zona que eligió la persona. */
function keepChoice() {
  costPreference.value = {
    km: km.value,
    cover: cover.value,
    ...(cover.value === 'own' && { own: { carKey: props.car.key, annualUyu: ownUyu.value } }),
    ...(chosenZone.value && { zone: chosenZone.value }),
  }
}
const perMonth = (annualUyu: number): string => formatCarUyu(annualUyu / 12)
/** «¿Cuánto pagás de seguro?» de la ficha (components/cars/InsuranceAnswer.vue), ya abierto. */
const answerPath = computed(
  () => `${localePath(carPath(props.car.key))}#${CAR_INSURANCE_ANSWER_ANCHOR}`
)
</script>

<style scoped>
/* La hoja del teléfono y el menú de escritorio deslizan la tarjeta entera: el encabezado y los botones quedan. */
.cost-panel {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.cost-panel__header,
.cost-panel__foot {
  position: sticky;
  z-index: 1;
  flex: none;
}
.cost-panel__header {
  top: 0;
}
.cost-panel__body {
  display: grid;
  gap: 16px;
  flex: none;
  padding: 16px 20px;
  font-variant-numeric: tabular-nums;
}
.cost-panel__total {
  margin: 0;
}
.cost-panel__total strong {
  font-size: 1.5rem;
  line-height: 1.2;
}
.cost-panel__km {
  --cu-btn-grid-min: 5rem;
}
.cost-panel__foot {
  bottom: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: 8px;
  padding: 12px 20px max(12px, env(safe-area-inset-bottom));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}
.cost-panel__foot > .v-btn {
  min-height: 44px;
}
.cost-panel__answer {
  margin: 0;
  font-size: 0.8rem;
}
.cost-panel__own {
  margin: 0;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
