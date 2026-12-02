<template>
  <!--
    El enlace visible a un feed RSS público (utils/publicFeeds.ts). `rel="alternate"` y el `type`
    son los mismos que el autodescubrimiento del <head>: una extensión de RSS lo reconoce igual.
  -->
  <VBtn
    :href="feed.path"
    rel="alternate"
    type="application/rss+xml"
    size="small"
    variant="text"
    prepend-icon="mdi-rss"
    :title="`Feed RSS: ${feed.title}`"
    :data-cta="`rss_${feed.id}`"
  >
    Seguir por RSS
  </VBtn>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { feedById, type PublicFeedId } from '~/utils/publicFeeds'

const props = defineProps<{ id: PublicFeedId }>()
const feed = computed(() => feedById(props.id))
</script>
