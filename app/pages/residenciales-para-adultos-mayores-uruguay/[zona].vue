<!--
La lista de residenciales de un departamento, una ciudad o un barrio con búsquedas propias
(`RESIDENCIAL_ZONES`): el mismo directorio con el lugar ya puesto. Lo que no cambia de un lugar a otro
(qué mirar, el contrato, a quién denunciar) está en la página de todo el país y acá se enlaza.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Residenciales', to: localePath(RESIDENCIALES_PATH) },
        { title: zone.name, disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead :title="heading" align="start">
      <template v-if="editions">
        <strong>{{ summary.total }}</strong> residenciales, hogares de ancianos y casas de salud en
        las listas oficiales. <strong>{{ summary.byStatus.habilitado }}</strong> están habilitados
        por el Ministerio de Salud Pública en la de
        <span>{{ residencialMonth(editions.licensed) }}</span
        ><template v-if="summary.places"
          >, con <strong>{{ summary.places }}</strong> plazas entre todos</template
        >.
      </template>
      <template v-else>No pudimos leer las listas oficiales en este momento.</template>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      <template #after>
        <p class="cu-note cu-links">
          No visitamos ninguno, nadie paga por estar y aparecer acá no es una recomendación. Antes
          de elegir, mirá
          <NuxtLink :to="localePath(`${RESIDENCIALES_PATH}#visita`)"
            >qué revisar en la visita</NuxtLink
          >
          y
          <NuxtLink :to="localePath(`${RESIDENCIALES_PATH}#contrato`)"
            >qué tiene que decir el contrato</NuxtLink
          >.
        </p>
      </template>
    </PageHead>

    <ResidencialesDirectory :directory="directory" />

    <CollapsibleSection id="estados" title="Qué quiere decir cada estado" class="cu-gap-above">
      <ResidencialesStatusHelp :editions="editions" />
    </CollapsibleSection>

    <div class="cu-gap-above" @click="onSpaClick">
      <PageSection
        v-if="groups.length > 1"
        id="lugares"
        :title="zone.slug === 'montevideo' ? 'Por barrio' : 'Por localidad'"
        intro="Cuántos habilitados hay en cada lugar, de todos los que nombran las listas."
      >
        <LinkRows :items="groups" :visible="8" more-label="Los demás lugares" />
      </PageSection>
      <PageSection id="otras-zonas" title="Residenciales en otros lugares">
        <LinkRows :items="others" />
      </PageSection>
      <PageSources :sources="RESIDENCIALES_LIST_SOURCES" :verified-at="readDay" />
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import {
  RESIDENCIAL_ZONE_MIN,
  RESIDENCIAL_ZONES,
  RESIDENCIALES_PATH,
  residencialGroupRows,
  residencialMonth,
  residencialZone,
  residencialZonePath,
  residencialZoneTitle,
} from '~/utils/residenciales'
import { RESIDENCIALES_LIST_SOURCES } from '~/utils/residencialesContent'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { createSpaLinkHandler } from '~/utils/spaLinks'

// Sólo en español: se eligieron por lo que se busca acá.
defineI18nRoute({ locales: ['es'] })
const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const found = residencialZone(useRoute().params.zona)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
const zone = found
const directory = useResidencialesDirectory(zone)
await directory.ready
usePageUnavailable(directory.payload.value.unavailable)

const heading = `Residenciales para adultos mayores en ${zone.name}`
const summary = computed(() => directory.payload.value.summary)
const editions = computed(() => directory.payload.value.editions)
const readDay = computed(() => directory.payload.value.readAt?.slice(0, 10) ?? '')
const groups = computed(() =>
  residencialGroupRows(summary.value.groups, zone, { localePath, zonePages: true })
)
const others = [
  { to: RESIDENCIALES_PATH, href: localePath(RESIDENCIALES_PATH), label: 'Todo Uruguay' },
  ...RESIDENCIAL_ZONES.filter(other => other !== zone).map(other => ({
    to: residencialZonePath(other),
    href: localePath(residencialZonePath(other)),
    label: other.name.replace(/^el /, ''),
  })),
]

const { canonicalUrl } = usePageSeo(() => {
  const { total, byStatus } = summary.value
  const description = total
    ? `${byStatus.habilitado} residenciales habilitados por el MSP en ${zone.name}, y ${total - byStatus.habilitado} más de los registros oficiales: dirección, teléfono y plazas.`
    : `Residenciales y hogares de ancianos en ${zone.name}: cuáles están habilitados por el MSP, dirección, teléfono y plazas.`
  return {
    path: residencialZonePath(zone),
    title: residencialZoneTitle(zone),
    description,
    crumb: heading,
    parents: [
      { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
      { label: 'Residenciales', path: RESIDENCIALES_PATH },
    ],
    type: 'website',
    card: { title: heading, subtitle: 'Cuáles están habilitados por el MSP', tag: 'DIRECTORIO' },
    robots:
      directory.payload.value.unavailable ||
      (!directory.isView.value && total >= RESIDENCIAL_ZONE_MIN)
        ? ROBOTS_INDEXABLE
        : 'noindex, follow',
    graph: [
      {
        '@type': 'CollectionPage',
        name: heading,
        description,
        url: `https://cambio-uruguay.com${residencialZonePath(zone)}`,
        inLanguage: 'es-UY',
        ...(readDay.value ? { dateModified: readDay.value } : {}),
      },
    ],
  }
})
</script>
