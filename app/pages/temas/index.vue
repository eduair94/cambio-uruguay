<template>
  <div class="temas-page">
    <VContainer>
      <!-- Header -->
      <PageHead
        eyebrow="TEMAS"
        icon="mdi-shape-outline"
        title="Educación financiera para Uruguay, por tema"
      >
        <template #share><ShareButtons corner /></template>
        Reunimos nuestras guías en temas para que encuentres rápido lo que necesitás: alquiler y
        vivienda, herencias, deudas y crédito, sueldo e impuestos, ahorro e inversión, y más. Elegí
        un tema y accedé a todas las respuestas, con información práctica y fuentes oficiales.
      </PageHead>

      <!-- Hubs grid -->
      <VRow data-testid="temas-list">
        <VCol v-for="hub in guideHubs" :key="hub.slug" cols="12" sm="6" md="4">
          <VCard
            variant="elevated"
            class="tema-card h-100 d-flex flex-column"
            :to="localePath(`/temas/${hub.slug}`)"
            elevation="3"
            hover
            data-testid="tema-card"
          >
            <div class="pa-5 d-flex flex-column flex-grow-1">
              <div class="d-flex align-center justify-space-between mb-3">
                <VAvatar size="40" color="primary" variant="tonal">
                  <VIcon>{{ hub.icon }}</VIcon>
                </VAvatar>
                <VChip size="x-small" color="primary" variant="tonal" class="font-weight-bold">
                  {{ guideCount(hub) }} guías
                </VChip>
              </div>
              <h2 class="cu-block-title mb-2">{{ hub.title }}</h2>
              <p class="text-body-2 text-grey-lighten-1 mb-4 tema-desc">{{ hub.description }}</p>
              <div class="mt-auto">
                <span class="text-caption text-link font-weight-medium">
                  Ver el tema
                  <VIcon size="14">mdi-arrow-right</VIcon>
                </span>
              </div>
            </div>
          </VCard>
        </VCol>
      </VRow>

      <!-- CTA -->
      <VCard class="cu-callout my-8 pa-6 text-center" variant="flat">
        <h2 class="cu-block-title mb-2 text-white">¿Preferís ver todas las guías?</h2>
        <p class="text-body-2 text-grey-lighten-1 mb-4">
          Accedé al listado completo de guías o compará las cotizaciones del dólar en el comparador.
        </p>
        <div class="d-flex justify-center flex-wrap ga-3 cu-actions">
          <VBtn :to="localePath('/guias')" color="primary" variant="elevated">
            <VIcon start>mdi-book-open-variant</VIcon>
            Todas las guías
          </VBtn>
          <VBtn :to="localePath('/')" variant="outlined">
            <VIcon start>mdi-chart-line</VIcon>
            Comparar dólar
          </VBtn>
        </div>
      </VCard>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { guideHubs, type GuideHub } from '~/utils/guideHubs'

const localePath = useLocalePath()
const liveGuides = await useLiveGuideList()
const guideCount = (hub: GuideHub) =>
  liveGuides.value
    ? Object.values(liveGuides.value.themes).filter(theme => theme === hub.slug).length
    : hub.guideSlugs.length

const canonicalUrl = 'https://cambio-uruguay.com/temas'
const metaTitle = 'Temas de educación financiera en Uruguay | Cambio Uruguay'
const metaDescription =
  'Guías de economía para Uruguay por tema: alquiler y vivienda, herencias, deudas y crédito, sueldo e impuestos, ahorro e inversión y más.'

defineOgImageComponent('Cambio', {
  title: 'Temas de educación financiera',
  subtitle: 'Alquiler, herencias, crédito, sueldo, inversión y más',
  tag: 'TEMAS',
})

useSeoMeta({
  title: metaTitle,
  description: metaDescription,
  ogTitle: metaTitle,
  ogDescription: metaDescription,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: metaTitle,
  twitterDescription: metaDescription,
})

// ItemList JSON-LD of the hubs for rich results.
useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Cambio Uruguay',
            item: 'https://cambio-uruguay.com',
          },
          { '@type': 'ListItem', position: 2, name: 'Temas', item: canonicalUrl },
        ],
      }),
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Temas de educación financiera de Cambio Uruguay',
        itemListElement: guideHubs.map((h, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `https://cambio-uruguay.com/temas/${h.slug}`,
          name: h.title,
        })),
      }),
    },
  ],
})
</script>

<style scoped>
.tema-card {
  text-decoration: none;
  transition: box-shadow 0.2s ease;
}

.tema-desc {
  line-height: 1.6;
}
</style>
