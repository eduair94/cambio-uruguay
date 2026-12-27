<template>
  <div v-if="page" class="entity-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="10" lg="9">
          <div class="mb-4">
            <VBtn :to="localePath(page.indexPath)" variant="text" size="small" class="cu-btn-flush">
              <VIcon start size="small">mdi-arrow-left</VIcon>
              Ranking de tarjetas de débito
            </VBtn>
          </div>

          <header class="mb-6">
            <div class="d-flex flex-wrap ga-2 mb-3">
              <VChip color="primary" size="small" variant="tonal">
                <VIcon start size="small">mdi-credit-card-outline</VIcon>
                {{ page.kindLabel }}
              </VChip>
              <VChip size="small" variant="outlined">{{ page.networks }}</VChip>
              <VChip v-if="page.fundeaEnUsd" size="small" variant="outlined">
                <VIcon start size="small">mdi-cash-multiple</VIcon>
                Saldo en USD
              </VChip>
              <VChip v-if="page.balanceYield.available" size="small" variant="outlined">
                <VIcon start size="small">mdi-chart-line</VIcon>
                El saldo rinde
              </VChip>
              <VChip v-if="page.estimate" size="small" variant="outlined">
                <VIcon start size="small">mdi-alert-outline</VIcon>
                Cifra estimada
              </VChip>
              <VChip v-else-if="page.verified" size="small" variant="outlined">
                <VIcon start size="small">mdi-check-decagram-outline</VIcon>
                Verificado
              </VChip>
            </div>
            <h1 class="cu-page-title mb-3">{{ page.heading }}</h1>
            <p class="text-body-1 entity-lead mb-0">{{ page.lead }}</p>
            <!-- Las dos acciones de la ficha en una fila, a la misma altura (44 px, el alto de toque
                 del botón de compartir); en el teléfono bajan una debajo de la otra si no entran. -->
            <div class="d-flex flex-wrap align-center ga-3 mt-4">
              <VBtn
                :to="localePath(guidePath)"
                color="primary"
                variant="tonal"
                size="small"
                height="44"
                append-icon="mdi-arrow-right"
              >
                Cómo sacarla
              </VBtn>
              <ShareButtons :url="canonicalUrl" :text="page.heading" />
            </div>
          </header>

          <IssuerIncidentAlert :issuer-id="page.id" class="mb-6" />

          <ListingSectionNav :items="sections" top-label="Resumen" class="mb-8" />

          <!-- What it costs abroad, field by field -->
          <section class="mb-8" aria-labelledby="tarjeta-costos">
            <h2 id="tarjeta-costos" class="cu-section-title mb-3">Qué cobra al comprar afuera</h2>
            <dl class="entity-facts">
              <div v-for="fact in page.facts" :key="fact.label" class="entity-fact">
                <dt>{{ fact.label }}</dt>
                <dd>
                  <ProseText class="mb-0" :text="fact.value" />
                </dd>
              </div>
            </dl>
            <div v-if="page.signals.length" class="d-flex flex-wrap ga-2 mt-4">
              <VChip
                v-for="(signal, i) in page.signals"
                :key="i"
                size="small"
                variant="outlined"
                label
              >
                <span
                  ><strong>{{ signal.label }}:</strong> {{ signal.value }}</span
                >
              </VChip>
            </div>
          </section>

          <!-- The worked purchase, from the same estimateIntlCost() the index calculator runs -->
          <section v-if="page.example" class="mb-8" aria-labelledby="tarjeta-ejemplo">
            <h2 id="tarjeta-ejemplo" class="cu-section-title mb-3">
              Una compra de {{ purchaseLabel }}, paso a paso
            </h2>
            <VTable class="entity-table cu-mobile-cards">
              <thead>
                <tr>
                  <th>Concepto</th>
                  <th class="cu-num">Monto</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, i) in page.example.rows"
                  :key="row.label"
                  :class="{ 'total-row': i === page.example.rows.length - 1 }"
                >
                  <td data-label="">{{ row.label }}</td>
                  <td class="cu-num" data-label="Monto">{{ row.value }}</td>
                </tr>
              </tbody>
            </VTable>
            <p class="text-body-2 entity-prose mt-3 mb-0">{{ page.example.position }}</p>
            <p class="text-body-2 mt-2 mb-0">
              <NuxtLink
                :to="localePath(`${USD_PURCHASE_PATH}#calculadora`)"
                class="entity-link cu-link"
              >
                Calculá tu compra con el tipo de cambio incluido
              </NuxtLink>
            </p>
          </section>

          <!-- Score: computed by the same rankedCards() the ranking renders -->
          <section class="mb-8" aria-labelledby="tarjeta-puntaje">
            <h2 id="tarjeta-puntaje" class="cu-section-title mb-3">Puntaje en el ranking</h2>
            <div class="entity-score-head mb-4">
              <div class="entity-score-num">
                {{ page.overall }}<span class="entity-score-den">/100</span>
              </div>
              <div>
                <p class="text-subtitle-1 font-weight-bold mb-0">
                  Puesto {{ page.rank }} de {{ page.of }} · tier {{ page.tier }}
                </p>
                <p class="text-body-2 text-medium-emphasis mt-1 mb-0">{{ page.tierBlurb }}</p>
              </div>
            </div>
            <VTable class="entity-table cu-mobile-cards">
              <thead>
                <tr>
                  <th>Eje</th>
                  <th class="cu-num">Peso</th>
                  <th class="cu-num">Puntaje</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in page.scores" :key="row.id">
                  <td data-label="" class="cu-cell-prose">
                    <span class="font-weight-bold">{{ row.label }}</span>
                    <span class="d-block text-caption text-medium-emphasis mt-1">
                      {{ row.what }}
                    </span>
                  </td>
                  <td class="cu-num" data-label="Peso">{{ row.weight }}&nbsp;%</td>
                  <td class="cu-num" data-label="Puntaje">
                    <PcBar :value="row.score" :max="100" />
                  </td>
                </tr>
              </tbody>
            </VTable>
            <p class="text-body-2 entity-prose mt-3 mb-0">{{ page.scoreSummary }}</p>
          </section>

          <section class="mb-8" aria-labelledby="tarjeta-rendimiento">
            <h2 id="tarjeta-rendimiento" class="cu-section-title mb-3">¿El saldo rinde?</h2>
            <ProseText
              class="text-body-1 entity-prose mb-0"
              :label="`${page.balanceYield.label}.`"
              :text="page.balanceYield.detail"
            />
            <p v-if="page.yieldLink" class="text-body-2 mt-2 mb-0">
              <NuxtLink :to="localePath(page.yieldLink)" class="entity-link cu-link">
                Cómo funciona, qué comisión tiene y cuánto queda tras la inflación
              </NuxtLink>
            </p>
          </section>

          <section class="mb-8" aria-labelledby="tarjeta-pros">
            <h2 id="tarjeta-pros" class="cu-section-title mb-3">A favor y en contra</h2>
            <VRow>
              <VCol cols="12" md="6">
                <VCard variant="flat" class="entity-card cu-panel pa-4 h-100">
                  <p class="entity-sublabel mb-2">A favor</p>
                  <BulletList class="entity-bullets mb-0">
                    <li v-for="(item, i) in page.pros" :key="`p-${i}`">{{ item }}</li>
                  </BulletList>
                </VCard>
              </VCol>
              <VCol cols="12" md="6">
                <VCard variant="flat" class="entity-card cu-panel pa-4 h-100">
                  <p class="entity-sublabel mb-2">En contra</p>
                  <BulletList class="entity-bullets mb-0">
                    <li v-for="(item, i) in page.cons" :key="`c-${i}`">{{ item }}</li>
                  </BulletList>
                </VCard>
              </VCol>
            </VRow>
            <p class="text-body-2 entity-prose mt-4 mb-0">
              <strong>Ideal para:</strong> {{ page.bestFor }}
            </p>
          </section>

          <VCard v-if="page.discounts" variant="flat" class="entity-card cu-panel pa-5 mb-8">
            <h2 id="tarjeta-descuentos" class="cu-block-title mb-2">
              Dónde tiene descuentos {{ page.discounts.bankName }}
            </h2>
            <p class="text-body-2 entity-prose mt-0 mb-3">
              El ranking mide lo que la tarjeta cuesta afuera; el mapa contesta lo que rinde acá.
              Entra con el débito de {{ page.discounts.bankName }} ya elegido.
            </p>
            <div class="d-flex flex-wrap ga-2 cu-actions">
              <VBtn
                :to="localePath(page.discounts.mapPath)"
                color="primary"
                variant="flat"
                size="small"
                prepend-icon="mdi-map-marker-radius-outline"
              >
                Ver en el mapa
              </VBtn>
              <VBtn
                v-if="page.discounts.bankPagePath"
                :to="localePath(page.discounts.bankPagePath)"
                color="primary"
                variant="tonal"
                size="small"
                prepend-icon="mdi-tag-multiple-outline"
              >
                Lista de comercios
              </VBtn>
            </div>
          </VCard>

          <section v-if="page.comparisons.length" class="mb-8" aria-labelledby="tarjeta-vs">
            <h2 id="tarjeta-vs" class="cu-section-title mb-2">
              {{ page.name }} contra otras tarjetas
            </h2>
            <p class="text-body-2 text-medium-emphasis mt-0 mb-3">
              Cada comparación enfrenta las dos tarjetas eje por eje, con la misma rúbrica.
            </p>
            <div class="d-flex flex-wrap ga-2">
              <VChip
                v-for="link in page.comparisons"
                :key="link.to"
                :to="localePath(link.to)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                {{ link.label }}
              </VChip>
            </div>
          </section>

          <section v-if="page.siblings.length" class="mb-8" aria-labelledby="tarjeta-otras">
            <h2 id="tarjeta-otras" class="cu-section-title mb-3">Otras tarjetas para mirar</h2>
            <VRow dense>
              <VCol v-for="link in page.siblings" :key="link.to" cols="12" sm="6">
                <VCard
                  :to="localePath(link.to)"
                  variant="flat"
                  class="entity-card cu-panel pa-4 h-100"
                >
                  <p class="text-subtitle-1 font-weight-bold mb-0">{{ link.label }}</p>
                  <p v-if="link.hint" class="text-body-2 text-medium-emphasis mt-1 mb-0">
                    {{ link.hint }}
                  </p>
                </VCard>
              </VCol>
            </VRow>
          </section>

          <FaqSection
            :items="page.faq"
            heading="Preguntas frecuentes"
            heading-id="preguntas"
            :emit-schema="false"
          />

          <VCard variant="flat" class="entity-card cu-panel pa-5 mt-8 mb-6">
            <h2 class="cu-block-title mb-3">Seguí comparando</h2>
            <div class="d-flex flex-wrap ga-2">
              <VChip
                v-for="link in page.tools"
                :key="link.to"
                :to="localePath(link.to)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                {{ link.label }}
              </VChip>
            </div>
          </VCard>

          <VCard variant="flat" class="entity-card cu-panel pa-5 mb-6">
            <h2 class="cu-block-title mb-3">
              <VIcon start size="small" color="primary">mdi-link-variant</VIcon>
              Fuentes
            </h2>
            <p class="text-caption text-medium-emphasis mt-0 mb-3">
              Verificado por última vez: {{ page.reviewedLabel }}. Las comisiones y los tipos de
              cambio cambian; confirmá siempre con tu emisor.
            </p>
            <ul class="entity-link-list cu-list-reset cu-links">
              <li v-for="source in page.sources" :key="source.url">
                <a :href="source.url" target="_blank" rel="noopener noreferrer">
                  {{ source.label }}
                </a>
                <span v-if="source.publisher" class="entity-publisher">
                  — {{ source.publisher }}</span
                >
              </li>
            </ul>
          </VCard>

          <VAlert
            type="warning"
            variant="tonal"
            density="comfortable"
            icon="mdi-alert-outline"
            class="mb-2"
          >
            Información educativa, no asesoramiento financiero; no tenemos afiliación con los
            emisores. El tipo de cambio de cada emisor y sus comisiones cambian: verificá con tu
            tarjeta antes de una compra grande.
          </VAlert>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { DEBIT_EXAMPLE_USD, getDebitCardPage } from '~/utils/debitCardPages'
