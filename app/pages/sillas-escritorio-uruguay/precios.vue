<!--
THESIS: The price directory is a shopping tool, not a chapter of an essay — it gets its own page so
the facets, the toolbar and 377 chairs stop interrupting the tier list's argument.
OWN-WORLD: Cambio Uruguay navy surfaces and action blue on a catalogue layout people already know.
STORY: Arrive with a chair or a budget in mind, narrow it, open the cheapest seller.
-->
<template>
  <VContainer class="chair-prices pt-1 pt-sm-4 pb-12">
    <PageCrumbs :items="breadcrumbs" density="compact" class="px-0 py-1" />

    <ChairsChairMarketDirectory
      heading-tag="h1"
      :products="catalog?.products ?? []"
      :meta="catalog?.meta ?? null"
      :pending="pending"
      :brands="catalog?.facets.brands ?? []"
      :price-max="catalog?.facets.priceMax ?? 0"
    />

    <!-- The two chair pages answer different questions; each one closes by naming the other. -->
    <aside class="prices-close">
      <div class="prices-close__text">
        <p class="prices-close__kicker">{{ t('chairTiers.boardKicker') }}</p>
        <h2 class="cu-section-title">{{ t('chairMarket.backToTiers') }}</h2>
        <p>{{ t('chairMarket.backToTiersLead') }}</p>
      </div>
      <div class="prices-close__actions">
        <VBtn
          :to="localePath('/sillas-escritorio-uruguay')"
          color="primary"
          variant="flat"
          rounded="lg"
          append-icon="mdi-arrow-right"
        >
          {{ t('chairMarket.backToTiers') }}
        </VBtn>
        <ShareButtons :text="t('chairMarket.shareText')" />
      </div>
    </aside>
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import type { ChairCatalogResponse } from '~/utils/chairCatalog'

const { t } = useI18n()
const localePath = useLocalePath()
const { smAndDown } = useDisplay()

const { data: catalog, pending } = await useAsyncData<ChairCatalogResponse | null>(
  'chair-catalog',
  () => $fetch('/api/chairs')
)

const breadcrumbs = computed(() => {
  const parent = {
    title: t('nav.chairTiers'),
    to: localePath('/sillas-escritorio-uruguay'),
    disabled: false,
  }
  const current = { title: t('chairMarket.breadcrumb'), disabled: true }
  // On a phone the home crumb is the first thing to go: it costs a line and leads nowhere useful.
  return smAndDown.value
    ? [parent, current]
    : [{ title: t('inicio'), to: localePath('/'), disabled: false }, parent, current]
})

const canonicalUrl = computed(
  () => `https://cambio-uruguay.com${localePath('/sillas-escritorio-uruguay/precios')}`
)

defineOgImageComponent('Cambio', {
  title: () => t('chairMarket.title'),
  subtitle: () =>
    catalog.value?.meta
      ? t('chairMarket.ogSubtitle', {
          products: catalog.value.meta.products,
          offers: catalog.value.meta.offers,
        })
      : t('chairMarket.lead'),
  tag: 'SILLAS · PRECIOS',
})

useSeoMeta({
  title: () => t('chairMarket.metaTitle'),
  description: () => t('chairMarket.metaDescription'),
  ogTitle: () => t('chairMarket.metaTitle'),
  ogDescription: () => t('chairMarket.metaDescription'),
  ogType: 'website',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
})

// El rastro va SIEMPRE, y fuera del `script` condicional de abajo: no depende del catálogo, así
// que un día sin productos no tiene por qué devolverle al visitante la URL cruda en el resultado.
// Tampoco depende del viewport como el rastro visible: el que lee esto es el rastreador, y para él
// el eslabón de la home existe en los dos anchos de pantalla.
const breadcrumbLd = () => ({
  type: 'application/ld+json' as const,
  innerHTML: JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Cambio Uruguay',
        item: `https://cambio-uruguay.com${localePath('/')}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: t('nav.chairTiers'),
        item: `https://cambio-uruguay.com${localePath('/sillas-escritorio-uruguay')}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: t('chairMarket.breadcrumb'),
        item: canonicalUrl.value,
      },
    ],
  }),
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: catalog.value?.products.length
    ? [
        breadcrumbLd(),
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: t('chairMarket.title'),
            description: t('chairMarket.metaDescription'),
            url: canonicalUrl.value,
            numberOfItems: catalog.value.products.length,
            // Only the first page of results is described; claiming 377 positions Google never
            // sees rendered would be a list it cannot verify.
            itemListElement: catalog.value.products.slice(0, 24).map((product, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: product.name,
              url: `https://cambio-uruguay.com${localePath(`/sillas-escritorio-uruguay/${product.slug}`)}`,
            })),
          }),
        },
      ]
    : [breadcrumbLd()],
}))
</script>

<style scoped>
.prices-close {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 40px;
  align-items: flex-end;
  justify-content: space-between;
  margin-top: var(--cu-block-gap);
  padding-top: var(--cu-block-gap);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

/* The text gives way to what sits beside it; without a basis it pushes it to the next line. */
.prices-close__text {
  flex: 1 1 480px;
  min-width: 0;
}

.prices-close__kicker {
  margin: 0;
  color: rgb(var(--v-theme-link));
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.0333em;
}

.prices-close h2 {
  margin: 5px 0 0;
  max-width: 26ch;
  text-wrap: balance;
}

.prices-close p {
  margin: 12px 0 0;
  line-height: 1.65;
  opacity: 0.78;
}

.prices-close__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
</style>
