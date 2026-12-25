<!--
  Por qué un aviso de Facebook que alguien guardó ya no está a la venta: vendido, reservado,
  pausado o retirado (docs/app/FB_FOTOS.md). Una etiqueta neutra, nunca roja: no es un error de la persona ni
  algo que se pueda deshacer. La usan la lista de guardados de los directorios y «Mi lista» de equipar.
-->
<template>
  <VChip
    v-if="state"
    size="small"
    variant="tonal"
    label
    :data-state="state"
    data-testid="facebook-state"
    >{{ t(state) }}</VChip
  >
</template>

<script setup lang="ts">
import { FACEBOOK_STATE_LABELS, type FacebookItemState } from '~/utils/facebookItem'

/** Sin estado (el aviso sigue a la venta, o no es de Facebook) no dibuja nada. */
defineProps<{ state?: FacebookItemState | null }>()

// Las mismas palabras que el aviso de «Avisarme si se vende» (utils/facebookItem.ts).
const { t } = useI18n({ useScope: 'local', messages: FACEBOOK_STATE_LABELS })
</script>
