<template>
  <!-- A page whose data did not arrive. It never prints the error itself: that text is ours, in
       English, with the address of the API («[GET] "https://…": 503 Service Unavailable»), and the
       only thing the reader can do about it is ask again. tests/unit/loadErrorOnly.test.ts. -->
  <VAlert type="error" variant="tonal" prominent data-testid="load-error">
    <p class="font-weight-bold mb-2">{{ $t('errorCargarDatos') }}</p>
    <VBtn variant="outlined" prepend-icon="mdi-refresh" @click="emit('retry')">
      {{ $t('reintentar') }}
    </VBtn>
  </VAlert>
</template>

<script setup lang="ts">
const emit = defineEmits<{ retry: [] }>()
</script>
