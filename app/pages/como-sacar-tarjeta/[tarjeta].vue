<template>
  <div v-if="page" class="guide-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="10" lg="9">
          <!-- a. De vuelta a la ficha, el título y la respuesta -->
          <div class="mb-4">
            <VBtn
              :to="localePath(guide.fichaPath)"
              variant="text"
              size="small"
              class="cu-btn-flush"
            >
              <VIcon start size="small">mdi-arrow-left</VIcon>
              {{ guide.name }}
            </VBtn>
          </div>

          <header class="mb-8">
            <div class="d-flex flex-wrap ga-2 mb-3">
              <VChip color="primary" size="small" variant="tonal">
                <VIcon start size="small">mdi-credit-card-outline</VIcon>
                {{ kindLabel }}
              </VChip>
              <VChip size="small" variant="outlined">
                <VIcon start size="small">mdi-calendar-check-outline</VIcon>
                Relevado el {{ page.checkedLabel }}
              </VChip>
            </div>
            <h1 class="guide-title mb-3">{{ page.heading }}</h1>
            <p class="guide-lead mb-0">{{ guide.summary }}</p>
          </header>

          <!-- b. Dónde se pide: el formulario en línea primero -->
          <section class="mb-8" aria-labelledby="guia-donde">
            <h2 id="guia-donde" class="text-h5 font-weight-bold mb-2">Dónde se pide</h2>
            <p class="text-body-2 text-medium-emphasis mt-0 mb-4">
              Cada botón abre la página oficial {{ ofIssuer }} en otra pestaña.
            </p>
            <VRow dense>
              <VCol v-for="(channel, i) in guide.channels" :key="channel.href + i" cols="12" sm="6">
                <VCard variant="flat" class="guide-card pa-4 h-100 d-flex flex-column">
                  <p class="guide-sublabel mb-1">{{ CHANNEL_LABEL[channel.type] }}</p>
                  <p class="text-subtitle-1 font-weight-bold mt-0 mb-2">{{ channel.label }}</p>
                  <p class="text-body-2 guide-prose mt-0 mb-3">
                    {{ channel.text }}
                    <a
                      :href="channel.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="guide-source"
                    >
                      Fuente
                    </a>
                  </p>
                  <div class="mt-auto">
                    <VBtn
                      :href="channel.href"
                      target="_blank"
                      rel="noopener noreferrer"
                      color="primary"
                      :variant="i === 0 ? 'flat' : 'tonal'"
                      :prepend-icon="CHANNEL_ICON[channel.type]"
                      append-icon="mdi-open-in-new"
                    >
                      {{ CHANNEL_ACTION[channel.type] }}
                    </VBtn>
                  </div>
                </VCard>
              </VCol>
            </VRow>
          </section>

          <!-- c. Quién la puede sacar -->
          <section class="mb-8" aria-labelledby="guia-quien">
            <h2 id="guia-quien" class="text-h5 font-weight-bold mb-3">Quién la puede sacar</h2>
            <ul v-if="guide.eligibility.length" class="guide-bullets mb-0">
              <li v-for="(fact, i) in guide.eligibility" :key="i">
                {{ fact.text }}
                <a :href="fact.url" target="_blank" rel="noopener noreferrer" class="guide-source">
                  Fuente
                </a>
              </li>
            </ul>
            <p v-else class="text-body-1 guide-prose mb-0">
              {{ issuerCapitalized }} no publica requisitos para esta tarjeta en su sitio: mirá más
              abajo lo que no está publicado.
            </p>
          </section>

          <!-- d. Paso a paso -->
          <section v-if="guide.steps.length" class="mb-8" aria-labelledby="guia-pasos">
            <h2 id="guia-pasos" class="text-h5 font-weight-bold mb-4">Paso a paso</h2>
            <StepList>
              <StepListItem
                v-for="(step, i) in guide.steps"
                :key="i"
                :n="i + 1"
                :title="step.title"
                title-tag="h3"
              >
                {{ step.text }}
                <a :href="step.url" target="_blank" rel="noopener noreferrer" class="guide-source">
                  Fuente
                </a>
              </StepListItem>
            </StepList>
          </section>

          <!-- e. Cuánto cuesta y cuánto tarda -->
          <section class="mb-8" aria-labelledby="guia-costos">
            <h2 id="guia-costos" class="text-h5 font-weight-bold mb-3">
              Cuánto cuesta sacarla y tenerla
            </h2>
            <dl v-if="guide.costs.length" class="guide-facts">
              <div v-for="(cost, i) in guide.costs" :key="i" class="guide-fact">
                <dt>{{ cost.label }}</dt>
                <dd>
                  {{ cost.value }}
                  <a
                    :href="cost.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="guide-source"
                  >
                    Fuente
                  </a>
                </dd>
              </div>
            </dl>
            <p v-else class="text-body-1 guide-prose mb-0">
              {{ issuerCapitalized }} no publica en su sitio lo que cuesta esta tarjeta.
            </p>
            <template v-if="guide.timing">
              <h3 class="text-subtitle-1 font-weight-bold mt-6 mb-2">Cuánto tarda</h3>
              <p class="text-body-1 guide-prose mt-0 mb-0">
                {{ guide.timing.text }}
                <a
                  :href="guide.timing.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="guide-source"
                >
                  Fuente
                </a>
              </p>
            </template>
          </section>

          <!-- f. Lo que el emisor no publica -->
          <section v-if="guide.notFound.length" class="mb-8" aria-labelledby="guia-falta">
            <h2 id="guia-falta" class="text-h5 font-weight-bold mb-2">
              Lo que {{ page.issuerShort }} no publica
            </h2>
            <p class="text-body-2 text-medium-emphasis mt-0 mb-3">
              Lo buscamos en sus páginas oficiales y no está. Si lo necesitás, preguntalo antes de
              pedir la tarjeta.
            </p>
            <ul class="guide-bullets mb-0">
              <li v-for="(item, i) in guide.notFound" :key="i">{{ item }}</li>
            </ul>
          </section>

          <!-- g. Fuentes -->
          <VCard variant="flat" class="guide-card pa-5 mb-6">
            <h2 class="text-subtitle-1 font-weight-bold mb-2">
              <VIcon start size="small" color="primary">mdi-link-variant</VIcon>
              Fuentes
            </h2>
            <p class="text-caption text-medium-emphasis mt-0 mb-3">
              Relevado el {{ page.checkedLabel }} en las páginas oficiales {{ ofIssuer }}.
              Requisitos y costos cambian: confirmá en el formulario antes de enviarlo.
            </p>
            <ul class="guide-link-list">
              <li v-for="source in page.sources" :key="source.url">
                <a :href="source.url" target="_blank" rel="noopener noreferrer">
                  {{ source.label }}
                </a>
              </li>
            </ul>
          </VCard>

          <!-- h. Seguí: la ficha, el ranking y las otras guías -->
          <VCard variant="flat" class="guide-card pa-5 mb-6">
            <h2 class="text-subtitle-1 font-weight-bold mb-3">Antes de pedirla</h2>
            <div class="d-flex flex-wrap ga-2">
              <VChip
                :to="localePath(guide.fichaPath)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                Ficha de {{ guide.name }}
              </VChip>
              <VChip
                :to="localePath(page.rankingPath)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                {{ page.rankingLabel }}
              </VChip>
              <VChip
                :to="localePath(CARD_GUIDE_INDEX)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                Todas las guías
              </VChip>
            </div>
          </VCard>

          <section v-if="page.siblings.length" class="mb-8" aria-labelledby="guia-otras">
            <h2 id="guia-otras" class="text-h6 font-weight-bold mb-3">
              Cómo sacar otras tarjetas de {{ kindWord }}
            </h2>
            <div class="d-flex flex-wrap ga-2">
              <VChip
                v-for="link in page.siblings"
                :key="link.to"
                :to="localePath(link.to)"
                variant="outlined"
                size="small"
                link
              >
                {{ link.label }}
              </VChip>
            </div>
          </section>

          <VAlert type="info" icon="mdi-information-outline" class="mb-2">
            Información educativa: no somos el emisor ni tenemos afiliación con él. La aprobación,
            el límite y los costos los decide {{ issuerName }}.
          </VAlert>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import type { CardGuideChannelType, CardGuidePage } from '~/server/utils/cardGuides'
