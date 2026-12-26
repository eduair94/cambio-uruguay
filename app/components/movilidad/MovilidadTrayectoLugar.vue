<!-- Un punto del trayecto (salida o llegada), con su letra. El mismo punto se puede tocar en el mapa. -->
<template>
  <MapPlaceField
    v-model="lugar"
    :label="label"
    fallback="Tocá el punto en el mapa."
    @focus="emit('activar')"
  >
    <template #icon>
      <span class="cu-trayecto-pin" :class="`cu-trayecto-pin--${letra}`" aria-hidden="true">{{
        letra
      }}</span>
    </template>
  </MapPlaceField>
</template>

<script setup lang="ts">
import type { TrayectoLugar } from '~/utils/trayecto'

defineProps<{ label: string; letra: 'A' | 'B' }>()
const lugar = defineModel<TrayectoLugar | null>({ default: null })
const emit = defineEmits<{ activar: [] }>()
</script>
