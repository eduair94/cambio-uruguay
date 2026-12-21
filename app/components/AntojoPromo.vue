<!--
  AntojoPromo — Antojo (precios de platos, antojo.cambio-uruguay.com) en las páginas de comida.
  El texto depende de la página (utils/ownSitePromos.ts). Es un subdominio nuestro: lo presenta
  como "También de Cambio Uruguay" y el enlace no lleva rel="sponsored". Igual que la banda de
  Con la tuya, no se muestra a quien aportó para navegar sin publicidad.
-->
<template>
  <OwnSitePromo
    v-if="viewerShowsAds(adFreeViewer)"
    class="cu-ads-only"
    label="También de Cambio Uruguay"
    brand="Antojo"
    :title="copy.title"
    :description="copy.description"
    :cta="copy.cta"
    :cta-label="`${copy.cta} en Antojo (se abre en una pestaña nueva)`"
    external="Se abre en una pestaña nueva"
    :href="href"
    :placement="content"
    view-event="antojo_promo_view"
    :cta-id="`antojo-${placement}`"
  />
</template>

<script setup lang="ts">
import { viewerShowsAds } from '~/utils/adFree'
import { ANTOJO_PLACEMENTS, antojoHref, type AntojoPlacement } from '~/utils/ownSitePromos'

const props = defineProps<{
  placement: AntojoPlacement
  /** The page that shows it (utm_content and the view event), e.g. `precios-de-supermercado`. */
  content: string
}>()

const adFreeViewer = useAdFreeViewer()
const copy = computed(() => ANTOJO_PLACEMENTS[props.placement])
const href = computed(() => antojoHref(props.placement, props.content))
</script>