import { CARD_GUIDE_INDEX } from '~/utils/entityPageSlugs'

// Un slug que no es de ninguna ficha es un 404 antes de pedir nada. `validate` va al chunk de
// entrada de todas las páginas, así que el mapa se importa adentro.
definePageMeta({
  validate: async route => {
    const slugs = await import('~/utils/entityPageSlugs')
    return slugs.isCardGuideSlug(String(route.params.tarjeta ?? ''))
  },
})

const CHANNEL_LABEL: Record<CardGuideChannelType, string> = {
  online: 'En línea',
  app: 'App',
  whatsapp: 'WhatsApp',
  telefono: 'Teléfono',
  sucursal: 'En persona',
}
const CHANNEL_ACTION: Record<CardGuideChannelType, string> = {
  online: 'Ir al formulario',
  app: 'Ver la app',
  whatsapp: 'Abrir WhatsApp',
  telefono: 'Ver el número',
  sucursal: 'Ver dónde',
}
const CHANNEL_ICON: Record<CardGuideChannelType, string> = {
  online: 'mdi-form-select',
  app: 'mdi-cellphone',
  whatsapp: 'mdi-whatsapp',
  telefono: 'mdi-phone-outline',
  sucursal: 'mdi-map-marker-outline',
}

const route = useRoute()
const localePath = useLocalePath()
const slug = computed(() => String(route.params.tarjeta ?? ''))