import { USD_PURCHASE_PATH } from '~/utils/usdPurchasePage'
import { cardGuidePath, entityIdForSlug } from '~/utils/entityPageSlugs'
import { formatUsd } from '~/utils/entityPages'
import { listingSections } from '~/utils/listingSections'

// The slug map is static and import-free, so the guard resolves it directly: an unknown card is a
// real 404 before anything renders, never an empty page answered with 200.
definePageMeta({
  validate: route =>
    Boolean(entityIdForSlug('tarjetas-de-debito', String(route.params.tarjeta ?? ''))),
})

const localePath = useLocalePath()
const route = useRoute()

// La guía «Cómo sacar la tarjeta» vive en el mismo slug que la ficha.
const guidePath = computed(() => cardGuidePath(String(route.params.tarjeta ?? '')))

const page = computed(() => getDebitCardPage(String(route.params.tarjeta ?? '')))

if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Tarjeta no encontrada' })
}

const purchaseLabel = formatUsd(DEBIT_EXAMPLE_USD)
const sections = computed(() => {
  const card = page.value
  if (!card) return []
  return listingSections([
    {
      href: '#tarjeta-costos',
      label: 'Costo afuera',
      icon: 'mdi-earth',
      note: 'Qué cobra al comprar en el exterior',
    },
    card.example && {
      href: '#tarjeta-ejemplo',
      label: 'Ejemplo',
      icon: 'mdi-calculator-variant-outline',
      note: `Una compra de ${purchaseLabel}, paso a paso`,
    },
    {
      href: '#tarjeta-puntaje',
      label: 'Puntaje',
      icon: 'mdi-trophy-outline',
      note: `${card.overall}/100, puesto ${card.rank} de ${card.of}`,
    },
    {
      href: '#tarjeta-rendimiento',
      label: '¿Rinde?',
      icon: 'mdi-trending-up',
      note: card.balanceYield.label,
    },
    {
      href: '#tarjeta-pros',
      label: 'A favor y en contra',
      icon: 'mdi-scale-balance',
      note: `${card.pros.length} a favor, ${card.cons.length} en contra`,
    },
    card.discounts && {
      href: '#tarjeta-descuentos',
      label: 'Descuentos',
      icon: 'mdi-tag-multiple-outline',
      note: `Dónde los tiene ${card.discounts.bankName}`,
    },
    card.comparisons.length && {
      href: '#tarjeta-vs',
      label: 'Comparaciones',
      icon: 'mdi-swap-horizontal',
      note: 'Contra otras tarjetas, eje por eje',
    },
    card.siblings.length && {
      href: '#tarjeta-otras',
      label: 'Otras tarjetas',
      icon: 'mdi-cards-outline',
    },
    { href: '#preguntas', label: 'Preguntas', icon: 'mdi-help-circle-outline' },
  ])
})
const canonicalUrl = computed(() => `https://cambio-uruguay.com${page.value?.path ?? ''}`)

