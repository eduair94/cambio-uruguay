<!-- /actualidad: the list of articles, newest first. Each one is data (docs/app/ACTUALIDAD.md). -->
<template>
  <VContainer>
    <PageHead
      align="start"
      eyebrow="ACTUALIDAD"
      icon="mdi-bullhorn-outline"
      title="Lo que cambia en Uruguay y cómo te toca el bolsillo"
    >
      Un aumento, una ley, un servicio que se cae: qué pasó, a quién le afecta y cuánta plata es,
      con cada dato enlazado a su fuente.
      <template #after><RssFeedLink id="actualidad" class="ms-n3" /></template>
    </PageHead>

    <VRow v-if="notas.length" class="cu-gap-below" data-testid="actualidad-list">
      <VCol v-for="nota in notas" :key="nota.slug" cols="12" md="6">
        <SurfaceCard stretch :to="localePath(notaPath(nota.slug))">
          <p class="text-body-2 text-medium-emphasis mb-2">
            {{ NOTA_TOPICS[nota.topic].label }} ·
            <time :datetime="nota.publishedAt">{{ day(nota.publishedAt) }}</time>
            <template v-if="nota.developing"> · en curso</template>
          </p>
          <h2 class="cu-block-title mb-2">{{ nota.h1 }}</h2>
          <p class="mb-0">{{ nota.description }}</p>
        </SurfaceCard>
      </VCol>
    </VRow>
    <VAlert v-else type="info" variant="tonal" class="cu-gap-below">
      {{
        data?.unavailable
          ? 'No pudimos cargar las notas. Probá de nuevo en unos minutos.'
          : 'Todavía no hay notas publicadas.'
      }}
    </VAlert>

    <PageSection id="como-trabajamos" title="Cómo hacemos cada nota">
      <p>
        Partimos de lo que se está comentando y buscamos el dato en su origen: el organismo que lo
        decide, la norma o la empresa. Si no hay documento oficial, exigimos tres medios distintos.
        Un posteo en una red social nos avisa de un tema, pero nunca lo usamos como fuente.
      </p>
      <p>
        Usamos inteligencia artificial para investigar y redactar. Cada nota dice qué día se leyeron
        las fuentes y, si algo cambia después, queda anotado al pie. Si encontrás un error,
        <NuxtLink :to="localePath('/contacto')">avisanos</NuxtLink> y lo corregimos.
      </p>
    </PageSection>

    <PageNextSteps :links="NEXT" class="cu-gap-below" />
  </VContainer>
</template>

<script setup lang="ts">
import { ACTUALIDAD_PATH, NOTA_TOPICS, notaPath, type NotaSummary } from '~/utils/actualidad'
import { formatIsoDay } from '~/utils/format'
import { pageUrl } from '~/utils/pageSeo'

const localePath = useLocalePath()
const { locale } = useI18n()

const { data } = await useFetch<{ items: NotaSummary[]; unavailable: boolean }>('/api/actualidad')
const notas = computed(() => data.value?.items ?? [])

const montevideoDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' })
const day = (iso: string) => formatIsoDay(montevideoDay.format(new Date(iso)), locale.value)

const NEXT = [
  { to: '/noticias', label: 'Los titulares de economía de hoy' },
  { to: '/plan-de-vida-uruguay', label: 'Cómo distribuir tu sueldo del mes' },
  { to: '/que-pasa-si-no-pago-antel', label: 'Qué pasa si no pagás Antel' },
]

usePageSeo(() => ({
  path: ACTUALIDAD_PATH,
  title: 'Actualidad: qué cambia y cómo te afecta',
  description:
    'Aumentos, leyes y servicios que cambian en Uruguay, con la cuenta de cuánto te cuesta por mes y cada dato enlazado a su fuente.',
  crumb: 'Actualidad',
  type: 'website',
  graph: notas.value.length
    ? [
        {
          '@type': 'ItemList',
          itemListElement: notas.value.map((nota, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: pageUrl(notaPath(nota.slug)),
            name: nota.h1,
          })),
        },
      ]
    : [],
}))
</script>
