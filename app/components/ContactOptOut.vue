<!--
  «¿Es tu número? Sacalo de este sitio», con su confirmación: la baja de un teléfono, igual en la
  ficha de un aviso (ContactReveal.vue) y en la mesa de contactos de productos, cuyos avisos no
  tienen ficha propia (LeadWhatsappDialog.vue). La API guarda el hash del número en una sola lista
  de bajas: deja de mostrarse en cualquier aviso y ningún job lo vuelve a guardar.
-->
<template>
  <div class="contact-optout text-body-2">
    <template v-if="!confirming">
      ¿Es tu número?
      <VBtn variant="text" size="small" color="link" @click="confirming = true">
        Sacalo de este sitio
      </VBtn>
    </template>
    <template v-else>
      Lo dejamos de mostrar en este y en cualquier otro aviso del sitio.
      <span class="contact-optout__confirm">
        <VBtn color="danger" :loading="removing" @click="optOut"> Sí, sacarlo </VBtn>
        <VBtn variant="text" @click="confirming = false">Cancelar</VBtn>
      </span>
    </template>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  /** POST de la baja. */
  endpoint: string
}>()
const emit = defineEmits<{ removed: []; failed: [] }>()

const confirming = ref(false)
const removing = ref(false)

async function optOut() {
  removing.value = true
  try {
    await $fetch(props.endpoint, { method: 'POST' })
    emit('removed')
  } catch (error) {
    const failure = error as { statusCode?: number; response?: { status?: number } }
    // 404: ese número ya no estaba, que es lo que se pedía.
    if ((failure?.statusCode ?? failure?.response?.status) === 404) emit('removed')
    else emit('failed')
  } finally {
    removing.value = false
    confirming.value = false
  }
}
</script>

<style scoped>
.contact-optout {
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.contact-optout__confirm {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
</style>
