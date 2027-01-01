<!--
THESIS: los talleres que UNA marca nombra como suyos, para llamar al que queda cerca. Primero en qué departamento, el
mapa y las tarjetas; los que hacen sólo chapa y pintura van aparte, porque no hacen el service.
OWN-WORLD: las tarjetas y el mapa de los directorios de negocios del sitio.
De dónde sale cada dato: docs/app/SERVICES_OFICIALES.md.
-->
<template>
  <VContainer>
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Services oficiales', to: localePath(OFFICIAL_SERVICES_PATH) },
        { title: name, disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <template v-if="!data">
      <h1 class="cu-section-title mb-3">
        {{ missing ? 'Esa marca no tiene página' : 'No pudimos cargar los talleres' }}
      </h1>
      <p class="mb-4">
        {{
          missing
            ? 'No encontramos una lista de talleres en su sitio de Uruguay.'
            : 'Probá de nuevo en unos minutos.'
        }}
      </p>
      <VBtn color="primary" :to="localePath(OFFICIAL_SERVICES_PATH)">Ver las demás marcas</VBtn>
    </template>

    <template v-else>
      <PageHead align="start">
        <template #title>
          Service oficial de <span translate="no">{{ name }}</span> en Uruguay
        </template>
        <strong>{{ data.cards.length }}</strong>
        {{ data.cards.length === 1 ? 'taller' : 'talleres' }} que
        <a v-if="data.brand.site" :href="data.brand.site" target="_blank" rel="noopener nofollow">
          <span translate="no">{{ name }}</span></a
        ><span v-else translate="no">{{ name }}</span> nombra en su sitio de Uruguay<template
          v-if="departments.length > 1"
          >, en <strong>{{ departments.length }}</strong> departamentos</template
        >.
        <template #share><ShareButtons corner :url="canonicalUrl" /></template>
        <template v-if="data.brand.booking" #after>
          <VBtn
            color="primary"
            prepend-icon="mdi-calendar-check-outline"
            :href="data.brand.booking"
            target="_blank"
            rel="noopener nofollow"
            @click="track('official_service_contact', { kind: 'booking' })"
            >Pedir hora en su sitio</VBtn
          >
        </template>
      </PageHead>

      <section id="talleres" aria-label="Talleres">
        <div v-if="departments.length > 1" class="os-tools">
          <DirectoryManySelect
            :model-value="multiFilterList(department)"
            :items="departmentItems"
            label="Departamento"
            placeholder="Todo el país"
            search
            data-testid="official-departamento"
            @update:model-value="(value: string[]) => (department = value.join(','))"
          />
          <p class="os-tools__count" aria-live="polite" data-testid="official-count">
            <strong>{{ shown.length }}</strong>
            {{ shown.length === 1 ? 'taller' : 'talleres' }}
            <span v-if="department">en {{ officialDepartmentsLabel(data.cards, department) }}</span>
          </p>
        </div>

        <div v-if="points.length" class="os-map">
          <ClientOnly>
            <LocationsMap
              :branches="points"
              :popups="false"
              :marker-hit-size="44"
              :fit-key="department"
              fit-to-markers
              height="100%"
              @marker-click="showCard($event.id)"
            />
            <template #fallback
              ><LoadingState variant="block" label="Cargando el mapa"
            /></template>
          </ClientOnly>
        </div>

        <template v-for="group in groups" :key="group.id">
          <div v-if="group.cards.length" class="os-group">
            <h2 class="cu-block-title">{{ group.title }}</h2>
            <p v-if="group.note" class="cu-note">{{ group.note }}</p>
            <div class="cu-listing-grid cu-listing-grid--homes">
              <ServicesOfficialCard
                v-for="(card, index) in group.cards"
                :key="card.id"
                :card="card"
                :eager="group.id === 'service' && index < 2"
              />
            </div>
          </div>
        </template>
      </section>

      <div class="cu-gap-above" @click="onSpaClick">
        <PageSection v-if="prices" id="precios" title="Cuánto sale el service">
          <p class="cu-links">
            <span translate="no">{{ name }}</span> publica el precio sugerido de cada service por
            kilómetro en
            <a :href="prices.url" target="_blank" rel="noopener nofollow">su lista de precios</a>.
            Confirmá el de tu auto cuando pidas hora.
          </p>
        </PageSection>

        <PageSection id="tu-auto" title="Más sobre tu auto">
          <LinkRows :items="carRows" />
        </PageSection>

        <FaqSection :items="faq" heading="Preguntas frecuentes" />

        <PageSection id="otras-marcas" title="Otras marcas" free class="cu-gap-above">
          <CarsBrandGrid :brands="others" :path-of="officialBrandPath" />
        </PageSection>
        <PageNextSteps :links="OFFICIAL_BRAND_NEXT" class="cu-gap-above" />
        <PageSources class="cu-gap-above" :sources="sources" :verified-at="lastSeen" />
      </div>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { CARS_PATH } from '~/utils/cars'
import { multiFilterLike, multiFilterList } from '~/utils/multiFilter'
import {
  OFFICIAL_SERVICES_PATH,
  type OfficialBrandView,
  WORKSHOPS_RUBRO,
  filterOfficial,
  officialBrandDescription,
  officialBrandPath,
  officialBrandTitle,
  officialDepartments,
  officialDepartmentsLabel,
  officialPin,
} from '~/utils/officialServices'
import {
  MOST_SEARCHED,
  OFFICIAL_BRAND_NEXT,
  OFFICIAL_PRICE_LISTS,
  WARRANTY_LAW,
  officialBrandFaq,
} from '~/utils/officialServicesContent'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))

