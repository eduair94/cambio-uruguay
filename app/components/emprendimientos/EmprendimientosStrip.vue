<!--
Una tira de destacados de la primera página: grilla de a dos en el teléfono (hasta el 3/12/2026 se
deslizaba de costado y los nombres se cortaban: «Encu…», «Tota…»). En el teléfono arranca con cuatro
cuentas; las demás están en el HTML y se abren con el botón.
-->
<template>
  <section class="emp-strip" :aria-labelledby="titleId">
    <h2 :id="titleId" class="emp-strip__title">
      <VIcon size="22" aria-hidden="true">{{ icon }}</VIcon>
      {{ title }}
    </h2>
    <p class="emp-strip__intro">{{ intro }}</p>
    <div ref="grid" class="emp-strip__grid" :class="{ 'emp-strip__grid--folded': folded }">
      <EmprendimientosCard
        v-for="item in items"
        :key="item.handle"
        :item="item"
        :now="now"
        compact
      />
    </div>
    <VBtn
      v-if="folded"
      class="emp-strip__more"
      variant="tonal"
      color="primary"
      size="large"
      @click="showAll"
    >
      Ver las {{ items.length }} cuentas
    </VBtn>
  </section>
</template>

<script setup lang="ts">
import type { EmprendimientoCard } from '~/utils/emprendimientos'

const props = defineProps<{
  titleId: string
  title: string
  icon: string
  intro: string
  items: EmprendimientoCard[]
  now: number
}>()

/** Igual que el `nth-child(n + 5)` de abajo: el plegado es CSS, así el servidor manda todo. */
const PHONE_ITEMS = 4
const opened = ref(false)
const folded = computed(() => !opened.value && props.items.length > PHONE_ITEMS)
// El botón se va al tocarlo: el foco pasa a la primera cuenta que apareció, así el teclado y el
// lector de pantalla siguen ahí y no vuelven al principio de la página.
const grid = ref<HTMLElement | null>(null)
async function showAll() {
  opened.value = true
  await nextTick()
  grid.value?.children[PHONE_ITEMS]?.querySelector<HTMLElement>('.emp-card__link')?.focus()
}
</script>

<style scoped>
.emp-strip {
  display: grid;
  gap: 8px;
}
@layer vuetify-overrides.cu-reset {
  :where(.emp-strip) :where(h2, p) {
    margin: 0;
  }
}
.emp-strip__title {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 700;
  line-height: 1.2;
}
.emp-strip__intro {
  max-width: 72ch;
  color: rgba(var(--v-theme-on-surface), 0.76);
  font-size: 0.95rem;
}
.emp-strip__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 4px;
}
@media (max-width: 599px) {
  .emp-strip__grid--folded > :nth-child(n + 5) {
    display: none;
  }
}
@media (min-width: 600px) {
  .emp-strip__grid {
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  }
  .emp-strip__more {
    display: none;
  }
}
</style>
