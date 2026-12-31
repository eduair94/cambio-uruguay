<!--
  How to start selling clothes: the reader says whether they can buy stock and what worries them, and
  the four ways come back in order. Under the cards, the steps of each one; only one open at a time.
-->
<template>
  <div class="d-flex flex-column ga-4">
    <VRow>
      <VCol cols="12" md="5">
        <p :id="moneyId" class="text-body-2 font-weight-bold mb-2">
          ¿Tenés plata para comprar ropa?
        </p>
        <VBtnToggle
          v-model="hasMoney"
          mandatory
          color="primary"
          class="cu-btn-grid"
          :aria-labelledby="moneyId"
          data-testid="clothing-money"
        >
          <VBtn v-for="option in START_MONEY" :key="option.label" :value="option.value">{{
            option.label
          }}</VBtn>
        </VBtnToggle>
      </VCol>
      <VCol cols="12" md="7">
        <p :id="worryId" class="text-body-2 font-weight-bold mb-2">¿Qué te preocupa más?</p>
        <VBtnToggle
          v-model="worry"
          mandatory
          color="primary"
          class="cu-btn-grid"
          :aria-labelledby="worryId"
          data-testid="clothing-worry"
        >
          <VBtn v-for="option in START_WORRIES" :key="option.value" :value="option.value">{{
            option.label
          }}</VBtn>
        </VBtnToggle>
      </VCol>
    </VRow>

    <p class="d-sr-only" aria-live="polite">
      Empezá por <b>{{ routes[0]?.title }}</b>
    </p>
    <PhotoTiles :items="routes" icon="mdi-hanger" :eager="2" data-testid="clothing-routes" />

    <CollapsibleSection
      v-for="route in routes"
      :key="route.key"
      :title="route.title"
      icon="mdi-format-list-numbered"
      :open="opened === route.key"
      @update:open="opened = $event ? route.key : null"
    >
      <StepList :steps="route.steps" />
    </CollapsibleSection>
  </div>
</template>

<script setup lang="ts">
import {
  rankRoutes,
  START_MONEY,
  START_WORRIES,
  type RouteId,
  type StartWorry,
} from '~/utils/clothingStart'

const moneyId = useId()
const worryId = useId()
const hasMoney = ref(true)
const worry = ref<StartWorry>('perder')

const routes = computed(() => rankRoutes(hasMoney.value, worry.value))
const opened = ref<RouteId | null>(routes.value[0]!.key)
/** A new answer opens the steps of the way it puts first. */
watch(routes, ([first]) => {
  opened.value = first!.key
})
</script>
