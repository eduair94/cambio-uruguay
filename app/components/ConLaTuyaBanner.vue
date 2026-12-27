<!--
  ConLaTuyaBanner — Con la tuya en la portada, después de las cotizaciones. La banda es
  OwnSitePromo; acá van el texto (i18n), el destino y el nombre del evento de siempre.
  Lleva el nombre de la familia y no "Publicidad": es uno de los cuatro sitios que la franja de arriba
  presenta (utils/siteFamily.ts), no un anunciante.
-->
<template>
  <OwnSitePromo
    :label="FAMILY_NAME"
    label-is-name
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
  />
</template>

<script setup lang="ts">
import { CONLATUYA_HREF } from '~/utils/ownSitePromos'
import { FAMILY_NAME } from '~/utils/siteFamily'
</script>
