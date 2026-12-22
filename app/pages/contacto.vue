<!-- app/pages/contacto.vue -->
<template>
  <div class="legal-page">
    <VContainer>
      <PageHead
        :eyebrow="t('legal.contactNav')"
        icon="mdi-email-outline"
        :title="t('legal.contact.h1')"
      >
        {{ t('legal.contact.intro') }}
      </PageHead>

      <VRow justify="center" class="cu-form-column">
        <VCol cols="12" md="8" lg="6">
          <!-- The suggestion box / bug report (components/feedback/FeedbackForm.vue). First on the
               page: it is what most people come here for, and the footer links land on it. -->
          <FeedbackForm anchor-id="sugerencias" :initial-kind="initialKind" class="mb-6" />

          <VCard class="pa-4 pa-sm-6 mb-6" variant="tonal" color="primary">
            <h2 class="text-h6 font-weight-bold mb-2">{{ t('legal.contact.emailTitle') }}</h2>
            <!-- eslint-disable-next-line vue/max-attributes-per-line -->
            <a class="contact-email" href="mailto:admin@cambio-uruguay.com">
              admin@cambio-uruguay.com
            </a>
          </VCard>

          <section>
            <h2 class="text-h6 font-weight-bold mb-4">{{ t('legal.contact.socialTitle') }}</h2>
            <RowList>
              <RowItem
                v-for="s in socials"
                :key="s.label"
                :href="s.href"
                target="_blank"
                rel="noopener noreferrer"
                :icon="s.icon"
              >
                {{ s.label }}</RowItem
              >
            </RowList>
          </section>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import type { FormKind } from '~/utils/siteFeedback'
import { INSTAGRAM_URL, YOUTUBE_CHANNEL_URL } from '~/utils/organizationProfiles'

const { t, locale } = useI18n()
const route = useRoute()
// `/contacto?tipo=bug#sugerencias` (footer "Reportar un error") opens the form on the bug report.
const initialKind = computed<FormKind>(() => {
  const tipo = String(route.query.tipo ?? '')
  return tipo === 'bug' || tipo === 'error'
    ? 'bug'
    : tipo === 'praise' || tipo === 'elogio'
      ? 'praise'
      : 'suggestion'
})

const socials = [
  { label: 'Twitter / X', icon: 'mdi-twitter', href: 'https://twitter.com/cambio_uruguay' },
  { label: 'Telegram', icon: '$telegram', href: 'https://t.me/cambio_uruguay' },
  {
    label: 'LinkedIn',
    icon: 'mdi-linkedin',
    href: 'https://www.linkedin.com/company/cambio-uruguay/',
  },
  { label: 'YouTube', icon: 'mdi-youtube', href: YOUTUBE_CHANNEL_URL },
  { label: 'Instagram', icon: 'mdi-instagram', href: INSTAGRAM_URL },
]

const canonicalUrl = 'https://cambio-uruguay.com/contacto'

defineOgImageComponent('Cambio', {
  title: () => t('legal.contact.h1'),
  subtitle: 'Cambio Uruguay',
  tag: 'CONTACTO',
  locale: locale.value as 'es' | 'en' | 'pt',
})

useSeoMeta({
  title: () => t('legal.contact.metaTitle'),
  description: () => t('legal.contact.metaDescription'),
  ogTitle: () => t('legal.contact.metaTitle'),
  ogDescription: () => t('legal.contact.metaDescription'),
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
              { '@type': 'ListItem', position: 2, name: 'Contacto', item: canonicalUrl },
            ],
          },
          {
            '@type': 'ContactPage',
            url: canonicalUrl,
            name: 'Contacto - Cambio Uruguay',
            inLanguage: 'es-UY',
            isPartOf: {
              '@type': 'WebSite',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            mainEntity: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              email: 'admin@cambio-uruguay.com',
              url: 'https://cambio-uruguay.com',
            },
          },
        ],
      }),
    },
  ],
})
</script>

<style scoped>
.contact-email {
  color: var(--cu-primary-ink);
  text-decoration: none;
  /* 1.25rem donde entra; en el teléfono baja para que la dirección no se corte en «.co / m». */
  font-size: clamp(1rem, 4.6vw, 1.25rem);
  line-height: 1.6;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.contact-email:hover {
  text-decoration: var(--cu-link-hover, underline);
}
</style>
