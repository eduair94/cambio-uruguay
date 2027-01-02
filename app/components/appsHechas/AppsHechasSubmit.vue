<!-- La invitación a mandar una app o un juego, con el mismo formulario de /publicar-app-uruguaya. -->
<template>
  <section id="manda-tu-app" class="ah-submit" aria-labelledby="ah-manda-title">
    <h2 id="ah-manda-title" class="cu-section-title">{{ title }}</h2>
    <p class="cu-links ah-submit__intro">
      Lo revisamos en su web o en su ficha de tienda y, si encaja, lo sumamos con lo que dice el
      propio proyecto. No se cobra nada por aparecer. Mirá
      <NuxtLink :to="localePath(PUBLISH_APP_PATH)">qué entra y qué pasa después</NuxtLink>. Si
      todavía buscás una idea, mirá
      <NuxtLink :to="localePath('/nichos-de-apps-uruguay')">qué app falta en Uruguay</NuxtLink>.
    </p>
    <AppsHechasForm class="ah-submit__form" />
  </section>
</template>

<script setup lang="ts">
import { PUBLISH_APP_PATH } from '~/utils/publishApp'

defineProps<{ title: string }>()
const localePath = useLocalePath()
</script>

<style scoped>
.ah-submit {
  scroll-margin-top: var(--cu-anchor-offset);
}
.ah-submit__intro {
  margin-block: var(--cu-space-3) 0;
  line-height: 1.6;
}
.ah-submit__form {
  margin-top: var(--cu-space-4);
}
</style>
