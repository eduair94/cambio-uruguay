<!--
  «Cuánto cuesta tener este auto» en la ficha de un aviso: el mismo desglose del tasador
  (<VehiclesCostBreakdown>), con el seguro voluntario para sumar y lo que se viene.
-->
<template>
  <VehiclesCostBreakdown
    vehicle="auto"
    :heading="`Cuánto cuesta tener este ${car.model}`"
    :build="build"
    :default-km-year="costs.kmYear"
    price-label="el precio del aviso"
    :price-text="formatCarUsd(car.priceUsd)"
    :energy-unit="costs.fuel === 'electrico' ? 'kWh' : 'L'"
    :insurance="insurance"
    :preference="preference"
    data-testid="car-ownership-costs"
  >
    <h3 class="text-subtitle-1 font-weight-bold mt-6 mb-2">Lo que se viene</h3>
    <ul class="car-next cu-list-reset">
      <li v-if="care?.service" data-testid="car-next-service">
        <VIcon icon="mdi-wrench-outline" size="20" aria-hidden="true" />
        <span class="car-next__what">
          {{ nextService ? `Service de los ${km(nextService.atKm)} km` : 'Service' }}
        </span>
        <strong>{{ range(care.service) }}</strong>
        <span class="car-next__why">
          <template v-if="nextService && !isNew">Le faltan {{ km(nextService.inKm) }} km. </template
          >Precio para este modelo en
          <a :href="care.service.url" target="_blank" rel="noopener nofollow">{{
            care.service.shop
          }}</a
          >, taller independiente, leído el {{ formatCarDate(care.service.readAt) }}; cada
          {{ km(CAR_SERVICE_EVERY_KM) }} km.
        </span>
      </li>
      <li v-if="care?.official && official && officialPrice" data-testid="car-next-official">
        <VIcon icon="mdi-shield-check-outline" size="20" aria-hidden="true" />
        <span class="car-next__what">Service oficial de los {{ km(official.atKm) }} km</span>
        <strong class="car-next__official">
          {{ officialPrice.usd }}
          <span v-if="officialPrice.uyu" class="car-next__uyu">({{ officialPrice.uyu }})</span>
        </strong>
        <span class="car-next__why">
          <template v-if="!isNew && (official.atKm !== nextService?.atKm || !care.service)"
            >Le faltan {{ km(official.inKm) }} km. </template
          >Lista de
          <a :href="care.official.url" target="_blank" rel="noopener nofollow">{{
            care.official.brand
          }}</a>
          en dólares con IVA, leída el {{ formatCarDate(care.official.readAt)
          }}<template v-if="(car.km ?? 0) >= official.cycleKm"
            >; la lista llega a los {{ km(official.cycleKm) }} km y vuelve a empezar</template
          >. Precio sugerido en la red oficial, sin piezas de desgaste<template
            v-if="care.official.brand !== 'BYD'"
          >
            ni aceite de caja automática</template
          >.
        </span>
      </li>
      <li data-testid="car-next-where">
        <VIcon icon="mdi-map-marker-outline" size="20" aria-hidden="true" />
        <span class="car-next__what">Dónde hacer el service</span>
        <span class="car-next__why">
          <NuxtLink :to="localePath(workshops.to)">{{ workshops.label }}</NuxtLink
          >: los que nombra la marca. También hay
          <NuxtLink :to="localePath(WORKSHOPS_PATH)">talleres mecánicos</NuxtLink> de tu zona.
        </span>
      </li>
      <li v-if="care?.belt" data-testid="car-next-belt">
        <VIcon icon="mdi-cog-outline" size="20" aria-hidden="true" />
        <span class="car-next__what">Correa de distribución</span>
        <strong>{{ range(care.belt) }}</strong>
        <span class="car-next__why">
          <template v-if="isNew">Si se corta, puede romper el motor.</template>
          <template v-else>
            Pedí el comprobante del último cambio: si se corta, puede romper el motor.
          </template>
          El intervalo está en el manual. Precio en
          <a :href="care.belt.url" target="_blank" rel="noopener nofollow">{{ care.belt.shop }}</a
          >.
        </span>
      </li>
      <li>
        <VIcon icon="mdi-calendar-month-outline" size="20" aria-hidden="true" />
        <span class="car-next__what">Patente 2027, seis cuotas</span>
        <strong>{{ formatCarUyu(patente.instalmentOnTimeUyu) }}</strong>
        <span class="car-next__why">
          Cada una, pagando en fecha. El año entero al contado:
          {{ formatCarUyu(patente.yearUpfrontUyu) }}.
          <template v-if="costs.fuel !== 'electrico' && !isNew">
            En los de combustión, 2027 mantiene los valores de 2026.
          </template>
          <NuxtLink :to="localePath(PATENTE_CALCULATOR_PATH)">Calculadora de patente</NuxtLink>.
        </span>
      </li>
      <li>
        <VIcon icon="mdi-clipboard-check-outline" size="20" aria-hidden="true" />
        <span class="car-next__what">
          {{ inspection.year ? `Inspección técnica en ${inspection.year}` : 'Inspección técnica' }}
        </span>
        <strong>{{ formatCarUyu(CAR_INSPECTION.priceUyu) }}</strong>
        <span class="car-next__why">
          Si está empadronado en Montevideo: a los {{ CAR_INSPECTION.firstAge }} años y después
          {{ inspection.every }}.
          <template v-if="!isNew">Pedile al vendedor la última. </template>Precio de Aut/ok de abril
          de 2026; <a :href="CAR_INSPECTION.sourceUrl" target="_blank" rel="noopener">la norma</a>.
        </span>
      </li>
    </ul>
    <CarsInsuranceAnswer :car="car" class="mt-6" />
  </VehiclesCostBreakdown>
