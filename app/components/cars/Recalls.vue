<!--
  Campañas de retiro del Ministerio de Economía que nombran el modelo. Una campaña alcanza a algunos
  números de chasis: se dice «puede alcanzarlo» y se manda a la lista oficial, nunca que este auto la
  tiene. Sin campañas no se dibuja nada: no haberlas no es una garantía.
-->
<template>
  <section v-if="recalls.length" data-testid="car-recalls">
    <!-- En la ficha la campaña vive dentro de «Antes de señar»: es un subtítulo de esa sección, no
         otro título del mismo tamaño apilado debajo. -->
    <component
      :is="advert ? 'h3' : 'h2'"
      :class="
        advert ? 'car-recalls__lead text-subtitle-1 font-weight-bold mb-2' : 'cu-block-title mb-2'
      "
    >
      {{
        advert
          ? `${recalls.length === 1 ? 'Hay una campaña' : `Hay ${recalls.length} campañas`} de retiro que ${recalls.length === 1 ? 'puede' : 'pueden'} alcanzarlo`
          : `Campañas de retiro del ${name}`
      }}
    </component>
    <p class="text-body-2 mt-0 mb-3">
      Alcanzan a números de chasis puntuales y el arreglo lo hace el representante. Pedile el chasis
      al vendedor y buscalo en la lista de cada aviso.
    </p>
    <VAlert
      v-for="recall in shown"
      :key="recall.url"
      type="warning"
      density="comfortable"
      class="mb-2"
    >
      <p class="font-weight-bold mb-1">
        {{ recall.failure ? capitalized(recall.failure) : recall.title }}
      </p>
      <p v-if="recall.defect" class="text-body-2 mb-1">{{ capitalized(recall.defect) }}</p>
      <p class="text-body-2 mb-0">
        <template v-if="carRecallScope(recall)"
          >{{ capitalized(carRecallScope(recall)) }}.
        </template>
        <a :href="recall.url" v-bind="NEW_TAB">{{ source(recall) }}</a>
      </p>
    </VAlert>
    <VBtn v-if="recalls.length > shown.length" variant="text" @click="all = true">
      Ver las {{ recalls.length }} campañas
    </VBtn>
  </section>
</template>

<script setup lang="ts">
import { carRecallScope, type PublicCarRecall } from '~/utils/carCare'
import { formatCarDate } from '~/utils/cars'

const props = defineProps<{
  recalls: readonly PublicCarRecall[]
  name: string
  /** En la ficha de un aviso, ya filtradas por su año. */
  advert?: boolean
}>()
const FIRST = 2
const all = ref(false)
const shown = computed(() => (all.value ? props.recalls : props.recalls.slice(0, FIRST)))
const NEW_TAB = { target: '_blank', rel: 'noopener' }
const source = (recall: PublicCarRecall): string =>
  recall.publishedAt
    ? `Aviso del Ministerio de Economía, ${formatCarDate(`${recall.publishedAt}T12:00:00-03:00`)}`
    : 'Aviso del Ministerio de Economía'
const capitalized = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1)
</script>

<style scoped>
/* Un subtítulo de dos renglones con el interlineado de párrafo (1,75) se leía como dos títulos. */
.car-recalls__lead {
  line-height: 1.4;
  text-wrap: balance;
}
</style>