const { data, error } = await useFetch<CardGuidePage>(() => `/api/card-guides/${slug.value}`, {
  key: `card-guide-${slug.value}`,
})

if (error.value) {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } }
  const notFound = failure.statusCode === 404 || failure.data?.statusCode === 404
  throw createError({
    statusCode: notFound ? 404 : 503,
    statusMessage: notFound ? 'Guía no encontrada' : 'Servicio no disponible',
    fatal: true,
  })
}
if (!data.value) {
  throw createError({ statusCode: 503, statusMessage: 'Servicio no disponible', fatal: true })
}

const page = computed(() => data.value!)
const guide = computed(() => page.value.guide)
const kindLabel = computed(() =>
  guide.value.kind === 'debito' ? 'Tarjeta de débito' : 'Tarjeta de crédito'
)
const kindWord = computed(() => (guide.value.kind === 'debito' ? 'débito' : 'crédito'))
/** El emisor en la prosa: «Itaú», «el BROU». */
const issuerName = computed(() => page.value.issuerShort)
/** «de Itaú», «del BROU». */
const ofIssuer = computed(() =>
  issuerName.value.startsWith('el ') ? `del ${issuerName.value.slice(3)}` : `de ${issuerName.value}`
)
const issuerCapitalized = computed(
  () => issuerName.value.charAt(0).toLocaleUpperCase('es') + issuerName.value.slice(1)
)
const canonicalUrl = computed(() => `https://cambio-uruguay.com${CARD_GUIDE_INDEX}/${slug.value}`)

defineOgImageComponent('Cambio', {
  title: () => page.value.heading,
  subtitle: 'Requisitos, dónde se pide y cuánto cuesta',
  tag: 'CÓMO SACARLA',
})

useSeoMeta({
  title: () => `${page.value.title} | Cambio Uruguay`,
  description: () => page.value.description,
  ogTitle: () => page.value.heading,
  ogDescription: () => page.value.description,
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: computed(() =>
        JSON.stringify({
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
                  name: page.value.rankingLabel,
                  item: `https://cambio-uruguay.com${page.value.rankingPath}`,
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: guide.value.name,
                  item: `https://cambio-uruguay.com${guide.value.fichaPath}`,
                },
                {
                  '@type': 'ListItem',
                  position: 4,
                  name: page.value.heading,
                  item: canonicalUrl.value,
                },
              ],
            },
          ],
        })
      ),
    },
  ],
})
</script>

<style scoped>
.guide-title {
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.guide-lead {
  margin-top: 0;
  max-width: 72ch;
  font-size: 1.075rem;
  line-height: 1.65;
  color: rgba(var(--v-theme-on-surface), 0.86);
}
.guide-prose {
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.86);
}

.guide-card {
  background: rgba(var(--v-theme-on-surface), 0.03);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 12px;
}
.guide-sublabel {
  margin-top: 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: rgba(var(--v-theme-on-surface), 0.62);
}

.guide-bullets {
  max-width: 72ch;
  padding-left: 1.1rem;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.86);
}
.guide-bullets li + li {
  margin-top: 8px;
}

.guide-facts {
  margin: 0;
}
.guide-fact {
  display: grid;
  grid-template-columns: minmax(160px, 240px) 1fr;
  gap: 4px 16px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}
@media (max-width: 599.98px) {
  .guide-fact {
    grid-template-columns: 1fr;
  }
}
.guide-fact dt {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(var(--v-theme-on-surface), 0.62);
}
.guide-fact dd {
  margin: 0;
  min-width: 0;
  font-size: 0.95rem;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.86);
}

/* «Fuente»: un enlace que va al lado del dato, a la medida de la meta, sin competir con él. */
.guide-source {
  margin-left: 4px;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.guide-source:hover {
  text-decoration: var(--cu-link-hover, underline);
}

.guide-link-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.875rem;
}
.guide-link-list a {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.guide-link-list a:hover {
  text-decoration: var(--cu-link-hover, underline);
}
</style>
