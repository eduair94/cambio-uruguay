<!-- The competition in one zone: what is asked, what moved, and with a plan who publishes the most. -->
<template>
  <section aria-label="Competencia">
    <VAutocomplete
      :model-value="zone"
      :items="options"
      label="Zona"
      variant="outlined"
      hide-details
      class="panel-competition__zone mb-4"
      data-testid="panel-zone"
      @update:model-value="$event && emit('update:zone', $event)"
    />
    <LoadError v-if="failed" @retry="load" />
    <VSkeletonLoader v-else-if="!reply" type="article, table" />
    <template v-else-if="reply.zone && reply.usdUyu !== null">
      <PropertyPanelZoneFacts :zone="reply.zone" :usd-uyu="reply.usdUyu" />
      <VAlert v-if="reply.plan === 'gratis'" type="info" variant="tonal" class="mt-4">
        <p class="mb-2">
          Con el <strong>plan Completo</strong> ves qué inmobiliarias publican más en la zona, cómo
          están sus precios y qué propiedades bajaron o entraron este mes.
        </p>
        <VBtn
          color="primary"
          variant="flat"
          :to="localePath('/cuenta/sin-publicidad?plan=completo')"
          >Ver el plan</VBtn
        >
      </VAlert>
      <template v-else>
        <section v-if="reply.zone.agencies.length" class="cu-gap-above">
          <h3 class="cu-block-title">Quién publica más</h3>
          <FactTable :headers="AGENCY_HEADERS" :items="reply.zone.agencies">
            <template #[`item.name`]="{ item }"
              ><strong translate="no">{{ item.name }}</strong></template
            >
            <template #[`item.homes`]="{ item }">{{ formatNumber(item.homes, 0) }}</template>
            <template #[`item.gapPct`]="{ item }">{{
              item.gapPct === null ? '—' : signedPct(item.gapPct)
            }}</template>
          </FactTable>
        </section>
        <section v-if="reply.lowered.length" class="cu-gap-above">
          <h3 class="cu-block-title">Bajaron el precio hace poco</h3>
          <PropertyPanelHomes
            :homes="reply.lowered"
            :usd-uyu="reply.usdUyu"
            label="las que bajaron el precio"
          />
        </section>
        <section v-if="reply.entered.length" class="cu-gap-above">
          <h3 class="cu-block-title">Las últimas en entrar</h3>
          <PropertyPanelHomes
            :homes="reply.entered"
            :usd-uyu="reply.usdUyu"
            label="las últimas en entrar"
          />
        </section>
      </template>
    </template>
    <VAlert v-else type="info" variant="tonal">
      Hay menos de ocho propiedades publicadas en esta zona: no alcanzan para compararlas.
    </VAlert>
  </section>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components'
import { formatNumber } from '~/utils/format'
import { signedPct } from '~/utils/propertyEstimate'
import type { PanelZoneReply } from '~/utils/propertyPanel'

const props = defineProps<{ zone: string; options: readonly { title: string; value: string }[] }>()
const emit = defineEmits<{ 'update:zone': [zone: string] }>()
const { authFetch } = useAuthFetch()
const localePath = useLocalePath()

const AGENCY_HEADERS = [
  { key: 'name', title: 'Inmobiliaria' },
  { key: 'homes', title: 'Publicadas' },
  { key: 'gapPct', title: 'Contra lo estimado' },
]
const reply = ref<PanelZoneReply | null>(null)
const failed = ref(false)
async function load() {
  const { zone } = props
  reply.value = null
  failed.value = false
  try {
    const found = await authFetch<PanelZoneReply>('/api/property-panel/zona', {
      query: { id: zone },
    })
    if (zone === props.zone) reply.value = found
  } catch {
    if (zone === props.zone) failed.value = true
  }
}
watch(() => props.zone, load, { immediate: true })
</script>

<style scoped>
.panel-competition__zone {
  max-width: 480px;
}
</style>
