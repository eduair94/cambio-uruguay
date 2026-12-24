<!--
  Cuándo se publicó un aviso, con su antigüedad: «hace 11 semanas · 5 oct 2026»
  (utils/publishedAgo.ts). La antigüedad se escribe al montar: depende de la hora, y una página
  servida desde la caché la diría distinta que el navegador. En el HTML del servidor va la fecha.

  Uso: <PublishedText :at="aviso.publishedAt" />
-->
<template>
  <span>{{ text }}</span>
</template>

<script setup lang="ts">
import { publishedDay, publishedText } from '~/utils/publishedAgo'

const props = defineProps<{ at: string }>()
const { locale } = useI18n()
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})
const text = computed(
  () =>
    (mounted.value ? publishedText(props.at, locale.value) : null) ??
    publishedDay(props.at, locale.value)
)
</script>
