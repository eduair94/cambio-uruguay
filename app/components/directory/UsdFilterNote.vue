<!--
  Por qué el filtro de precio va en dólares, arriba de una lista con avisos en las dos monedas (motos,
  computadoras, cortadoras). En el teléfono no va: el campo del panel ya dice «US$» y eran tres
  renglones antes del primer aviso. La ranura es la aclaración del orden elegido, y ésa se
  ve siempre.
-->
<template>
  <p class="usd-note">
    <span class="usd-note__why"
      >El filtro de precio va en dólares: es la única escala en la que un aviso en pesos y uno en
      dólares se pueden comparar. Cada aviso se muestra en su propia moneda.
    </span>
    <span class="usd-note__order"><slot /></span>
  </p>
</template>

<style scoped>
.usd-note {
  max-width: 72ch;
  margin: 0 0 12px;
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
@media (max-width: 959px) {
  .usd-note:has(> .usd-note__order:empty),
  .usd-note__why {
    display: none;
  }
}
</style>
