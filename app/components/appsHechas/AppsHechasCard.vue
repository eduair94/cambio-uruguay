<!--
Una app o un juego en su lista: la imagen, qué es, cuánto sale y los botones. Todo lo demás está en su
ficha. Un juego con portada la lleva arriba también en el teléfono; el resto, la imagen chica al costado
del nombre (una captura de web a lo ancho no se lee y alargaba la página).
-->
<template>
  <SurfaceCard :id="app.id" stretch padding="compact" class="ah-card">
    <div class="ah-card__body" :class="{ 'ah-card__body--cover': isGame && app.image }">
      <NuxtLink
        :to="ficha"
        class="ah-card__thumb"
        :class="{ 'ah-card__thumb--icon': !app.image }"
        tabindex="-1"
        aria-hidden="true"
      >
        <img
          v-if="app.image"
          class="cu-cover"
          :src="app.image.src"
          alt=""
          :width="app.image.w"
          :height="app.image.h"
          :loading="eager ? 'eager' : 'lazy'"
          decoding="async"
          referrerpolicy="no-referrer"
        />
        <UsefulAppsIcon v-else :name="app.name" :size="48" />
      </NuxtLink>
      <div class="ah-card__title">
        <h3 class="ah-card__name" translate="no">
          <NuxtLink :to="ficha">{{ app.name }}</NuxtLink>
        </h3>
        <p v-if="isGame && app.studio" class="ah-card__meta" translate="no">{{ app.studio }}</p>
        <p class="ah-card__meta">{{ hechasEnUyFacts(app) }}</p>
        <p v-if="price" class="ah-card__price">{{ price }}</p>
        <p v-if="reviews" class="ah-card__meta">{{ reviews }}</p>
      </div>
      <p class="ah-card__what">{{ app.what }}</p>
    </div>

    <template #footer>
      <div class="ah-card__actions">
        <VBtn :to="ficha" color="primary" variant="tonal" :aria-label="`Ver ficha de ${app.name}`">
          Ver ficha
        </VBtn>
        <VBtn
          v-for="link in links.site"
          :key="link.href"
          :href="link.href"
          target="_blank"
          rel="noopener"
          color="primary"
          variant="text"
          :icon="link.icon"
          :title="link.label"
          :aria-label="link.ariaLabel"
        />
        <VBtn
          v-for="link in links.stores"
          :key="link.href"
          :href="link.href"
          target="_blank"
          rel="noopener noreferrer nofollow"
          color="primary"
          variant="text"
          :icon="link.icon"
          :title="link.label"
          :aria-label="link.ariaLabel"
        />
      </div>
    </template>
  </SurfaceCard>
</template>

<script setup lang="ts">
import type { AppsHechasCard } from '~/utils/appsHechasDirectory'
import {
  HECHAS_EN_UY_PATH,
  hechasEnUyFacts,
  hechasEnUyLinks,
  hechasEnUyPriceLine,
  hechasEnUyReviewsLine,
} from '~/utils/appsHechasEnUruguay'

const props = defineProps<{
  app: AppsHechasCard
  /** La primera de la lista: su imagen entra en la primera pantalla. */
  eager?: boolean
}>()

const localePath = useLocalePath()
const isGame = computed(() => props.app.category === 'juegos')
const ficha = computed(() => localePath(`${HECHAS_EN_UY_PATH}/${props.app.id}`))
const links = computed(() => hechasEnUyLinks(props.app))
const price = computed(() => hechasEnUyPriceLine(props.app))
const reviews = computed(() => hechasEnUyReviewsLine(props.app.steamInfo?.reviews))
</script>

<style scoped>
.ah-card {
  scroll-margin-top: var(--cu-anchor-offset);
}
.ah-card__body {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: var(--cu-space-2) var(--cu-space-3);
  align-items: center;
}
.ah-card__body--cover {
  grid-template-columns: minmax(0, 1fr);
}
.ah-card__thumb {
  display: block;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  aspect-ratio: 16 / 10;
}
/* La proporción de la portada de Steam: entra entera, con el nombre del juego que lleva dibujado. */
.ah-card__body--cover .ah-card__thumb {
  aspect-ratio: 460 / 215;
}
.ah-card__thumb img {
  object-position: top center;
}
.ah-card__thumb--icon {
  display: grid;
  place-items: center;
}
.ah-card__title {
  min-width: 0;
}
.ah-card__name {
  margin: 0;
  font-size: var(--cu-font-title);
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.ah-card__name a {
  color: inherit;
}
/* Un solo renglón de aire entre los datos: SurfaceCard separa párrafos de prosa, y esto no lo es. */
.ah-card__title .ah-card__meta {
  margin: 2px 0 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
  line-height: 1.45;
}
.ah-card__title .ah-card__price {
  margin: var(--cu-space-1) 0 0;
  font-size: var(--cu-font-secondary);
  font-weight: 700;
  line-height: 1.45;
}
.ah-card__what {
  grid-column: 1 / -1;
  margin: 0;
  font-size: var(--cu-font-secondary);
  line-height: 1.5;
}
.ah-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-1);
  align-items: center;
}
.ah-card__actions .v-btn {
  min-height: 44px;
}
/* Con la web y dos tiendas, los tres íconos entran en la fila del botón a 360 px. */
.ah-card__actions .v-btn--icon {
  width: 40px;
}
@media (min-width: 600px) {
  .ah-card__body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
