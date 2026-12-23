<template>
  <VContainer>
    <LeadDesk
      vertical="viviendas"
      eyebrow="Herramienta B2B · datos públicos de portales y Marketplace"
    >
      <template #head>
        <p class="text-overline mb-1">Herramienta B2B · datos públicos de portales y Marketplace</p>
        <h1 class="cu-page-title">Contactos inmobiliarios</h1>
        <p class="lead-desk__intro">
          Teléfonos de las inmobiliarias que publican en Uruguay, con la operación, la zona, el
          precio y el anunciante de cada aviso. Los números salen censurados, salvo una muestra
          gratis: con el
          <NuxtLink to="/cuenta/sin-publicidad?plan=completo">plan Completo</NuxtLink> se ven
          enteros y se pueden descargar.
        </p>
      </template>
    </LeadDesk>
  </VContainer>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Contactos inmobiliarios de Uruguay',
  description:
    'Teléfonos de inmobiliarias de Uruguay por zona, tipo y precio. Con el plan Completo se ven enteros.',
})
useHead({
  link: [{ rel: 'canonical', href: 'https://cambio-uruguay.com/contactos-inmobiliarios-uruguay' }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Dataset',
            name: 'Contactos de inmobiliarias de Uruguay',
            description:
              'Teléfonos de inmobiliarias que publican avisos en Uruguay, con operación, zona, tipo, precio y anunciante.',
            spatialCoverage: 'Uruguay',
            isAccessibleForFree: true,
            creator: { '@type': 'Organization', name: 'Cambio Uruguay' },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Contactos inmobiliarios',
                item: 'https://cambio-uruguay.com/contactos-inmobiliarios-uruguay',
              },
            ],
          },
        ],
      }),
    },
  ],
})
</script>
