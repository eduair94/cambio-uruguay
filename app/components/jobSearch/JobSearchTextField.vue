<!-- The search box of the job lists. -->
<template>
  <VTextField
    v-model="search"
    label="Buscar"
    prepend-inner-icon="mdi-magnify"
    variant="outlined"
    density="comfortable"
    clearable
    persistent-placeholder
    hide-details
    @click:clear="search = ''"
  />
</template>

<script setup lang="ts">
const search = defineModel<string>({ default: '' })
</script>
