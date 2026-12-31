<!--
  «¿Te toca registrarte?»: three answers of the owner against arts. 3, 4 and 12 of the decree.

  Its own component because no piece of the kit asks: `FactTable` lists which services count, and this
  says what they mean for one house, with the date that applies to it. It opens on the least a host can
  do (clean before and after, hand over the key), which is the case the decree leaves out. The rule is
  `registryVerdict`, in the page's catalogue; nothing leaves the browser.
-->
<template>
  <SurfaceCard accent>
    <fieldset class="registry-checker__group mb-4">
      <legend class="text-subtitle-1 font-weight-bold mb-1">¿Qué incluye la estadía?</legend>
      <VRow dense>
        <VCol v-for="option in REGISTRY_SERVICE_OPTIONS" :key="option.id" cols="12" sm="6">
          <VCheckbox
            v-model="services"
            :value="option.id"
            :label="option.label"
            color="primary"
            density="comfortable"
            hide-details
          />
        </VCol>
      </VRow>
    </fieldset>
    <VRow>
      <VCol cols="12" sm="6">
        <fieldset class="registry-checker__group">
          <legend class="text-subtitle-1 font-weight-bold mb-1">¿Cuánto dura cada estadía?</legend>
          <VRadioGroup v-model="shortStay" color="primary" hide-details>
            <VRadio :value="true" :label="`Hasta ${SEASONAL_MAX_DAYS} días seguidos`" />
            <VRadio :value="false" :label="`Más de ${SEASONAL_MAX_DAYS} días`" />
          </VRadioGroup>
        </fieldset>
      </VCol>
      <VCol cols="12" sm="6">
        <fieldset class="registry-checker__group">
          <legend class="text-subtitle-1 font-weight-bold mb-1">
            ¿Ya alquilabas así el {{ formatIsoDay(SEASONAL_DECREE_IN_FORCE_AT) }}?
          </legend>
          <VRadioGroup v-model="alreadyHosting" color="primary" hide-details>
            <VRadio :value="true" label="Sí" />
            <VRadio :value="false" label="No, empiezo ahora" />
          </VRadioGroup>
        </fieldset>
      </VCol>
    </VRow>
    <div class="mt-5" aria-live="polite" data-test="registry-verdict">
      <KeyNote
        :icon="verdict.applies ? 'mdi-clipboard-check-outline' : 'mdi-check-circle-outline'"
        :tone="verdict.applies ? 'warning' : 'success'"
        :title="verdict.title"
      >
        {{ verdict.detail }}
      </KeyNote>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import { SEASONAL_DECREE_IN_FORCE_AT, SEASONAL_MAX_DAYS } from '~/utils/seasonalRental'
import {
  REGISTRY_SERVICE_OPTIONS,
  REGISTRY_VERDICTS,
  registryVerdict,
} from '~/utils/touristRentalRegistry'

const services = ref(
  REGISTRY_SERVICE_OPTIONS.filter(option => !option.counts).map(option => option.id)
)
const shortStay = ref(true)
const alreadyHosting = ref(true)

// Only the host answers this: the page is read by guests too.
const { mark } = useHomeOwner()
watch([services, shortStay, alreadyHosting], mark, { once: true })

const verdict = computed(
  () =>
    REGISTRY_VERDICTS[
      registryVerdict({
        services: services.value,
        shortStay: shortStay.value,
        alreadyHosting: alreadyHosting.value,
      })
    ]
)
</script>

<style scoped>
.registry-checker__group {
  min-width: 0;
  padding: 0;
  border: 0;
}
</style>
