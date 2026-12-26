<!--
Qué quiere decir cada estado de la lista: las tres etapas del trámite y lo que un nombre que salió de la
lista de habilitados NO prueba. La comparten la página de todo el país y las de zona.
-->
<template>
  <div class="cu-prose cu-links rs-help">
    <StepList :steps="RESIDENCIALES_STAGES" />
    <p>
      <strong>Con certificado social del MIDES:</strong> pasó dos etapas y no figura entre los
      habilitados. Puede estar esperando la tercera.
    </p>
    <p>
      <strong>Estuvo habilitado:</strong> una lista anterior lo nombraba y la vigente no. Pudo
      vencer la habilitación, haber cerrado o haber cambiado de nombre. Las listas no dicen cuál de
      las tres.
    </p>
    <p v-if="editions">
      <strong>Sólo en el registro del MSP:</strong> la planilla que publica el ministerio es de
      <span>{{ residencialMonth(editions.registry) }}</span> y junta los certificados de muchos
      años. Algunos de esos residenciales ya no existen: llamá antes de ir.
    </p>
  </div>
</template>

<script setup lang="ts">
import { residencialMonth, type ResidencialesEditions } from '~/utils/residenciales'
import { RESIDENCIALES_STAGES } from '~/utils/residencialesContent'

defineProps<{ editions: ResidencialesEditions | null }>()
</script>

<style scoped>
.rs-help p {
  margin: var(--cu-space-3) 0 0;
}
</style>
