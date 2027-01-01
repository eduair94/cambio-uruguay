<!--
  The battery health a seller declares, against the kilometres of the car: ADAC's four values, and a
  straight line between them. It answers in words, and where ADAC has no value it says so.
-->
<template>
  <VRow>
    <VCol cols="12" md="6">
      <SurfaceCard stretch accent>
        <VRow>
          <VCol cols="6">
            <DecimalField
              v-model="km"
              thousands
              label="Kilómetros"
              placeholder="60.000"
              suffix="km"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
          <VCol cols="6">
            <DecimalField
              v-model="soh"
              label="Salud (SoH)"
              placeholder="93"
              suffix="%"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </VCol>
        </VRow>
        <div class="ev-battery__answer" aria-live="polite" data-testid="ev-battery">
          <template v-if="check">
            <p class="ev-battery__verdict" :class="`text-${VERDICTS[check.verdict].tone}`">
              <VIcon :icon="VERDICTS[check.verdict].icon" size="22" aria-hidden="true" />
              {{ VERDICTS[check.verdict].title }}
            </p>
            <p v-if="check.expected !== null" class="mb-0">
              Con esos kilómetros se espera <b class="text-no-wrap">{{ check.expected }} %</b> o
              más.
              <template v-if="check.verdict === 'bajo'">
                Pedí un informe de la batería y que el precio lo tenga en cuenta.
              </template>
              <template v-else>Probá igual la carga: el número no muestra otras fallas.</template>
            </p>
            <p v-else-if="check.verdict === 'bajo'" class="mb-0">
              Es menos de lo que se espera recién a los 50.000 km. Preguntá por qué.
            </p>
            <p v-else-if="check.verdict === 'bien'" class="mb-0">
              Es lo que se espera a los 200.000 km, y ya los pasó.
            </p>
            <p v-else class="mb-0">
              La referencia va de 50.000 a 200.000 km. Fuera de ahí, pedí un informe de la batería.
            </p>
          </template>
          <p v-else-if="km !== null && soh !== null" class="mb-0">
            Revisá los números: la salud va de 1 a 100 %, y los kilómetros, hasta un millón.
          </p>
          <p v-else class="text-medium-emphasis mb-0">
            Escribí los dos números: los kilómetros del tablero y el porcentaje del informe.
          </p>
        </div>
      </SurfaceCard>
    </VCol>
    <VCol cols="12" md="6">
      <FactTable :headers="HEADERS" :items="rows" caption="Salud mínima esperada por kilómetros" />
    </VCol>
  </VRow>
</template>

<script setup lang="ts">
import { formatCarKm } from '~/utils/cars'
import {
  ADAC_BATTERY_HEALTH,
  checkBattery,
  type BatteryVerdict,
} from '~/utils/electricCarChecklist'

const HEADERS = [
  { key: 'km', title: 'Kilómetros' },
  { key: 'soh', title: 'Salud mínima esperada' },
]
const rows = ADAC_BATTERY_HEALTH.map(row => ({ km: formatCarKm(row.km), soh: `${row.soh} %` }))

const VERDICTS: Record<BatteryVerdict, { title: string; icon: string; tone: string }> = {
  bien: { title: 'Dentro de lo esperado', icon: 'mdi-check-circle-outline', tone: 'success' },
  bajo: { title: 'Por debajo de lo esperado', icon: 'mdi-alert-outline', tone: 'warning' },
  'sin-referencia': {
    title: 'Sin valor para comparar',
    icon: 'mdi-help-circle-outline',
    tone: 'info',
  },
}

const km = ref<number | null>(null)
const soh = ref<number | null>(null)
const check = computed(() => checkBattery(km.value, soh.value))
</script>

<style scoped>
/* Tall enough for the longest answer on a desktop: writing the second number moves nothing. */
.ev-battery__answer {
  min-height: 6.5rem;
  margin-top: var(--cu-space-4);
}
.ev-battery__verdict {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
  margin-bottom: var(--cu-space-1);
  font-weight: 600;
}
</style>
