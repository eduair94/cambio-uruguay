<!-- Lo que dice de un residencial la lista oficial más avanzada que lo nombra, con su fecha. -->
<template>
  <p>
    <template v-if="entry.status === 'habilitado'">
      <template v-if="entry.places">
        <strong class="rs-status__places">{{ entry.places }}</strong> plazas habilitadas.
      </template>
      En la lista de <span>{{ currentList }}</span>
    </template>
    <template v-else-if="entry.status === 'estuvo-habilitado'">
      Figuraba en la lista de habilitados de
      <span>{{ residencialMonth(entry.lastLicensed!) }}</span> y no está en la de
      <span>{{ currentList }}</span
      >.
      <template v-if="entry.socialCertificate">Tiene el certificado social del MIDES.</template>
    </template>
    <template v-else-if="entry.status === 'certificado-social'">
      Pasó la segunda de tres etapas. No está en la lista de habilitados de
      <span>{{ currentList }}</span>
    </template>
    <template v-else>
      Certificado de registro de <span>{{ entry.registeredIn }}</span
      >, la primera de tres etapas. Puede haber cerrado
    </template>
  </p>
</template>

<script setup lang="ts">
import {
  type ResidencialEntry,
  type ResidencialesEditions,
  residencialMonth,
} from '~/utils/residenciales'

const props = defineProps<{ entry: ResidencialEntry; editions: ResidencialesEditions }>()
const currentList = computed(() => residencialMonth(props.editions.licensed))
</script>

<style scoped>
.rs-status__places {
  color: rgb(var(--v-theme-on-surface));
}
</style>
