<!--
THESIS: la página de UN residencial, para decidir si vale la pena llamar y visitarlo: si está habilitado y
qué lista lo dice, cómo es por fuera y por dentro, dónde queda, qué ofrece y qué opinan otros. Lo que no
sabemos se calla; lo que dice su sitio web va entre comillas, porque nadie de acá lo comprobó.
OWN-WORLD: la forma de las fichas del sitio (fotos o mapa a un lado, datos al otro).
De dónde sale cada dato: docs/app/RESIDENCIALES.md.
-->
<template>
  <VContainer>
    <ListingTopbar :breadcrumbs="breadcrumbs" class="rs-home__topbar">
      <ShareButtons v-if="entry" compact variant="tonal" color="link" :url="canonicalUrl" />
    </ListingTopbar>

    <template v-if="!data || !entry">
      <h1 class="cu-section-title mb-3">
        {{ missing ? 'Este residencial no está en el directorio' : 'No pudimos cargar la ficha' }}
      </h1>
      <p class="mb-4">
        {{
          missing
            ? 'Puede haber salido de las listas oficiales o tener otra dirección. Buscalo por nombre en el directorio.'
            : 'Probá de nuevo en unos minutos.'
        }}
      </p>
      <VBtn color="primary" :to="localePath(RESIDENCIALES_PATH)">Ir al directorio</VBtn>
    </template>

    <template v-else>
      <div
        class="rs-home__top"
        :class="{ 'rs-home__top--alone': !entry.photos.length && !located }"
      >
        <div v-if="entry.photos.length" class="rs-home__media rs-home__media--photos">
          <DirectoryGallery
            framed
            priority
            :pictures="entry.photos"
            :title="entry.name"
            :credits="entry.photos.map(() => `Foto: ${host}`)"
            :downloadable="false"
            data-testid="residencial-gallery"
          />
        </div>
        <div v-else-if="located" class="rs-home__media">
          <DirectoryPlaceMap :points="mapPoints" :selected="located.id" @open="openHome" />
        </div>

        <div class="rs-home__facts">
          <VChip
            variant="tonal"
            :color="licensed ? 'primary' : undefined"
            :prepend-icon="licensed ? 'mdi-check-circle-outline' : 'mdi-file-document-outline'"
          >
            {{ residencialStatusLabel(entry) }}
          </VChip>
          <h1 class="cu-section-title cu-listing-title" translate="no">{{ entry.name }}</h1>
          <p class="text-medium-emphasis" translate="no">{{ residencialPlace(entry) }}</p>
          <ResidencialesStatusText :entry="entry" :editions="data.editions" />
          <VAlert v-if="entry.google?.closed" type="warning" variant="tonal" density="compact">
            Google Maps lo marca como cerrado definitivamente. Las listas oficiales todavía lo
            nombran.
          </VAlert>

          <VTable density="compact" class="rs-home__table cu-links">
            <tbody>
              <tr>
                <th scope="row">Dirección</th>
                <td>
                  <span v-if="entry.address" translate="no">{{ entry.address }}</span>
                  <template v-else>Las listas no la dicen</template>
                </td>
              </tr>
              <tr v-if="entry.phones.length">
                <th scope="row">Teléfono</th>
                <td>
                  <span v-for="phone in entry.phones" :key="phone" class="rs-home__line">
                    <a :href="telHref(phone) ?? undefined" translate="no">{{
                      residencialPhone(phone)
                    }}</a>
                  </span>
                </td>
              </tr>
              <tr v-if="entry.website">
                <th scope="row">Sitio web</th>
                <td>
                  <a :href="entry.website" target="_blank" rel="noopener nofollow" translate="no">{{
                    host
                  }}</a>
                </td>
              </tr>
              <tr v-if="networks.length">
                <th scope="row">Redes</th>
                <td>
                  <span v-for="network in networks" :key="network.name" class="rs-home__line">
                    <a :href="network.url" target="_blank" rel="noopener nofollow" translate="no">{{
                      network.name
                    }}</a>
                  </span>
                </td>
              </tr>
              <tr v-if="rated">
                <th scope="row">Opiniones</th>
                <td>
                  <a href="#opiniones"><DirectoryGoogleRating :google="rated" /></a>
                </td>
              </tr>
              <tr>
                <th scope="row">Precio</th>
                <td><a href="#precio">Hay que pedirlo: ver cuánto suele costar</a></td>
              </tr>
            </tbody>
          </VTable>

          <div class="cu-actions">
            <VBtn
              v-if="entry.phones[0]"
              color="primary"
              prepend-icon="mdi-phone"
              :href="telHref(entry.phones[0]) ?? undefined"
              >Llamar</VBtn
            >
            <VBtn
              v-if="entry.address"
              :variant="entry.phones[0] ? 'outlined' : 'flat'"
              :color="entry.phones[0] ? undefined : 'primary'"
              prepend-icon="mdi-map-marker-outline"
              :href="residencialMapsUrl(entry)"
              target="_blank"
              rel="noopener nofollow"
              >Cómo llegar</VBtn
            >
          </div>
        </div>
      </div>

      <p class="cu-note cu-links cu-gap-above">
        No lo visitamos, no paga por estar y aparecer acá no es una recomendación. Antes de elegir,
        mirá
        <NuxtLink :to="localePath(`${RESIDENCIALES_PATH}#visita`)"
          >qué revisar en la visita</NuxtLink
        >
        y
        <NuxtLink :to="localePath(`${RESIDENCIALES_PATH}#contrato`)"
          >qué tiene que decir el contrato</NuxtLink
        >.
      </p>

      <div class="cu-gap-above cu-links">
        <PageSection id="listas" title="Qué dicen las listas oficiales">
          <FactTable
            :headers="[
              { key: 'list', title: 'Lista' },
              { key: 'says', title: 'Qué dice', prose: true },
            ]"
            :items="residencialListings(entry, data.editions)"
            caption="Este residencial en las listas del MSP y del MIDES"
          />
          <p>
            <NuxtLink :to="localePath(`${RESIDENCIALES_PATH}#estados`)"
              >Qué quiere decir cada estado</NuxtLink
            >
          </p>
        </PageSection>

        <PageSection v-if="services.length && data.site" id="servicios" title="Qué ofrece">
          <template #intro>
            Según
            <a :href="entry.website!" target="_blank" rel="noopener nofollow">su sitio web</a>,
            leído el <span>{{ formatIsoDay(data.site.readAt.slice(0, 10), 'es') }}</span
            >. No lo comprobamos: preguntalo al llamar.
          </template>
          <div v-if="data.sameSite.length">
            <p>
              El sitio es de una red con más de una casa, y no siempre dice cuál ofrece cada cosa.
              También son de ahí:
            </p>
            <BulletList>
              <li v-for="other in data.sameSite" :key="other.id" translate="no">
                <NuxtLink v-if="residencialPath(other)" :to="localePath(residencialPath(other)!)">
                  {{ other.name }}
                </NuxtLink>
                <template v-else>{{ other.name }}</template>
                <template v-if="other.address"> · {{ other.address }}</template>
              </li>
            </BulletList>
          </div>
          <dl class="rs-home__services">
            <div v-for="service in services" :key="service.quote">
              <dt v-for="label in service.labels" :key="label">
                <VIcon size="18" color="primary" aria-hidden="true">mdi-check</VIcon>
                {{ label }}
              </dt>
              <dd class="text-medium-emphasis">«{{ service.quote }}»</dd>
            </div>
          </dl>
        </PageSection>

        <PageSection
          id="precio"
          title="Cuánto puede costar"
          intro="No sabemos cuánto cobra este residencial. Lo que sigue es lo que suele pedirse, para tener una idea antes de llamar."
        >
          <ResidencialesPriceReference />
          <p>
            Preguntá cuánto sale la habitación compartida y la individual, qué queda afuera y cada
            cuánto ajusta.
            <NuxtLink :to="localePath(`${RESIDENCIALES_PATH}#precio`)"
              >De dónde salen estos precios</NuxtLink
            >.
          </p>
        </PageSection>

        <DirectoryInterest
          directory="residenciales"
          :item="entry.slug"
          section
          class="cu-gap-below"
        />

        <PageSection v-if="entry.google" id="opiniones" title="Opiniones en Google Maps">
          <DirectoryGoogleLive
            class="rs-google"
            :endpoint="`/api/residenciales/google/${entry.slug}`"
            :name="entry.name"
            noun="residencial"
            :maps-url="residencialMapsUrl(entry)"
            :rating="entry.google.rating"
            :count="entry.google.count"
            :day="entry.google.day"
            testid="residencial-google"
          />
        </PageSection>

        <PageSection v-if="entry.photos.length && located" id="mapa" title="Dónde queda">
          <DirectoryPlaceMap :points="mapPoints" :selected="located.id" @open="openHome" />
        </PageSection>

        <PageSection
          v-if="data.nearby.length"
          id="cerca"
          title="Otros residenciales cerca"
          intro="Los más cercanos en línea recta, de todos los que tienen una dirección que se pudo ubicar."
        >
          <ul class="rs-home__near cu-list-reset">
            <li v-for="near in data.nearby" :key="near.entry.id">
              <ResidencialesCard :entry="near.entry" :km="near.km" :editions="data.editions" />
            </li>
          </ul>
        </PageSection>

        <PageSection id="corregir" title="¿Hay algo mal?">
          <p>
            Si trabajás en este residencial o viste un dato equivocado, escribinos desde
            <NuxtLink :to="localePath('/contacto')">la página de contacto</NuxtLink>: lo corregimos
            o sacamos las fotos y la ficha. El estado sale de las listas oficiales y se cambia en el
            ministerio.
          </p>
        </PageSection>

        <PageSources
          :sources="RESIDENCIALES_LIST_SOURCES"
          :verified-at="data.readAt.slice(0, 10)"
        />
      </div>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { telHref } from '~/utils/branches'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { formatIsoDay } from '~/utils/format'
