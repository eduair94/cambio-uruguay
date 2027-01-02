<!--
  A land advert without leaving the list (docs/app/MODO_REPASO.md), on the quick view every directory
  shares. What it says came with the list (utils/landQuickView.ts); only the gallery is asked for, with
  the request and the memory of the photo viewer (composables/usePropertyGalleries.ts).

  Downloaded the first time somebody opens it (LazyLandQuickView).
-->
<template>
  <DirectoryReviewQuickView :review="review" :model="model" :offset="offset" :start-photo="photo">
    <template #default="{ item }">
      <DirectoryAdvertFacts :facts="item.advert" :hidden="LAND_ADVERT_LISTED" />
      <section class="land-where" aria-label="Dónde queda">
        <h3 class="land-where__title">Dónde queda</h3>
        <LandLocation :key="item.key" :land="item" compact />
      </section>
    </template>
  </DirectoryReviewQuickView>
</template>

<script setup lang="ts">
import type { DirectoryReview } from '~/composables/useDirectoryReview'
import { LAND_ADVERT_LISTED, landPath, type LandCard } from '~/utils/land'
import { landPhotoRefs, landQuickView } from '~/utils/landQuickView'

const props = defineProps<{
  review: DirectoryReview<LandCard>
  /** How many adverts there are before the first one loaded (earlier pages). */
  offset: number
  /** The photo of the card that was touched. */
  photo: number
}>()
const localePath = useLocalePath()
const { load, cached, real } = usePropertyGalleries()

const source = (land: LandCard) => ({ kind: 'land' as const, key: land.key })
watch(
  () => props.review.currentItem.value,
  land => {
    // Without the gallery the cover of the list stays: the quick view is still useful.
    if (land) void load(source(land))
  },
  { immediate: true }
)

function model(land: LandCard) {
  const cover = landPhotoRefs(land)
  const gallery = cached(source(land))
  return landQuickView(land, {
    // The gallery of the advert starts with the same cover: it only adds photos.
    photos: real(gallery && gallery.length >= cover.length ? gallery : cover),
    detailTo: localePath(landPath(land.key)),
  })
}
</script>

<style scoped>
.land-where {
  display: grid;
  gap: var(--cu-space-2);
}
.land-where__title {
  margin: 0;
  font-size: var(--cu-font-list);
  font-weight: 700;
}
</style>
