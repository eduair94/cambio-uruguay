<template>
  <!-- "Si no conozco el local, ¿cómo sé si me conviene?": qué vende, cómo se ve y dónde mirar más.
       Todo sale de la ficha que el backend arma desde el sitio PROPIO del comercio; sin ficha, la
       sección no se dibuja (nada de fotos de relleno). -->
  <section v-if="info" ref="root" class="brand-about" aria-labelledby="brand-about-title">
    <h2 id="brand-about-title" class="text-h6 font-weight-bold mb-2">De qué se trata {{ name }}</h2>

    <div v-if="visibleImages.length" class="brand-about__gallery mb-4">
      <figure v-for="img in visibleImages" :key="img.url" class="brand-about__figure">
        <div class="brand-about__frame">
          <img
            :src="img.url"
            :alt="`Foto de ${name}`"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            class="cu-cover"
            @error="failed = [...failed, img.url]"
          />
        </div>
        <figcaption class="text-caption text-medium-emphasis mt-1">
          Foto:
          <a :href="img.sourceUrl" target="_blank" rel="nofollow noopener">{{ img.sourceName }}</a>
        </figcaption>
      </figure>
    </div>

    <p v-if="info.description" class="text-body-1 mt-0 mb-3 brand-about__prose">
      {{ info.description }}
    </p>

    <div v-if="info.tags.length" class="d-flex flex-wrap ga-2 mb-3">
      <!-- Cada etiqueta abre el mapa con esa búsqueda: los otros comercios que venden lo mismo. Sin
           enlace la gente las tocaba y no pasaba nada (Clarity, 22/12/2026). nofollow: es una
           búsqueda, no una página. -->
      <VChip
        v-for="tag in info.tags"
        :key="tag"
        :to="localePath({ path: BANKOS_HUB_PATH, query: { q: tag } })"
        rel="nofollow"
        size="small"
        variant="tonal"
        >{{ tag }}</VChip
      >
    </div>

    <div v-if="info.website || info.instagram" class="d-flex flex-wrap ga-2 mb-2 cu-actions">
      <VBtn
        v-if="info.website"
        :href="info.website"
        target="_blank"
        rel="nofollow noopener"
        variant="outlined"
        size="small"
        class="text-none"
        prepend-icon="mdi-web"
      >
        Sitio de {{ name }}
      </VBtn>
      <VBtn
        v-if="info.instagram"
        :href="info.instagram"
        target="_blank"
        rel="nofollow noopener"
        variant="outlined"
        size="small"
        class="text-none"
        prepend-icon="mdi-instagram"
      >
        Instagram
      </VBtn>
    </div>
    <p class="text-caption text-medium-emphasis mt-2 mb-0">
      Resumen armado con lo que publica el propio comercio. No es una reseña ni una recomendación.
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BANKOS_HUB_PATH, type BankosBrandInfo } from '~/utils/bankosBrandDetail'

const props = defineProps<{ info: BankosBrandInfo | null; name: string }>()

const localePath = useLocalePath()

/** Fotos que el sitio de origen ya no sirve: se ocultan en vez de dejar un ícono roto. */
const failed = ref<string[]>([])
const visibleImages = computed(() =>
  (props.info?.images ?? []).filter(img => !failed.value.includes(img.url)).slice(0, 6)
)

// Una foto que falló ANTES de hidratar ya disparó su `error` sin nadie escuchando: se detecta al
// montar (cargada y sin ancho).
const root = ref<HTMLElement | null>(null)
onMounted(() => {
  const broken = [...(root.value?.querySelectorAll('img') ?? [])]
    .filter(img => img.complete && img.naturalWidth === 0)
    .map(img => img.getAttribute('src') || '')
    .filter(Boolean)
  if (broken.length) failed.value = [...failed.value, ...broken]
})
</script>

<style scoped>
.brand-about__prose {
  max-width: 68ch;
}
.brand-about__gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
  gap: 16px;
}
.brand-about__figure {
  margin: 0;
}
/* Caja de alto fijo: la foto llega tarde (lazy) y no mueve nada al llegar. */
.brand-about__frame {
  aspect-ratio: 4 / 3;
  width: 100%;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
</style>
