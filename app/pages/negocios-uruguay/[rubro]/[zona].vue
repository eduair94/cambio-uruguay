<!--
La lista de un rubro en un departamento, una ciudad o un barrio con búsquedas propias (`NEGOCIO_ZONES`): el
mismo directorio con el lugar ya puesto. Cómo se arma y las preguntas están en la página de todo el país.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Negocios', to: localePath(NEGOCIOS_PATH) },
        { title: rubro.title, to: negociosRubroPath(rubro) },
        { title: negocioZoneLabel(zone), disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead :title="heading" align="start">
      <template v-if="summary.total">
        <strong>{{ summary.total.toLocaleString('es-UY') }}</strong
        >{{ ' ' }} <span>{{ summary.total === 1 ? rubro.singular : negocioPlural(rubro) }}</span> en
        lista y en mapa, leídos de Google Maps el <span>{{ sweptDay }}</span
        >.
      </template>
      <template v-else-if="directory.payload.value.unavailable">
        No pudimos leer la lista en este momento.
      </template>
      <template v-else>Google Maps no muestra ninguno de este rubro acá.</template>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      <template #after>
        <p class="cu-note cu-links">
          No visitamos ninguno, nadie paga por estar y aparecer acá no es una recomendación.
          <NuxtLink :to="`${negociosRubroPath(rubro)}#como-se-arma`">Cómo se arma</NuxtLink>.
        </p>
      </template>
    </PageHead>

    <NegociosDirectory :directory="directory" />

    <div class="cu-gap-above" @click="onSpaClick">
      <NegociosListNotes :directory="directory" />
      <PageSection id="otras-zonas" :title="`${rubro.title} en otros lugares`">
        <LinkRows :items="others" :visible="8" more-label="Los demás lugares" />
      </PageSection>
      <PageSources
        :sources="NEGOCIOS_SOURCES"
        :verified-at="directory.payload.value.sweptAt?.slice(0, 10)"
      />
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import {
  NEGOCIOS_PATH,
  NEGOCIO_ZONES,
  NEGOCIO_ZONE_MIN,
  negocioZone,
  negocioZoneLabel,
  negociosRubroPath,
  negociosZoneDescription,
  negociosZonePath,
  negociosZoneTitle,
} from '~/utils/negocios'
import { NEGOCIOS_SOURCES } from '~/utils/negociosContent'
import { negocioPlural, negocioRubro } from '~/utils/negociosRubros'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { createSpaLinkHandler } from '~/utils/spaLinks'

// Sólo en español: se eligieron por lo que se busca acá.
defineI18nRoute({ locales: ['es'] })
const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const { params } = useRoute()
const foundRubro = negocioRubro(params.rubro)
const foundZone = negocioZone(params.zona)
if (!foundRubro || !foundZone)
  throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
const rubro = foundRubro
const zone = foundZone
const directory = useNegociosDirectory(rubro, zone)
await directory.ready
usePageUnavailable(directory.payload.value.unavailable)

const heading = `${rubro.title} en ${zone.name}`
const summary = computed(() => directory.payload.value.summary)
const sweptDay = computed(() => {
  const day = directory.payload.value.sweptAt
  return day ? formatIsoDay(day.slice(0, 10), 'es') : ''
})
const others = [
  { to: negociosRubroPath(rubro), href: negociosRubroPath(rubro), label: 'Todo Uruguay' },
  // Primero los del mismo departamento, que son los que quedan cerca.
  ...NEGOCIO_ZONES.filter(other => other !== zone)
    .sort(
      (a, b) => Number(b.department === zone.department) - Number(a.department === zone.department)
    )
    .map(other => ({
      to: negociosZonePath(rubro, other),
      href: negociosZonePath(rubro, other),
      label: negocioZoneLabel(other),
    })),
]

const { canonicalUrl } = usePageSeo(() => {
  const { total } = summary.value
  const description = negociosZoneDescription(rubro, zone, total)
  return {
    path: negociosZonePath(rubro, zone),
    title: negociosZoneTitle(rubro, zone),
    description,
    crumb: heading,
    parents: [
      { label: 'Negocios', path: NEGOCIOS_PATH },
      { label: rubro.title, path: negociosRubroPath(rubro) },
    ],
    type: 'website',
    card: { title: heading, subtitle: 'En lista y en mapa', tag: 'DIRECTORIO' },
    robots:
      directory.payload.value.unavailable || (!directory.isView.value && total >= NEGOCIO_ZONE_MIN)
        ? ROBOTS_INDEXABLE
        : 'noindex, follow',
    graph: [
      {
        '@type': 'CollectionPage',
        name: heading,
        description,
        url: `https://cambio-uruguay.com${negociosZonePath(rubro, zone)}`,
        inLanguage: 'es-UY',
        ...(directory.payload.value.sweptAt
          ? { dateModified: directory.payload.value.sweptAt }
          : {}),
      },
    ],
  }
})
</script>