import {
  RESIDENCIALES_PATH,
  type ResidencialFicha,
  residencialBusinessNode,
  residencialDescription,
  residencialHost,
  residencialIndexable,
  residencialListings,
  residencialLocated,
  residencialMapsUrl,
  residencialPath,
  residencialPhone,
  residencialPin,
  residencialPlace,
  residencialRated,
  residencialServiceQuotes,
  residencialStatusLabel,
  residencialTitle,
} from '~/utils/residenciales'
import { RESIDENCIALES_LIST_SOURCES } from '~/utils/residencialesContent'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Sólo en español, como las zonas.
defineI18nRoute({ locales: ['es'] })
definePageMeta({ validate: route => /^[a-z0-9-]{2,120}$/.test(String(route.params.slug ?? '')) })
const localePath = useLocalePath()
const slug = String(useRoute().params.slug)
const { data, error } = await useFetch<ResidencialFicha>(`/api/residenciales/ficha/${slug}`, {
  key: `residencial-${slug}`,
})
const missing = computed(() => error.value?.statusCode === 404)
if (missing.value && import.meta.server) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
} else usePageUnavailable(!data.value)

const entry = computed(() => data.value?.entry ?? null)
const licensed = computed(() => entry.value?.status === 'habilitado')
const located = computed(() =>
  entry.value && residencialLocated(entry.value) ? entry.value : null
)
/** La casa y las más cercanas, en el mapa: tocar otra abre su página. */
const mapPoints = computed(() =>
  [located.value, ...(data.value?.nearby ?? []).map(near => near.entry)].flatMap(home =>
    home ? [residencialPin(home)] : []
  )
)
function openHome(id: string) {
  const near = data.value?.nearby.find(({ entry: home }) => home.id === id)
  const path = near && residencialPath(near.entry)
  if (path) void navigateTo(localePath(path))
}
const rated = computed(() => entry.value && residencialRated(entry.value))
const host = computed(() => (entry.value?.website ? residencialHost(entry.value.website) : ''))
const networks = computed(() =>
  [
    { name: 'Instagram', url: entry.value?.instagram },
    { name: 'Facebook', url: entry.value?.facebook },
  ].flatMap(({ name, url }) => (url ? [{ name, url }] : []))
)
const services = computed(() => residencialServiceQuotes(data.value?.site?.services ?? []))
const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
  { title: 'Residenciales', to: localePath(RESIDENCIALES_PATH) },
  { title: entry.value?.name ?? 'Ficha' },
])

