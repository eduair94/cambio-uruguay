<!-- The searches behind an answer, each with its address: to open it, copy it or send it to someone. -->
<template>
  <section class="searches" :aria-label="title" data-testid="assistant-searches">
    <h3 class="searches-title">
      <VIcon icon="mdi-link-variant" size="18" aria-hidden="true" />
      {{ title }}
    </h3>
    <RowList stack>
      <RowItem v-for="item in block.items" :key="item.url" class="search">
        <a
          :href="item.url"
          target="_blank"
          rel="noopener"
          class="cu-link search-link"
          data-link-area="assistant_searches"
          >{{ item.label }}</a
        >
        <template #subtitle>
          <span v-if="item.total !== undefined" class="search-total">
            {{ int.format(item.total) }} {{ item.total === 1 ? 'resultado' : 'resultados' }}
          </span>
          <span v-for="filter in item.filters" :key="filter" class="search-filter">{{
            filter
          }}</span>
          <span v-if="item.partial" class="search-note">
            El enlace abre el directorio: algunos filtros se eligen ahí.
          </span>
        </template>
        <template #append>
          <VBtn
            :icon="copied === item.url ? 'mdi-check' : 'mdi-content-copy'"
            variant="text"
            size="small"
            :aria-label="copied === item.url ? 'Enlace copiado' : 'Copiar el enlace'"
            :title="copied === item.url ? 'Enlace copiado' : 'Copiar el enlace'"
            @click="copy(item.url)"
          />
          <ShareButtons
            :url="item.url"
            :text="[item.label, ...item.filters].join(' · ')"
            :label="false"
            variant="text"
            color="link"
            placement="assistant_search"
          />
        </template>
      </RowItem>
    </RowList>
    <p v-if="failed" class="search-note" role="status">
      No se pudo copiar. Abrí la búsqueda y copiá la dirección del navegador.
    </p>
  </section>
</template>

<script setup lang="ts">
import type { SearchesBlock } from '~/utils/chatResults'

const props = defineProps<{ block: SearchesBlock }>()
const title = computed(() =>
  props.block.items.length === 1 ? 'El enlace de esta búsqueda' : 'Los enlaces de estas búsquedas'
)
const int = new Intl.NumberFormat('es-UY')

const copied = ref('')
const failed = ref(false)
async function copy(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    failed.value = false
    copied.value = url
    setTimeout(() => {
      if (copied.value === url) copied.value = ''
    }, 2000)
  } catch {
    failed.value = true
  }
}
</script>

<style scoped>
.searches {
  min-width: 0;
}
.searches-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
  font-size: 1rem;
  font-weight: 700;
}
.searches-title :deep(.v-icon) {
  color: rgb(var(--v-theme-link));
}
.search-total + .search-filter::before,
.search-filter + .search-filter::before {
  content: ' · ';
}
.search-note {
  display: block;
  margin: 4px 0 0;
  font-size: 0.8rem;
}
</style>
