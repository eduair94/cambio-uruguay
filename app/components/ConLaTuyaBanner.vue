<!--
  ConLaTuyaBanner — Con la tuya en la portada, después de las cotizaciones. La banda es
  OwnSitePromo; acá van el texto (i18n), el destino y el nombre del evento de siempre.
  Dice "Publicidad" y lleva rel="sponsored": es otro dominio (checkleaked.cc).
-->
<template>
  <OwnSitePromo
    :label="$t('ads.label')"
    :brand="$t('conLaTuyaPromo.brand')"
    :title="$t('conLaTuyaPromo.title')"
    :description="$t('conLaTuyaPromo.description')"
    :cta="$t('conLaTuyaPromo.cta')"
    :cta-label="$t('conLaTuyaPromo.ctaLabel')"
    :external="$t('conLaTuyaPromo.external')"
    :href="CONLATUYA_HREF"
    placement="home-after-rates"
    view-event="conlatuya_promo_view"
    cta-id="conlatuya-home"
    sponsored
  />
</template>

<script setup lang="ts">
import { CONLATUYA_HREF } from '~/utils/ownSitePromos'
</script>
