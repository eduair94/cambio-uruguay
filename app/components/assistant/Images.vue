<!--
  The pictures of a question already asked. Their bytes may be in this visit, on the disk or in the
  account (`load`), or nowhere any more: then the place says so, instead of a broken image.
-->
<template>
  <ul class="images cu-list-reset">
    <li v-for="(image, index) in images" :key="image.id">
      <button
        v-if="shown[image.id]"
        type="button"
        class="images__open"
        :aria-label="t('open', { n: index + 1 })"
        @click="view(image.id)"
      >
        <img
          :src="shown[image.id]!"
          :alt="t('alt', { n: index + 1 })"
          :width="image.width"
          :height="image.height"
          class="images__image"
          data-testid="assistant-image"
        />
      </button>
      <span v-else class="images__gone">
        <VIcon icon="mdi-image-off-outline" size="20" />
        <span v-if="shown[image.id] === null">{{ t('gone') }}</span>
      </span>
    </li>
  </ul>
  <MediaPhotoViewer
    v-if="photos.length"
    v-model="viewing"
    :photos="photos"
    :title="t('title')"
    :start-index="start"
  >
    <!-- The visitor's own: there is no source to credit. -->
    <template #credit="{ photo }">{{ photo.alt }}</template>
  </MediaPhotoViewer>
</template>

<script setup lang="ts">
import type { ChatImage } from '~/utils/assistantChats'

const props = defineProps<{
  images: ChatImage[]
  load: (id: string) => Promise<string | null>
}>()

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Imágenes que mandaste',
      alt: 'Imagen {n} que mandaste',
      open: 'Ver la imagen {n} en grande',
      gone: 'Esta imagen ya no está guardada',
    },
    en: {
      title: 'Pictures you sent',
      alt: 'Picture {n} you sent',
      open: 'See picture {n} larger',
      gone: 'This picture is no longer saved',
    },
    pt: {
      title: 'Imagens que você enviou',
      alt: 'Imagem {n} que você enviou',
      open: 'Ver a imagem {n} maior',
      gone: 'Esta imagem não está mais salva',
    },
  },
})

/** Its bytes; null when nobody has them, nothing while they are on their way. */
const shown = reactive<Record<string, string | null>>({})
watch(
  () => props.images,
  images => {
    for (const { id } of images)
      if (!shown[id])
        props.load(id).then(
          data => (shown[id] = data),
          () => (shown[id] = null)
        )
  },
  { immediate: true }
)

const photos = computed(() =>
  props.images.flatMap(({ id }, index) => {
    const url = shown[id]
    return url ? [{ id, url, alt: t('alt', { n: index + 1 }), sourceName: '', sourceUrl: '' }] : []
  })
)
const viewing = ref(false)
const start = ref(0)
function view(id: string) {
  start.value = photos.value.findIndex(photo => photo.id === id)
  viewing.value = true
}
</script>

<style scoped>
.images {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  max-width: 85%;
}
.images__open {
  display: block;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: none;
  cursor: zoom-in;
}
.images__image {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: 180px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
.images__gone {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 8px 16px;
  border: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.76);
}
</style>
