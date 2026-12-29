<!--
THESIS: quien busca un dentista o una ferretería quiere los que están cerca, saber cuáles hacen lo que
necesita y llamarlos. Primero la lista con sus filtros y el mapa; después qué precios publican, cuántos hay
en cada lugar y cómo se arma.
OWN-WORLD: la forma de los directorios de negocios del sitio. El puntaje es de Google y lo dice.
De dónde sale cada dato: docs/superpowers/specs/2026-12-27-directorio-negocios-design.md.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Negocios', to: localePath(NEGOCIOS_PATH) },
        { title: rubro.title, disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <PageHead :title="heading" align="start">
      <template v-if="summary.total">
        <strong>{{ summary.total.toLocaleString('es-UY') }}</strong
        >{{ ' ' }} <span>{{ summary.total === 1 ? rubro.singular : negocioPlural(rubro) }}</span> de
        todo el país, leídos de Google Maps el <span>{{ sweptDay }}</span
        >.
      </template>
      <template v-else-if="unread">
        Estamos armando esta lista: todavía no leímos este rubro en Google Maps.
      </template>
      <template v-else>{{ rubro.summary }}</template>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      <template #after>
        <p class="cu-note cu-links">
          No visitamos ninguno, nadie paga por estar y aparecer acá no es una recomendación.
          <a href="#como-se-arma">Cómo se arma</a>.
        </p>
      </template>
    </PageHead>

    <NegociosDirectory v-if="!unread" :directory="directory" />

    <div class="cu-gap-above" @click="onSpaClick">
      <NegociosListNotes v-if="!unread" :directory="directory" />

      <PageSection v-if="summary.total" id="barrios" title="Por barrio y ciudad">
        <LinkRows :items="places" :visible="8" more-label="Los demás barrios y ciudades" />
      </PageSection>

      <PageSection id="como-se-arma" title="Cómo se arma">
        <BulletList>
          <li>
            <strong>Qué negocios entran.</strong> Los que Google Maps muestra en Uruguay para este
            rubro.
            <template v-if="sweptDay">
              La última lectura es del <span>{{ sweptDay }}</span
              >.
            </template>
          </li>
          <li>
            <strong>Qué ofrecen.</strong> Lo que dice su nombre o su sitio web. Encontramos algún
            servicio escrito en <strong>{{ summary.withServices }}</strong> de
            <strong>{{ summary.total }}</strong
            >, y en la página de cada uno está la frase.
          </li>
          <li v-if="rubro.prices">
            <strong>Los precios.</strong> Sólo los que publican en su sitio, con la frase y el día
            en que la leímos.
          </li>
          <li>
            <strong>El teléfono, el horario y las opiniones.</strong> Se los pedimos a Google Maps
            cuando tocás el botón. Guardamos sólo si abre de noche o el fin de semana y la cuenta de
            qué dicen las opiniones.
          </li>
          <li>
            <strong>Qué falta.</strong> Los que no están en Google Maps, y lo que hacen los que no
            tienen sitio web o no lo dicen. Si te interesa uno, llamá y preguntá.
          </li>
        </BulletList>
      </PageSection>

      <FaqSection :items="negociosFaq(rubro)" heading="Preguntas frecuentes" />

      <div class="ng-end">
        <PageSection id="otros-rubros" title="Otros rubros">
          <LinkRows :items="others" />
        </PageSection>
        <PageSources
          :sources="NEGOCIOS_SOURCES"
          :verified-at="directory.payload.value.sweptAt?.slice(0, 10)"
        />
      </div>
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { formatIsoDay } from '~/utils/format'
import {
  NEGOCIOS_COUNTRY,
  NEGOCIOS_PATH,
  NEGOCIO_ZONES,
  negocioZoneLabel,
  negociosRubroPath,
  negociosUnread,
  negociosZoneDescription,
  negociosZonePath,
  negociosZoneTitle,
} from '~/utils/negocios'
import { NEGOCIOS_SOURCES, negociosFaq } from '~/utils/negociosContent'
import { NEGOCIO_RUBROS, negocioPlural, negocioRubro } from '~/utils/negociosRubros'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { createSpaLinkHandler } from '~/utils/spaLinks'

// Sólo en español: se busca acá, y lo que dice cada negocio está en español.
defineI18nRoute({ locales: ['es'] })
const localePath = useLocalePath()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const found = negocioRubro(useRoute().params.rubro)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
const rubro = found
const directory = useNegociosDirectory(rubro, null)
await directory.ready
// Sin la lista, cómo se arma y las preguntas sirven igual.
usePageUnavailable(directory.payload.value.unavailable, { keepStatus: true })

const heading = `${rubro.title} en Uruguay`
const summary = computed(() => directory.payload.value.summary)
const published = directory.payload.value.published
// Con la lista en la mano ya se leyó, aunque `published` sea de hace unos minutos.
const unread = directory.payload.value.unavailable && negociosUnread(published, rubro)
const sweptDay = computed(() => {
  const day = directory.payload.value.sweptAt
  return day ? formatIsoDay(day.slice(0, 10), 'es') : ''
})
const places = NEGOCIO_ZONES.filter(zone => zone.kind !== 'departamento').map(zone => ({
  to: negociosZonePath(rubro, zone),
  href: negociosZonePath(rubro, zone),
  label: negocioZoneLabel(zone),
}))
const others = NEGOCIO_RUBROS.filter(
  other => other !== rubro && !negociosUnread(published, other)
).map(other => ({
  to: negociosRubroPath(other),
  href: negociosRubroPath(other),
  label: other.title,
  icon: other.icon,
}))

const { canonicalUrl } = usePageSeo(() => {
  const description = negociosZoneDescription(rubro, NEGOCIOS_COUNTRY, summary.value.total)
  return {
    path: negociosRubroPath(rubro),
    title: negociosZoneTitle(rubro, NEGOCIOS_COUNTRY),
    description,
    crumb: rubro.title,
    parents: [
      { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
      { label: 'Negocios', path: NEGOCIOS_PATH },
    ],
    type: 'website',
    card: { title: heading, subtitle: 'En lista y en mapa', tag: 'DIRECTORIO' },
    robots: unread || directory.isView.value ? 'noindex, follow' : ROBOTS_INDEXABLE,
    // Sin la lista de negocios ni su puntaje: los datos son de Google.
    graph: [
      {
        '@type': 'CollectionPage',
        name: heading,
        description,
        url: `https://cambio-uruguay.com${negociosRubroPath(rubro)}`,
        inLanguage: 'es-UY',
        ...(directory.payload.value.sweptAt
          ? { dateModified: directory.payload.value.sweptAt }
          : {}),
      },
    ],
  }
})
</script>

<style scoped>
.ng-end {
  display: grid;
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-6);
}
</style>
