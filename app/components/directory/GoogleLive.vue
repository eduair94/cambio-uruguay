<!--
  Las opiniones y las fotos que Google Maps tiene de un negocio, pedidas en vivo al tocar el botón y sin
  guardarlas (server/utils/placeGoogleLive.ts). Google elige cuáles manda: hasta cinco.
-->
<template>
  <div class="google-live">
    <p>
      <DirectoryGoogleRating v-if="rated" :google="rated" />
      <template v-else>Google Maps lo tiene, sin puntaje</template>
      <template v-if="!live"
        >, leído el <span>{{ formatIsoDay(day, 'es') }}</span></template
      >
    </p>

    <VBtn
      v-if="!live"
      variant="tonal"
      color="link"
      class="align-self-start"
      prepend-icon="mdi-comment-text-outline"
      :loading="pending"
      :data-testid="`${testid}-load`"
      @click="load"
      >Ver opiniones y fotos de Google Maps</VBtn
    >
    <p v-if="failure" role="status">{{ failure }}</p>

    <div v-if="live" class="google-live__answer" :data-testid="`${testid}-live`">
      <GoogleMapsMark />
      <DirectoryGallery
        v-if="live.photos.length"
        framed
        class="google-live__photos"
        :pictures="live.photos"
        :title="name"
        :credits="live.photos.map(() => `Foto: el ${noun}, en Google Maps`)"
        :downloadable="false"
      />
      <p v-if="!live.reviews.length">Google Maps no tiene opiniones escritas de este {{ noun }}.</p>
      <ul v-else class="google-live__reviews cu-list-reset">
        <li v-for="(review, index) in live.reviews" :key="index" class="google-live__review">
          <p class="google-live__author">
            <a
              v-if="review.authorUrl"
              :href="review.authorUrl"
              target="_blank"
              rel="noopener nofollow"
              translate="no"
              >{{ review.author }}</a
            >
            <strong v-else translate="no">{{ review.author }}</strong>
            <span role="img" :aria-label="`${review.rating} de 5`">
              <StarGlyphs :value="review.rating" size="16" active-color="warning" />
            </span>
            <span class="text-medium-emphasis">{{ review.when }}</span>
          </p>
          <p class="google-live__text">{{ review.text }}</p>
        </li>
      </ul>
      <p class="text-medium-emphasis">
        Son opiniones de usuarios de Google Maps y no las comprobamos. Google elige cuáles muestra
        acá.
      </p>
    </div>
    <p>
      <a :href="allUrl" target="_blank" rel="noopener nofollow">Ver todas en Google Maps</a>
    </p>
  </div>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import type { PlaceGoogleLive } from '~/utils/placeGoogle'

const props = defineProps<{
  /** GET que lo pide a Google: `/api/<directorio>/google/<slug>`. */
  endpoint: string
  name: string
  /** «residencial», «negocio»: en masculino. */
  noun: string
  mapsUrl: string
  rating: number | null
  count: number
  /** AAAA-MM-DD en que se leyó ese puntaje. */
  day: string
  testid: string
}>()
const live = shallowRef<PlaceGoogleLive | null>(null)
const allUrl = computed(() => live.value?.url ?? props.mapsUrl)
const pending = ref(false)
const failure = ref('')
/** Al abrirlas, el puntaje es el de este momento y no el de la última lectura. */
const rated = computed(() => {
  const { rating, count } = live.value ?? props
  return rating ? { rating, count } : null
})

async function load() {
  pending.value = true
  failure.value = ''
  try {
    live.value = await $fetch<PlaceGoogleLive>(props.endpoint, { retry: 0 })
  } catch {
    failure.value = 'No pudimos traerlas ahora. Podés verlas en Google Maps.'
  } finally {
    pending.value = false
  }
}
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.google-live) :where(p) {
    margin: 0;
  }
}
.google-live,
.google-live__answer {
  display: grid;
  gap: var(--cu-space-3);
  justify-items: start;
  grid-template-columns: minmax(0, 1fr);
}
.google-live__photos {
  width: 100%;
  max-width: 640px;
}
.google-live__reviews {
  display: grid;
  width: 100%;
  gap: var(--cu-space-3);
}
.google-live__review {
  max-width: 75ch;
  padding-bottom: var(--cu-space-3);
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.google-live__author {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
}
.google-live__text {
  margin-top: 4px;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
</style>
