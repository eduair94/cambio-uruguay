<!--
  Un artículo del SIPC en un popup: la foto grande (tocarla la abre a pantalla completa, con
  pellizco, rueda y doble clic para acercar) y lo que alguien quiere saber antes de ir al súper:
  cuánto sale en el más barato, la mediana y el más caro del país, cuántos locales lo declaran, y
  el camino a la ficha con el precio local por local.

    <PreciosArticleDialog v-model:open="articleOpen" :article="articleRow" :day="day" />

  El slot `default` agrega lo que sabe quien lo abre (en la página de un local: el precio de ese
  local y su fecha).
-->
<template>
  <VDialog
    :model-value="open"
    max-width="640"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="precios-article-dialog"
    @update:model-value="value => value !== open && (open = value)"
    @after-enter="header?.focus({ preventScroll: true })"
    @after-leave="restoreFocus"
  >
    <VCard v-if="article">
      <DialogHeader
        ref="header"
        :title="article.name"
        :title-id="titleId"
        icon="mdi-basket-outline"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="precios-article">
        <div class="precios-article__media">
          <VBtn
            v-if="photoSrc && !photoFailed"
            class="precios-article__photo text-none"
            variant="flat"
            height="auto"
            min-width="0"
            block
            rounded="lg"
            :ripple="false"
            aria-label="Ampliar la foto"
            @click="viewerOpen = true"
          >
            <img
              :src="photoSrc"
              :alt="article.name"
              :width="PRECIOS_PHOTO_SIZE"
              :height="PRECIOS_PHOTO_SIZE"
              decoding="async"
              @error="photoFailed = true"
            />
            <span class="precios-article__zoom">
              <VIcon icon="mdi-magnify-plus-outline" size="18" aria-hidden="true" />
              Ampliar
            </span>
          </VBtn>
          <div v-else class="precios-article__photo precios-article__photo--empty">
            <VIcon icon="mdi-basket-outline" size="48" aria-hidden="true" />
            <span>Sin foto en el catálogo oficial</span>
          </div>
        </div>

        <div class="precios-article__body">
          <p class="precios-article__meta">
            {{
              [article.variant, preciosUnitLabel(article.unitRaw), category]
                .filter(Boolean)
                .join(' · ')
            }}
          </p>
          <FactsGrid :facts="facts" />
          <p v-if="perUnit" class="precios-article__note">
            La mediana equivale a <strong>{{ perUnit }}</strong
            >, para comparar envases distintos.
          </p>
          <slot />
          <p class="precios-article__note">
            Precios declarados por los comercios al SIPC (MEF)<template v-if="dayLabel">
              en la lectura del {{ dayLabel }}</template
            >. Foto: catálogo del SIPC.
          </p>
        </div>
      </VCardText>
      <VCardActions class="cu-actions">
        <VBtn
          color="primary"
          variant="flat"
          append-icon="mdi-arrow-right"
          class="cu-cta-btn"
          :to="localePath(`/precio/${preciosSlug(article.name)}`)"
          @click="open = false"
        >
          Ver el precio local por local
        </VBtn>
      </VCardActions>
    </VCard>
  </VDialog>

  <DirectoryPhotoViewer
    v-if="photoSrc"
    v-model:open="viewerOpen"
    v-model:index="viewerIndex"
    :pictures="[photoSrc]"
    :credits="['Foto: catálogo del SIPC (precios.uy)']"
    :title="article?.name ?? ''"
    :download-name="preciosSlug(article?.name ?? 'articulo')"
    :downloadable="false"
  />
</template>

<script setup lang="ts">
import { preciosSlug, preciosUnitLabel, type PreciosArticleRow } from '~/utils/preciosCatalog'
import { PRECIOS_PHOTO_SIZE, preciosPhotoSrc } from '~/utils/preciosStores'
import { preciosDayLabel } from '~/utils/preciosSummary'
import { preciosCategory, preciosCategoryLabel, preciosMedianPerUnit } from '~/utils/preciosTable'

const props = withDefaults(
  defineProps<{
    article: PreciosArticleRow | null
    /** El día de la lectura, ISO. */
    day?: string | null
  }>(),
  { day: null }
)
const open = defineModel<boolean>('open', { default: false })
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const localePath = useLocalePath()
const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)

const photoSrc = computed(() => preciosPhotoSrc(props.article?.image))
const photoFailed = ref(false)
const viewerOpen = ref(false)
const viewerIndex = ref(0)
watch(
  () => props.article?.articleId,
  () => {
    photoFailed.value = false
    viewerOpen.value = false
  }
)

const money = (value?: number | null): string =>
  value === undefined || value === null
    ? '—'
    : `$ ${value.toLocaleString('es-UY', { maximumFractionDigits: 2 })}`

const category = computed(() =>
  props.article ? preciosCategoryLabel(preciosCategory(props.article)) : ''
)
const perUnit = computed(() => {
  const value = props.article ? preciosMedianPerUnit(props.article) : null
  return value ? `${money(value.value)} por ${value.label}` : ''
})
const dayLabel = computed(() => preciosDayLabel(props.day))

const facts = computed(() => {
  const row = props.article
  if (!row) return []
  return [
    { label: 'Más barato del país', value: money(row.min) },
    { label: 'Mediana', value: money(row.p50) },
    { label: 'Más caro del país', value: money(row.max) },
    { label: 'Locales que lo declaran', value: row.n ? String(row.n) : '—' },
  ]
})
</script>

<style scoped>
.precios-article {
  display: grid;
  grid-template-columns: minmax(0, 220px) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}
.precios-article__photo {
  position: relative;
  display: grid;
  place-items: center;
  inline-size: 100%;
  aspect-ratio: 1;
  padding: 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: #fff;
  cursor: zoom-in;
}
.precios-article__photo :deep(.v-btn__content) {
  inline-size: 100%;
  block-size: 100%;
}
.precios-article__photo img {
  inline-size: 100%;
  block-size: 100%;
  object-fit: contain;
}
.precios-article__zoom {
  position: absolute;
  inset-block-end: 8px;
  inset-inline-end: 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
}
.precios-article__photo--empty {
  gap: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8rem;
  text-align: center;
  cursor: default;
}
.precios-article__body {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.precios-article__body p {
  margin: 0;
}
.precios-article__meta {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
}
.precios-article__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8rem;
  line-height: 1.45;
}
@media (max-width: 599px) {
  .precios-article {
    grid-template-columns: minmax(0, 1fr);
  }
  .precios-article__media {
    justify-self: center;
    inline-size: min(260px, 100%);
  }
}
</style>
