<template>
  <VCard variant="outlined" class="pa-4 pa-md-5" data-testid="itau-cash-desk">
    <h2 class="text-subtitle-1 font-weight-bold mb-2">{{ heading }}</h2>
    <p class="text-body-2 mb-2">{{ body }}</p>
    <p class="text-caption text-medium-emphasis mb-1">
      La tabla de abajo sale del padrón del BCU, que no dice qué sucursal tiene caja. Antes de ir a
      depositar o retirar una suma importante, llamá al {{ ITAU_PHONE }}.
    </p>
    <p class="text-caption text-medium-emphasis mb-3">
      Fuente, consultada el {{ verifiedOn }}:
      <a :href="ITAU_SOURCE.url" target="_blank" rel="noopener noreferrer" class="cu-link">
        listado de sucursales de Itaú
      </a>
    </p>
    <NuxtLink :to="localePath(GUIDE_PATH)" class="cu-link d-inline-flex align-center ga-1">
      Las sucursales con caja, con dirección y horario
      <VIcon size="small" icon="mdi-arrow-right" />
    </NuxtLink>
  </VCard>
</template>

<script setup lang="ts">
import {
  itauCashDeskNote,
  ITAU_PHONE,
  ITAU_SOURCE,
  ITAU_RECHECKED_AT,
} from '~/utils/itauSucursales'

const props = defineProps<{
  /** Departamento de la página (`/sucursales/itau/<dept>`); sin él, todo el país. */
  dept?: string
  /** Departamento como se muestra («Montevideo»). */
  deptLabel?: string
}>()

const GUIDE_PATH = '/guias/sucursales-itau-con-caja-uruguay'
const localePath = useLocalePath()

const note = computed(() => itauCashDeskNote(props.dept, props.deptLabel))
const heading = computed(() => note.value.heading)
const body = computed(() => note.value.body)

const verifiedOn = (() => {
  const [y, m, d] = ITAU_RECHECKED_AT.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
})()
</script>
