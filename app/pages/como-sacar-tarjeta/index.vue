<template>
  <VContainer>
    <header class="cu-page-head text-center pt-0 pb-6 py-md-12">
      <VChip color="primary" size="small" variant="tonal" class="mb-3 mb-md-4">
        <VIcon start size="small">mdi-credit-card-plus-outline</VIcon>
        Guías por tarjeta
      </VChip>
      <h1 class="hub-title mb-3">Cómo sacar cada tarjeta</h1>
      <p class="hub-lead mx-auto mb-0">
        Quién la puede pedir, dónde se pide, qué cuesta y lo que el emisor no publica, para las
        {{ debit.length }} tarjetas de débito y los {{ credit.length }} programas de crédito del
        ranking. Cada dato enlaza a la página oficial de donde salió.
      </p>
    </header>

    <VRow justify="center">
      <VCol cols="12" md="10" lg="9">
        <section
          v-for="group in groups"
          :key="group.kind"
          class="mb-10"
          :aria-labelledby="group.id"
        >
          <h2 :id="group.id" class="text-h5 font-weight-bold mb-2">{{ group.title }}</h2>
          <p class="text-body-2 text-medium-emphasis mt-0 mb-4">
            {{ group.blurb }}
            <NuxtLink :to="localePath(group.ranking)" class="hub-link">{{
              group.rankingLabel
            }}</NuxtLink>
          </p>
          <VRow dense>
            <VCol v-for="item in group.items" :key="item.slug" cols="12" sm="6" md="4">
              <VCard :to="localePath(item.path)" variant="flat" class="hub-card pa-4 h-100">
                <p class="text-subtitle-1 font-weight-bold mt-0 mb-1">{{ item.name }}</p>
                <p class="text-body-2 text-medium-emphasis mt-0 mb-3">{{ item.issuer }}</p>
                <div class="d-flex flex-wrap ga-1">
                  <VChip v-for="way in item.ways" :key="way" size="x-small" variant="outlined">
                    {{ way }}
                  </VChip>
                </div>
              </VCard>
            </VCol>
          </VRow>
        </section>

        <VAlert type="info" icon="mdi-information-outline" class="mb-2">
          Relevado en las páginas oficiales de cada emisor. La aprobación, el límite y los costos
          los decide el emisor: confirmá en su formulario antes de enviarlo.
        </VAlert>
      </VCol>
    </VRow>
  </VContainer>
</template>

<script setup lang="ts">
import type { CardGuidesIndexResponse } from '~/server/api/card-guides/index.get'

const localePath = useLocalePath()

const { data } = await useFetch<CardGuidesIndexResponse>('/api/card-guides', {
  key: 'card-guides-index',
})
if (!data.value) {
  throw createError({ statusCode: 503, statusMessage: 'Servicio no disponible', fatal: true })
}

const debit = computed(() => data.value?.guides.filter(guide => guide.kind === 'debito') ?? [])
const credit = computed(() => data.value?.guides.filter(guide => guide.kind === 'credito') ?? [])

const groups = computed(() => [
  {
    kind: 'debito',
    id: 'guias-debito',
    title: 'Tarjetas de débito y prepagas',
    blurb: 'Las que se cargan con tu plata: casi siempre basta la cédula.',
    ranking: '/tarjetas-de-debito-uruguay',
    rankingLabel: 'Ver el ranking de débito',
    items: debit.value,
  },
  {
    kind: 'credito',
    id: 'guias-credito',
    title: 'Tarjetas de crédito',
    blurb: 'Las que piden ingresos y pasan por una aprobación crediticia.',
    ranking: '/tarjetas-de-credito-uruguay',
    rankingLabel: 'Ver el ranking de crédito',
    items: credit.value,
  },
])

const canonicalUrl = 'https://cambio-uruguay.com/como-sacar-tarjeta'
const title = 'Cómo sacar una tarjeta en Uruguay'
const description =
  'Cómo sacar cada tarjeta de débito y de crédito de Uruguay: quién la puede pedir, dónde se pide, qué cuesta y enlaces a los formularios oficiales.'

defineOgImageComponent('Cambio', {
  title: 'Cómo sacar cada tarjeta',
  subtitle: 'Requisitos, dónde se pide y cuánto cuesta',
  tag: 'GUÍAS',
})

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Cómo sacar cada tarjeta',
                item: canonicalUrl,
              },
            ],
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.hub-title {
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.hub-lead {
  max-width: 72ch;
  font-size: 1.075rem;
  line-height: 1.65;
  color: rgba(var(--v-theme-on-surface), 0.86);
}
.hub-card {
  background: rgba(var(--v-theme-on-surface), 0.03);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 12px;
}
.hub-link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: none;
}
.hub-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
</style>