defineOgImageComponent('Cambio', {
  title: () => page.value?.name ?? '',
  subtitle: () =>
    page.value ? `Puesto ${page.value.rank} de ${page.value.of} · ${page.value.overall}/100` : '',
  tag: 'TARJETA DE DÉBITO',
})

useSeoMeta({
  title: () => `${page.value?.title ?? ''} | Cambio Uruguay`,
  description: () => page.value?.description ?? '',
  ogTitle: () => page.value?.heading ?? '',
  ogDescription: () => page.value?.description ?? '',
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: computed(() => {
        const model = page.value
        if (!model) return ''
        const graph: Array<Record<string, unknown>> = [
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
                name: model.indexLabel,
                item: `https://cambio-uruguay.com${model.indexPath}`,
              },
              { '@type': 'ListItem', position: 3, name: model.name, item: canonicalUrl.value },
            ],
          },
        ]
        if (model.faq.length) {
          graph.push({
            '@type': 'FAQPage',
            mainEntity: model.faq.map(item => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: { '@type': 'Answer', text: item.answer },
            })),
          })
        }
        return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
      }),
    },
  ],
})
</script>

<style scoped>
.entity-lead,
.entity-prose {
  line-height: 1.75;
  color: rgba(var(--v-theme-on-surface), 0.86);
}

.entity-score-head {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.entity-score-num {
  font-size: var(--cu-font-page);
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.entity-score-den {
  font-size: 1rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.entity-facts {
  margin: 0;
}
.entity-fact {
  display: grid;
  grid-template-columns: minmax(150px, 220px) 1fr;
  gap: 4px 16px;
  padding: 10px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}
@media (max-width: 599.98px) {
  .entity-fact {
    grid-template-columns: 1fr;
  }
}
.entity-fact dt {
  font-size: var(--cu-font-label);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.entity-fact dd {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.86);
}

.entity-sublabel {
  font-size: var(--cu-font-label);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.entity-bullets {
  font-size: var(--cu-font-secondary);
  color: rgba(var(--v-theme-on-surface), 0.86);
}

.entity-table th,
.entity-table td {
  vertical-align: top;
}
.entity-table .total-row td {
  font-weight: 700;
  border-top: 2px solid rgba(var(--v-border-color), 0.28);
}

.entity-link-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: var(--cu-font-list);
}
.entity-link-list a:hover,
.entity-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.entity-publisher {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
