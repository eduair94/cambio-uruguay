<!--
  Las opiniones y las fotos que Google Maps tiene de un residencial, pedidas en vivo al tocar el botón y
  sin guardarlas (server/utils/residencialGoogle.ts). Google elige cuáles manda: hasta cinco.
-->
<template>
  <div class="rs-google">
    <p>
      <ResidencialesGoogleRating v-if="rated" :google="rated" />
      <template v-else>Google Maps lo tiene, sin puntaje</template>
      <template v-if="!live && entry.google"
        >, leído el <span>{{ formatIsoDay(entry.google.day, 'es') }}</span></template
      >
    </p>

    <VBtn
      v-if="!live"
      variant="tonal"
      color="link"
      class="align-self-start"
      prepend-icon="mdi-comment-text-outline"
      :loading="pending"
      data-testid="residencial-google-load"
      @click="load"
      >Ver opiniones y fotos de Google Maps</VBtn
    >
    <p v-if="failure" role="status">{{ failure }}</p>

    <div v-if="live" class="rs-google__live" data-testid="residencial-google-live">
      <GoogleMapsMark />
      <DirectoryGallery
        v-if="live.photos.length"
        framed
        class="rs-google__photos"
        :pictures="live.photos"
        :title="entry.name"
        :credits="live.photos.map(() => 'Foto: el residencial, en Google Maps')"
        :downloadable="false"
      />
      <p v-if="!live.reviews.length">
        Google Maps no tiene opiniones escritas de este residencial.
      </p>
      <ul v-else class="rs-google__reviews cu-list-reset">
        <li v-for="(review, index) in live.reviews" :key="index" class="rs-google__review">
          <p class="rs-google__author">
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
          <p class="rs-google__text">{{ review.text }}</p>
        </li>
      </ul>
      <p class="text-medium-emphasis">
        Son opiniones de usuarios de Google Maps y no las comprobamos. Google elige cuáles muestra
        acá.
      </p>
    </div>
    <p>
      <a :href="mapsUrl" target="_blank" rel="noopener nofollow">Ver todas en Google Maps</a>
    </p>
  </div>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import {
  type ResidencialEntry,
  type ResidencialGoogleLive,
  residencialMapsUrl,
  residencialRated,
} from '~/utils/residenciales'

const props = defineProps<{ entry: ResidencialEntry }>()
const live = shallowRef<ResidencialGoogleLive | null>(null)
const pending = ref(false)
const failure = ref('')
const mapsUrl = computed(() => live.value?.url ?? residencialMapsUrl(props.entry))
/** Al abrirlas, el puntaje es el de este momento y no el de la última lectura. */
const rated = computed(() => {
  const { google } = props.entry
  return google && residencialRated({ google: live.value ? { ...google, ...live.value } : google })
})

async function load() {
  pending.value = true
  failure.value = ''
  try {
    live.value = await $fetch<ResidencialGoogleLive>(
      `/api/residenciales/google/${props.entry.slug}`,
      { retry: 0 }
    )
  } catch {
    failure.value = 'No pudimos traerlas ahora. Podés verlas en Google Maps.'
  } finally {
    pending.value = false
  }
}
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.rs-google) :where(p) {
    margin: 0;
  }
}
.rs-google,
.rs-google__live {
  display: grid;
  gap: var(--cu-space-3);
  justify-items: start;
  grid-template-columns: minmax(0, 1fr);
}
.rs-google__photos {
  width: 100%;
  max-width: 640px;
}
.rs-google__reviews {
  display: grid;
  width: 100%;
  gap: var(--cu-space-3);
}
.rs-google__review {
  max-width: 75ch;
  padding-bottom: var(--cu-space-3);
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rs-google__author {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
}
.rs-google__text {
  margin-top: 4px;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
</style>
