<!--
  Por qué un aviso de Facebook que alguien guardó ya no está a la venta: vendido, reservado o
  pausado (docs/app/FB_FOTOS.md). Una etiqueta neutra, nunca roja: no es un error de la persona ni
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
import type { FacebookItemState } from '~/utils/facebookItem'

/** Sin estado (el aviso sigue a la venta, o no es de Facebook) no dibuja nada. */
defineProps<{ state?: FacebookItemState | null }>()

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      sold: 'Se vendió en Facebook',
      reserved: 'Reservado en Facebook',
      paused: 'Pausado en Facebook',
    },
    en: {
      sold: 'Sold on Facebook',
      reserved: 'Reserved on Facebook',
      paused: 'Paused on Facebook',
    },
    pt: {
      sold: 'Vendido no Facebook',
      reserved: 'Reservado no Facebook',
      paused: 'Pausado no Facebook',
    },
  },
})
</script>