</template>

<script setup lang="ts">
import {
  CAR_SERVICE_EVERY_KM,
  carNextService,
  carOfficialNext,
  carOfficialPrice,
  type PublicCarCare,
  type PublicCarService,
} from '~/utils/carCare'
import type { CarInsightCosts } from '~/utils/carInsight'
import { CAR_INSPECTION, carInspectionDue, formatCarUyu } from '~/utils/carOwnership'
import { formatCarDate, formatCarUsd } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'
import { WORKSHOPS_PATH, officialServicesLink } from '~/utils/officialServices'
import { PATENTE_CALCULATOR_PATH, patenteAmounts } from '~/utils/patenteCalculator'
import {
  carCostItems,
  carInsuranceChoices,
  type CarCostChoice,
  type VehicleCostOptions,
} from '~/utils/vehicleCosts'

const props = defineProps<{
  car: PublicCarListing
  costs: CarInsightCosts
  preference?: CarCostChoice
  care?: PublicCarCare | null
}>()

const localePath = useLocalePath()
const workshops = computed(() => officialServicesLink(props.car.brandSlug))
const build = (options: VehicleCostOptions) => carCostItems(props.costs, options)
const insurance = computed(() => carInsuranceChoices(props.costs))
const patente = computed(() => patenteAmounts(props.costs.patenteUyu))
const isNew = computed(() => props.car.condition === 'new')
/** Un 0 km empieza por el primero; en un usado, «0 km» es que el aviso no lo dice. */
const nextService = computed(() =>
  isNew.value
    ? { atKm: CAR_SERVICE_EVERY_KM, inKm: CAR_SERVICE_EVERY_KM }
    : carNextService(props.car.km)
)
/** El próximo de la lista del representante: eléctricas y de combustión, cada una con la suya. */
const official = computed(() =>
  carOfficialNext(props.care?.official, {
    km: props.car.km,
    year: props.car.year,
    electric: props.costs.fuel === 'electrico',
  })
)
const officialPrice = computed(() =>
  official.value ? carOfficialPrice(official.value.step, props.costs.usdUyu) : null
)
const km = (value: number): string => value.toLocaleString('es-UY')
/** Con varias motorizaciones del modelo, el rango entre ellas. */
const range = (service: PublicCarService): string =>
  service.minUyu === service.maxUyu
    ? formatCarUyu(service.minUyu)
    : `${formatCarUyu(service.minUyu)} a ${formatCarUyu(service.maxUyu)}`
const inspection = computed(() => carInspectionDue(props.car.year, new Date().getFullYear()))
</script>

<style scoped>
.car-next {
  display: grid;
  gap: 16px;
}
.car-next li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  gap: 4px 12px;
  align-items: baseline;
}
.car-next .v-icon {
  align-self: start;
  color: var(--cu-primary-ink);
}
.car-next__what {
  font-weight: 600;
}
.car-next strong {
  font-variant-numeric: tabular-nums;
}
/* Dólares y pesos en un renglón cada uno: juntos le comen el ancho al rótulo en el celular. */
.car-next__official {
  text-align: end;
}
.car-next__uyu {
  display: block;
  font-weight: 400;
  font-size: 0.8rem;
}
.car-next__why {
  grid-column: 2 / -1;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
