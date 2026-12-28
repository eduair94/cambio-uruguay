<!--
  «Contactar» de un negocio: abre el popup con su teléfono y su horario (Google Maps, pedidos al tocar) y lo que se
  sabe de su WhatsApp, con «Llamar» y «Escribir». El ícono dice de antemano si se le puede escribir.
-->
<template>
  <VBtn
    v-bind="$attrs"
    color="primary"
    :prepend-icon="entry.whatsapp ? 'mdi-whatsapp' : 'mdi-phone-outline'"
    aria-haspopup="dialog"
    :aria-label="`Contactar a ${entry.name}`"
    data-testid="negocio-contacto"
    @click="show"
    >Contactar</VBtn
  >
  <LazyLeadWhatsappDialog
    v-if="used"
    v-model:open="open"
    heading="Contactar"
    :place-name="entry.name"
    :detail-url="`/api/negocios/${rubro.key}/contacto/${encodeURIComponent(entry.placeId)}`"
  />
</template>

<script setup lang="ts">
import type { NegocioCard } from '~/utils/negocios'
import type { NegocioRubro } from '~/utils/negociosRubros'

defineOptions({ inheritAttrs: false })
defineProps<{ rubro: NegocioRubro; entry: NegocioCard }>()
/** El popup se descarga recién la primera vez que alguien lo abre. */
const used = ref(false)
const open = ref(false)
function show() {
  used.value = true
  open.value = true
}
</script>
