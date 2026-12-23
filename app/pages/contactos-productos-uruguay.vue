<template>
  <VContainer>
    <LeadDesk vertical="productos" :eyebrow="EYEBROW">
      <template #head>
        <p class="text-overline mb-1">{{ EYEBROW }}</p>
        <h1 class="cu-page-title">Contactos de productos</h1>
        <p class="lead-desk__intro">
          Teléfonos de quienes venden motos, computadoras, artículos para la casa y otros productos,
          con el rubro, el lugar y el precio de cada aviso. Los números salen censurados, salvo una
          muestra gratis: con el
          <NuxtLink to="/cuenta/sin-publicidad?plan=completo">plan Completo</NuxtLink> se ven
          enteros y se pueden descargar.
        </p>
      </template>
    </LeadDesk>
  </VContainer>
</template>

<script setup lang="ts">
import { PRODUCT_LEADS_PAGE } from '~/utils/productLeadsPage'

const EYEBROW = 'Herramienta B2B · avisos públicos de Marketplace y Mercado Libre'
usePageSeo(PRODUCT_LEADS_PAGE)
</script>
