<!--
  «Botón de arrepentimiento»: the link that Ley 17.250 art. 16 (Ley 20.531 art. 108, in force on
  1 January 2027) asks of whoever sells online, «en forma visible, en un lugar destacado y en el
  primer acceso». The home page and the page that sells (/cuenta/sin-publicidad) draw it on their
  first screen, in the server's HTML. Every other page has it in the menus and in the footer.

  It is not in the site bar: under the logo it crowded the bar on every page, and the owner had it
  taken out on 2026-12-31.

  The name is the law's: the same words in every language, never translated. The tooltip is.
-->
<template>
  <VBtn
    :to="localePath(WITHDRAWAL_PATH)"
    variant="outlined"
    prepend-icon="mdi-undo-variant"
    class="text-none"
    title="Solicitar la devolución de una compra hecha en este sitio"
    :data-cta="`withdrawal_${place}`"
  >
    <span lang="es" dir="ltr" translate="no">{{ WITHDRAWAL_LABEL }}</span>
  </VBtn>
</template>

<script setup lang="ts">
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

defineProps<{ place: 'home' | 'checkout' }>()

const localePath = useLocalePath()
</script>
