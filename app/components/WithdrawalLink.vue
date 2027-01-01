<!--
  «Botón de arrepentimiento»: the link that Ley 17.250 art. 16 (Ley 20.531 art. 108, in force on
  1 January 2027) asks of whoever sells online, «en forma visible, en un lugar destacado y en el
  primer acceso». The layout draws it once, under the logo of the site bar, so every page has it on
  its first screen, in the server's HTML and without moving anything. /pizarra has no site bar and
  draws it in its own header.

  The name is the law's: the same words in every language, never translated. The tooltip is.
  A row under the bar would cost a phone 44 px that rentals-filter-experience.spec.ts does not give.
-->
<template>
  <NuxtLink
    :to="localePath(WITHDRAWAL_PATH)"
    class="withdrawal-link"
    title="Solicitar la devolución de una compra hecha en este sitio"
    data-cta="withdrawal_header"
  >
    <span lang="es" dir="ltr" translate="no">{{ WITHDRAWAL_LABEL }}</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

const localePath = useLocalePath()
</script>

<style scoped>
.withdrawal-link {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  border: 1px solid currentcolor;
  border-radius: 8px;
  color: inherit;
  /* The bar has a fixed height: with the text at 200 % it grows up to here. */
  font-size: min(0.75rem, 18px);
  font-weight: 600;
  line-height: 1.1;
  text-decoration: none;
  white-space: nowrap;
}

.withdrawal-link:hover,
.withdrawal-link:focus-visible {
  background-color: rgba(var(--v-theme-on-surface), 0.08);
}

.withdrawal-link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

/* On a phone it reads in two lines, as wide as the longer word: the logo's width. */
@media (max-width: 599.98px) {
  .withdrawal-link {
    width: min-content;
    padding: 1px 6px;
    /* 12 px at 320 px: bigger, it pushes the account button off the screen. */
    font-size: min(0.75rem, 3.75vw);
    white-space: normal;
  }
}

/* With «Quitar anuncios» in the bar there are 104 px from the logo to the buttons at 360 px. */
@media (max-width: 419.98px) {
  .app-bar:has(.ad-free-header-btn) .withdrawal-link {
    padding-inline: 0;
    border-color: transparent;
    color: rgb(var(--v-theme-link));
  }
}
</style>
