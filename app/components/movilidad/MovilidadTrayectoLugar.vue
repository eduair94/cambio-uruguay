<!--
  Un punto del trayecto (salida o llegada): el buscador de calles y lugares sobre Photon /
  OpenStreetMap (/api/movilidad/lugares). El mismo punto se puede tocar en el mapa; por eso el valor
  es el lugar entero y no el texto.
-->
<template>
  <VAutocomplete
    v-model="lugar"
    v-model:search="search"
    :items="items"
    :label="label"
    :loading="pending"
    :no-data-text="noData"
    :hide-no-data="!noData"
    item-title="label"
    item-value="id"
    placeholder="Calle y número, o un lugar"
    return-object
    no-filter
    clearable
    variant="outlined"
    density="comfortable"
    hide-details
    autocomplete="off"
    @focus="emit('activar')"
  >
    <template #prepend-inner>
      <span class="cu-trayecto-pin" :class="`cu-trayecto-pin--${letra}`" aria-hidden="true">{{
        letra
      }}</span>
    </template>
  </VAutocomplete>
</template>

<script setup lang="ts">
// VAutocomplete no está en el registro global de plugins/vuetify.ts (pesa): se importa donde se usa.
import { VAutocomplete } from 'vuetify/components'
import {
  TRAYECTO_QUERY_MIN,
  type TrayectoLugar,
  type TrayectoLugaresResponse,
} from '~/utils/trayecto'

defineProps<{ label: string; letra: 'A' | 'B' }>()
const lugar = defineModel<TrayectoLugar | null>({ default: null })
const emit = defineEmits<{ activar: [] }>()

const search = ref('')
const items = ref<TrayectoLugar[]>([])
const pending = ref(false)
const noData = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
let request: AbortController | null = null

function cancel() {
  clearTimeout(timer)
  request?.abort()
  request = null
  pending.value = false
}

watch(search, value => {
  const text = (value ?? '').trim()
  // Elegir un resultado (o tocar el mapa) escribe su nombre en el campo: eso no es una búsqueda.
  if (text === (lugar.value?.label ?? '')) return cancel()
  cancel()
  noData.value = ''
  items.value = []
  if (text.length < TRAYECTO_QUERY_MIN) return
  timer = setTimeout(() => void buscar(text), 400)
})

async function buscar(text: string) {
  const current = new AbortController()
  request = current
  pending.value = true
  try {
    const found = await $fetch<TrayectoLugaresResponse>('/api/movilidad/lugares', {
      query: { q: text },
      signal: current.signal,
      timeout: 12_000,
      retry: 0,
    })
    if (request !== current) return
    items.value = found.items
    if (!found.items.length)
      noData.value = 'No lo encontramos. Si es una esquina, tocala en el mapa.'
  } catch {
    if (request === current)
      noData.value = 'El buscador no contesta ahora. Tocá el punto en el mapa.'
  } finally {
    if (request === current) pending.value = false
  }
}

onScopeDispose(cancel)
</script>
