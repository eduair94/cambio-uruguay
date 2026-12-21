<template>
  <!-- Lo que se sabe del LUGAR además del descuento: opiniones, horario, teléfono, sitio y lo que
       dice la ficha oficial del emisor sobre dónde vale. Sin ningún dato, la sección no se dibuja
       (el enlace a Google Maps vive en «Dónde queda» y está siempre). -->
  <section v-if="hasContent" aria-labelledby="location-place-title">
    <h2 id="location-place-title" class="text-h6 font-weight-bold mb-2">Datos del local</h2>

    <p v-if="showDescription" class="text-body-1 mt-0 mb-3 location-place__prose">
      {{ place.description }}
    </p>

    <FactsGrid v-if="facts.length" :facts="facts" class="mb-3" />

    <p v-if="place.publishedBy" class="cu-note mb-3">
      Este local lo publica {{ place.publishedBy.bankName }} en su lista de locales adheridos.
      <a :href="place.publishedBy.url" target="_blank" rel="nofollow noopener" class="cu-link">
        Ver la lista en {{ place.publishedBy.bankName }}
      </a>
    </p>

    <div v-for="listing in place.official" :key="listing.url" class="cu-note mb-3">
      <template v-if="listing.chainWide">
        Según {{ listing.bankName }}, el beneficio vale en todos los locales de {{ name }}.
      </template>
      <template v-else-if="listing.placeCount > MAX_PLACES">
        Según {{ listing.bankName }}, el beneficio vale en {{ listing.placeCount }} locales de
        {{ name }}.
      </template>
      <template v-else-if="listing.places.length">
        Según {{ listing.bankName }}, el beneficio vale en {{ listing.places.join(' · ') }}.
      </template>
      <template v-else-if="listing.departments.length">
        Según {{ listing.bankName }}, el beneficio vale en
        {{ departmentsLabel(listing.departments) }}.
      </template>
      <template v-else>{{ listing.bankName }} publica el beneficio en su sitio.</template>
      <a :href="listing.url" target="_blank" rel="nofollow noopener" class="cu-link">
        Ver el beneficio en {{ listing.bankName }}
      </a>
    </div>

    <div v-if="links.length" class="d-flex flex-wrap ga-2 mb-2 cu-actions">
      <VBtn
        v-for="link in links"
        :key="link.href"
        :href="link.href"
        target="_blank"
        rel="nofollow noopener"
        variant="outlined"
        size="small"
        class="text-none"
        :prepend-icon="link.icon"
      >
        {{ link.label }}
      </VBtn>
    </div>

    <p v-if="place.reviews || place.hours" class="text-caption text-medium-emphasis mt-2 mb-0">
      Opiniones y horario de la ficha del local en Google, tomados del catálogo de descuentos.
      Pueden no estar al día: confirmá con el comercio.
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ratingLabel, type BankosBrandInfo } from '~/utils/bankosBrandDetail'
import type { LocationPlace } from '~/utils/bankosLocationPlace'
import FactsGrid from '~/components/FactsGrid.vue'

const props = defineProps<{
  place: LocationPlace
  name: string
  /** La ficha investigada de la marca: lo que ya muestra (descripción, sitio, Instagram) no se repite. */
  info: BankosBrandInfo | null
}>()

const showDescription = computed(
  () => !props.info && !!props.place.description && props.place.description.length >= 12
)

/** Más direcciones que éstas no se listan: la lista entera está en el enlace al emisor. */
const MAX_PLACES = 4

/** «Maldonado», «Maldonado y Rocha», «Canelones, Maldonado y Rocha». */
const departmentsLabel = (list: readonly string[]) =>
  list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} y ${list.at(-1)}`

const phones = computed(() => [
  ...new Set(props.place.official.map(l => l.phone).filter((p): p is string => !!p)),
])

const facts = computed(() => {
  const out: Array<{ label: string; value: string }> = []
  const reviews = props.place.reviews
  if (reviews?.rating) {
    const count =
      reviews.count === 1 ? '1 opinión' : `${reviews.count.toLocaleString('es-UY')} opiniones`
    out.push({
      label: 'Opiniones en Google',
      value: `${ratingLabel(reviews.rating)} de 5 · ${count}`,
    })
  }
  if (phones.value.length) out.push({ label: 'Teléfono', value: phones.value.join(' · ') })
  if (props.place.hours) out.push({ label: 'Horario', value: props.place.hours })
  return out
})

const links = computed(() => {
  const out: Array<{ href: string; label: string; icon: string }> = []
  if (props.place.website && !props.info?.website)
    out.push({ href: props.place.website, label: `Sitio de ${props.name}`, icon: 'mdi-web' })
  if (props.place.instagram && !props.info?.instagram)
    out.push({ href: props.place.instagram, label: 'Instagram', icon: 'mdi-instagram' })
  return out
})

const hasContent = computed(
  () =>
    showDescription.value ||
    facts.value.length > 0 ||
    props.place.official.length > 0 ||
    !!props.place.publishedBy ||
    links.value.length > 0
)
</script>

<style scoped>
.location-place__prose {
  max-width: 68ch;
}
</style>