// Sólo en español, como el directorio de negocios.
defineI18nRoute({ locales: ['es'] })
definePageMeta({
  validate: route => /^[a-z0-9-]{2,30}$/.test(String(route.params.marca ?? '')),
})
const localePath = useLocalePath()
const route = useRoute()
const track = useTrack()
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const slug = String(route.params.marca)
const { data, error } = await useFetch<OfficialBrandView>(`/api/services-oficiales/${slug}`, {
  key: `services-oficiales-${slug}`,
})
const missing = computed(() => error.value?.statusCode === 404)
if (missing.value && import.meta.server) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
} else usePageUnavailable(!data.value)

const name = computed(() => data.value?.brand.name ?? 'Marca')
const departments = computed(() => officialDepartments(data.value?.cards ?? []))
const departmentItems = computed(() =>
  departments.value.map(({ value, label, total }) => ({
    value,
    title: `${label} (${total})`,
    label,
  }))
)
// Un departamento sin taller de esta marca no deja la lista vacía: se ignora.
const wanted = multiFilterList(multiFilterLike(route.query.departamento, /^[a-z-]{2,30}$/, true))
const department = ref(
  wanted.filter(value => departments.value.some(one => one.value === value)).join(',')
)
usePreciosQuerySync((): Record<string, string> =>
  department.value ? { departamento: department.value } : {}
)

const shown = computed(() => filterOfficial(data.value?.cards ?? [], department.value))
const points = computed(() => shown.value.filter(card => card.lat !== null).map(officialPin))
const groups = computed(() => {
  const body = shown.value.filter(card => card.work === 'chapa')
  return [
    {
      id: 'service',
      title: 'Talleres',
      note: '',
      cards: shown.value.filter(card => card.work !== 'chapa'),
    },
    {
      id: 'chapa',
      title: 'Sólo chapa y pintura',
      note: 'No hacen el service por kilómetros.',
      cards: body,
    },
  ]
})
const showCard = (id: string) =>
  document.getElementById(`taller-${id}`)?.scrollIntoView({ block: 'start' })

const prices = OFFICIAL_PRICE_LISTS.find(list => list.brand === slug)
const faq = computed(() =>
  officialBrandFaq((data.value?.cards ?? []).some(card => card.work === 'chapa'))
)
const rank = (brand: string) => (MOST_SEARCHED.includes(brand) ? MOST_SEARCHED.indexOf(brand) : 99)
const others = computed(() =>
  [...(data.value?.others ?? [])].sort((a, b) => rank(a.slug) - rank(b.slug))
)
const carRows = computed(() => {
  const workshops = `/negocios-uruguay/${WORKSHOPS_RUBRO}`
  return [
    {
      to: CARS_PATH,
      href: localePath({ path: CARS_PATH, query: { brand: slug } }),
      label: `${name.value} usados en venta`,
      icon: 'mdi-car-outline',
    },
    {
      to: '/repuestos-de-autos-uruguay',
      href: localePath({ path: '/repuestos-de-autos-uruguay', query: { marca: slug } }),
      label: `Repuestos de ${name.value}`,
      icon: 'mdi-cog-outline',
    },
    {
      to: workshops,
      href: localePath(workshops),
      label: 'Talleres mecánicos que no son oficiales',
      icon: 'mdi-car-wrench',
    },
  ]
})
const lastSeen = computed(() =>
  (data.value?.cards ?? [])
    .map(card => card.seenAt)
    .sort()
    .at(-1)
)
const sources = computed(() => [
  ...[...new Set((data.value?.cards ?? []).map(card => card.url))]
    .slice(0, 3)
    .map(url => ({ label: 'Talleres que publica la marca', url, publisher: name.value })),
  WARRANTY_LAW,
])

const { canonicalUrl } = usePageSeo(() => {
  const view = data.value
  return {
    path: officialBrandPath(slug),
    title: view ? officialBrandTitle(view.brand.name) : 'Service oficial por marca',
    description: view
      ? officialBrandDescription(view)
      : 'Los talleres que cada marca de autos nombra en su sitio de Uruguay.',
    crumb: name.value,
    parents: [{ label: 'Services oficiales', path: OFFICIAL_SERVICES_PATH }],
    type: 'website' as const,
    card: {
      title: `Service oficial ${name.value}`,
      subtitle: 'Talleres, teléfonos y mapa',
      tag: 'AUTOS · DIRECTORIO',
    },
    robots: view ? ROBOTS_INDEXABLE : 'noindex, follow',
    graph: view
      ? [
          {
            '@type': 'ItemList',
            name: `Talleres oficiales de ${view.brand.name} en Uruguay`,
            itemListElement: view.cards.map((card, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              item: {
                '@type': 'AutoRepair',
                name: card.name,
                address: {
                  '@type': 'PostalAddress',
                  ...(card.address ? { streetAddress: card.address } : {}),
                  addressLocality: card.locality ?? card.department,
                  addressRegion: card.department,
                  addressCountry: 'UY',
                },
                ...(card.phones[0] ? { telephone: card.phones[0] } : {}),
              },
            })),
          },
        ]
      : [],
  }
})
</script>

<style scoped>
.os-tools {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-2) var(--cu-space-4);
  align-items: center;
  margin-bottom: var(--cu-space-4);
}
.os-tools__count {
  margin: 0;
}
@media (min-width: 600px) {
  .os-tools {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.os-map {
  height: 260px;
  overflow: hidden;
  border-radius: var(--cu-radius-md);
}
@media (min-width: 960px) {
  .os-map {
    height: 380px;
  }
}
.os-group {
  display: grid;
  gap: var(--cu-space-3);
  margin-top: var(--cu-space-6);
}
.os-group > :is(h2, p) {
  margin: 0;
}
</style>
