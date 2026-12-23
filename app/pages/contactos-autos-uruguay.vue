<template>
  <VContainer>
    <LeadDesk
      vertical="autos"
      eyebrow="Herramienta B2B · datos públicos de clasificados, Mercado Libre y Marketplace"
    >
      <template #head>
        <p class="text-overline mb-1">
          Herramienta B2B · datos públicos de clasificados, Mercado Libre y Marketplace
        </p>
        <h1 class="cu-page-title">Contactos de autos</h1>
        <p class="lead-desk__intro">
          Teléfonos de quienes venden autos —particulares y automotoras— con marca, modelo, año,
          kilómetros y precio del aviso. Los números salen censurados, salvo una muestra gratis: con
          el
          <NuxtLink to="/cuenta/sin-publicidad?plan=completo">plan Completo</NuxtLink> se ven
          enteros y se pueden descargar.
        </p>
        <p class="lead-desk__intro">
          Para automotoras: el filtro <strong>Precio vs. automotora</strong> deja sólo los
          particulares que piden cerca de lo que pagaría una automotora por ese auto (la misma
          estimación de cada ficha, con la cuenta a la vista), ordenados del más cercano al más
          lejano.
        </p>
      </template>
    </LeadDesk>
  </VContainer>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Contactos de autos en Uruguay',
  description:
    'Teléfonos de particulares y automotoras que venden autos en Uruguay, por marca, año y precio. Con el plan Completo se ven enteros.',
})
useHead({
  link: [{ rel: 'canonical', href: 'https://cambio-uruguay.com/contactos-autos-uruguay' }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Dataset',
            name: 'Contactos de vendedores de autos en Uruguay',
            description:
              'Teléfonos de particulares y automotoras con avisos de autos en Uruguay, por marca, modelo, año, kilómetros y precio.',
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
                name: 'Contactos de autos',
                item: 'https://cambio-uruguay.com/contactos-autos-uruguay',
              },
            ],
          },
        ],
      }),
    },
  ],
})
</script>
