<!-- One article of /actualidad: data from the API, drawn by `NotaArticle` on the site's page frame. -->
<template>
  <ActualidadNotaArticle v-if="nota" :nota="nota" />
</template>

<script setup lang="ts">
import type { Nota } from '~/utils/actualidad'

const slug = String(useRoute().params.slug ?? '')
const { data: nota, error } = await useFetch<Nota>(`/api/actualidad/${slug}`)

// The status has to reach the server's response: a withdrawn article is gone (410), an unknown one
// is a 404 and a database that does not answer is a 503, which Google retries.
if (error.value || !nota.value) {
  const statusCode = error.value?.statusCode ?? 404
  const event = useRequestEvent()
  if (event) setResponseStatus(event, statusCode)
  throw createError({
    statusCode,
    statusMessage: error.value?.statusMessage || 'No existe esa nota',
    fatal: true,
  })
}
</script>
