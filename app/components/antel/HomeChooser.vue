<!--
  Which home plan costs least for a use, on `/planes-antel-uruguay`. The use is estimated from the
  hours of video, which is nearly all of it, or typed by whoever has read it in MiAntel.
  The sum is `homeOptions` (utils/antelPlans.ts): it prices the top-ups too, because a plan that
  stops plus two top-ups is often cheaper than the next plan up.
-->
<template>
  <SurfaceCard accent>
    <div class="home-chooser">
      <VBtnToggle
        v-model="mode"
        mandatory
        color="primary"
        variant="outlined"
        density="comfortable"
        aria-label="Cómo cargar tu consumo"
      >
        <VBtn value="estimate">Estimarlo</VBtn>
        <VBtn value="known">Ya sé mis gigas</VBtn>
      </VBtnToggle>

      <VRow>
        <template v-if="mode === 'estimate'">
          <VCol cols="12" sm="4">
            <DecimalField
              v-model="hours"
              variant="outlined"
              density="comfortable"
              label="Horas de video por día"
              hint="Sumá todas las pantallas"
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="4">
            <VSelect
              v-model="quality"
              :items="VIDEO_QUALITIES"
              item-title="label"
              item-value="id"
              variant="outlined"
              density="comfortable"
              label="Calidad del video"
              :hint="`Hasta ${gbPerHour} GB por hora`"
              persistent-hint
            />
          </VCol>
          <VCol cols="12" sm="4">
            <DecimalField
              v-model="otherGb"
              variant="outlined"
              density="comfortable"
              label="Todo lo demás"
              suffix="GB por mes"
              hint="Redes, trabajo, juegos"
              persistent-hint
            />
          </VCol>
        </template>
        <VCol v-else cols="12" sm="6">
          <DecimalField
            v-model="knownGb"
            thousands
            variant="outlined"
            density="comfortable"
            label="Gigas que usás por mes"
            suffix="GB"
            hint="Lo ves en MiAntel, en el consumo del servicio"
            persistent-hint
          />
        </VCol>
        <VCol cols="12">
          <VSwitch
            v-model="wireless"
            color="primary"
            hide-details
            label="No llega fibra a mi casa"
          />
        </VCol>
      </VRow>

      <div aria-live="polite" class="home-chooser__result">
        <StatTile
          :label="`Para ${formatNumber(use, 0)} GB por mes, lo más barato`"
          :value="`${best.plan.name}: $\u00A0${formatNumber(best.monthly, 0)}`"
          :note="describe(best)"
        />
        <FactTable
          v-if="others.length"
          caption="Las opciones que siguen en precio"
          :headers="[
            { key: 'name', title: 'Lo que sigue' },
            { key: 'monthly', title: 'Por mes', align: 'end' },
            { key: 'detail', title: 'Con tu uso', prose: true },
          ]"
          :items="others"
        />
      </div>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import {
  ANTEL_HOME_TOPUP,
  VIDEO_QUALITIES,
  estimateHomeUse,
  homeOptions,
  type AntelHomeOption,
  type VideoQuality,
} from '~/utils/antelPlans'

const mode = ref<'estimate' | 'known'>('estimate')
const hours = ref<number | null>(3)
const quality = ref<VideoQuality>('hd')
const otherGb = ref<number | null>(60)
const knownGb = ref<number | null>(250)
const wireless = ref(false)

const gbPerHour = computed(
  () => VIDEO_QUALITIES.find(option => option.id === quality.value)!.gbPerHour
)
const use = computed(() =>
  mode.value === 'known'
    ? Math.max(0, knownGb.value ?? 0)
    : estimateHomeUse(hours.value, quality.value, otherGb.value)
)
const options = computed(() => homeOptions(use.value, wireless.value ? 'inalambrico' : 'fibra'))
const best = computed(() => options.value[0]!)

function describe({ plan, topUps, slows }: AntelHomeOption): string {
  const parts = [`${formatNumber(plan.gb, 0)} GB incluidos`]
  if (plan.landlineFee) parts.push(`$\u00A0${plan.landlineFee} de teléfono fijo`)
  if (topUps)
    parts.push(
      `${topUps} ${topUps === 1 ? 'recarga' : 'recargas'} de $\u00A0${ANTEL_HOME_TOPUP.price}`
    )
  if (slows) parts.push(`al pasarte baja a ${plan.slowsTo} Mbps`)
  return parts.join(' · ')
}

/** Nobody tops up every other day: past this many the plan is not an alternative. */
const MAX_TOPUPS = 8
const others = computed(() =>
  options.value
    .slice(1)
    .filter(option => option.topUps <= MAX_TOPUPS)
    .slice(0, 3)
    .map(option => ({
      name: option.plan.name,
      monthly: `$\u00A0${formatNumber(option.monthly, 0)}`,
      detail: describe(option),
    }))
)
</script>

<style scoped>
.home-chooser,
.home-chooser__result {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.home-chooser > .v-btn-toggle {
  justify-self: start;
}
</style>
