<!--
  AntojoPromo — Antojo (precios de platos, antojate.uy) en las páginas de comida. El texto depende
  de la página (utils/ownSitePromos.ts). Es uno de los sitios de la familia (utils/siteFamily.ts):
  lleva su nombre, como la banda de Con la tuya, y el enlace no lleva rel="sponsored". no se muestra a quien aportó para navegar sin publicidad.
-->
<template>
  <OwnSitePromo
    v-if="viewerShowsAds(adFreeViewer)"
    class="cu-ads-only"
    :label="FAMILY_NAME"
    label-is-name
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
import { FAMILY_NAME } from '~/utils/siteFamily'

const props = defineProps<{
  placement: AntojoPlacement
  /** The page that shows it (utm_content and the view event), e.g. `precios-de-supermercado`. */
  content: string
}>()

const adFreeViewer = useAdFreeViewer()
const copy = computed(() => ANTOJO_PLACEMENTS[props.placement])
const href = computed(() => antojoHref(props.placement, props.content))
</script>