const { canonicalUrl } = usePageSeo(() => {
  const home = entry.value
  const title = home ? residencialTitle(home) : 'Residencial para adultos mayores'
  return {
    path: `${RESIDENCIALES_PATH}/residencial/${slug}`,
    title,
    description:
      home && data.value
        ? residencialDescription(home, data.value.editions)
        : 'Ficha de un residencial para adultos mayores de Uruguay.',
    crumb: home?.name ?? title,
    parents: [
      { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
      { label: 'Residenciales', path: RESIDENCIALES_PATH },
    ],
    type: 'website',
    card: {
      title,
      subtitle: home ? residencialStatusLabel(home) : undefined,
      tag: 'RESIDENCIALES',
    },
    robots: home && residencialIndexable(home) ? ROBOTS_INDEXABLE : 'noindex, follow',
    graph: home ? [residencialBusinessNode(home)] : [],
  }
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.rs-home__facts) :where(p, h1) {
    margin: 0;
  }
}
.rs-home__top {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
/* En el teléfono las fotos van primero; el mapa, después de quién es y cómo llamarlo. */
.rs-home__media:not(.rs-home__media--photos) {
  order: 1;
}
/* Y de borde a borde: 28 px es el margen de toda página en el teléfono (layouts/default.vue). La miga
   con el nombre se va, porque repite el título y con un nombre largo bajaba la foto tres renglones. */
@media (max-width: 599.98px) {
  .rs-home__media--photos :deep(.dir-gallery__stage) {
    margin-inline: -28px;
    border-inline: 0;
    border-radius: 0;
  }
  /* Llena el cuadro: una foto vertical quedaba angosta entre dos franjas negras. «Ampliar» la muestra
     entera. */
  .rs-home__media--photos :deep(.dir-gallery__photo) {
    object-fit: cover;
  }
  .rs-home__topbar :deep(.v-breadcrumbs-item:last-child),
  .rs-home__topbar :deep(.v-breadcrumbs-divider:nth-last-child(2)) {
    display: none;
  }
}
.rs-home__facts {
  display: grid;
  gap: var(--cu-space-2);
  align-content: start;
  justify-items: start;
}
.rs-home__table {
  width: 100%;
  margin-block: var(--cu-space-2);
}
.rs-home__table th {
  width: 1%;
  white-space: nowrap;
}
.rs-home__table a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  overflow-wrap: anywhere;
}
.rs-home__line {
  display: inline-block;
  margin-right: 16px;
}
.rs-home__services {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: var(--cu-space-3);
  margin: 0;
}
.rs-home__services dt {
  font-weight: 600;
}
.rs-home__services dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.rs-home__near {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: var(--cu-space-3);
}
.rs-home__near > li {
  min-width: 0;
}
@media (min-width: 960px) {
  .rs-home__top:not(.rs-home__top--alone) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .rs-home__media:not(.rs-home__media--photos) {
    order: 0;
  }
}
</style>
