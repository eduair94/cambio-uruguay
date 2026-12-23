<!-- La invitación a mandar una app o un juego, con el buzón que el sitio ya tiene. -->
<template>
  <section id="manda-tu-app" class="ah-submit" aria-labelledby="ah-manda-title">
    <h2 id="ah-manda-title" class="cu-section-title">{{ title }}</h2>
    <p class="cu-measure ah-submit__intro">
      Escribinos el nombre, el enlace a su web o a su ficha de tienda y qué hace en una frase. Lo
      revisamos ahí y, si encaja, lo sumamos con lo que dice el propio proyecto; no se cobra nada
      por aparecer.
    </p>
    <SurfaceCard class="ah-submit__form">
      <FeedbackForm embedded lock-kind initial-kind="suggestion" anchor-id="enviar-app" />
    </SurfaceCard>
    <p class="cu-measure cu-links ah-submit__intro">
      ¿Preferís otro canal? Está el
      <NuxtLink :to="`${localePath('/contacto')}#sugerencias`">buzón de contacto</NuxtLink>.
    </p>
  </section>
</template>

<script setup lang="ts">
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
  max-width: 720px;
  margin-top: var(--cu-space-4);
}
</style>
