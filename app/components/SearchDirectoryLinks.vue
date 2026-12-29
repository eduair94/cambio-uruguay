<template>
  <ul
    v-if="links.length"
    class="search-directory-links cu-list-reset"
    :class="`search-directory-links--${variant}`"
  >
    <li v-for="link in links" :key="link.id">
      <NuxtLink
        :to="localePath(link.path) + link.search"
        class="search-directory-links__link"
        data-cta="search-directory"
        @click="emit('navigate', link)"
      >
        <VIcon size="small">mdi-magnify</VIcon>
        <span>
          <b v-if="link.kind !== 'browse'" class="notranslate">{{ link.brandLabel ?? link.q }}</b>
          {{ $t(LABELS[link.id]) }}
        </span>
        <VIcon size="small" class="search-directory-links__arrow">mdi-arrow-right</VIcon>
      </NuxtLink>
    </li>
  </ul>
</template>

<script setup lang="ts">
import {
  directorySearchLinks,
  type DirectoryId,
  type DirectoryLink,
} from '~/utils/searchDirectories'

const props = withDefaults(
  defineProps<{
    /** What was searched. */
    q: string
    /** The route the search was opened on: a dead end on a car page belongs to the car directory. */
    fromPath?: string
    variant?: 'palette' | 'page'
  }>(),
  { fromPath: undefined, variant: 'palette' }
)

const emit = defineEmits<{ navigate: [link: DirectoryLink] }>()

const localePath = useLocalePath()

/** Each directory by the name the menu gives it. */
const LABELS: Readonly<Record<DirectoryId, string>> = {
  autos: 'nav.usedCars',
  motos: 'nav.motosUsadas',
  celulares: 'nav.celulares',
  consolas: 'nav.consolas',
  tablets: 'nav.tablets',
  monitores: 'nav.monitores',
  relojes: 'nav.smartwatches',
  lectores: 'nav.lectoresLibros',
  proyectores: 'nav.proyectores',
  cuatriciclos: 'nav.cuatriciclos',
  computadoras: 'nav.computadorasUsadas',
  alquileres: 'nav.alquileres',
  ventas: 'nav.propertySales',
  terrenos: 'nav.landForSale',
  equipar: 'nav.equiparProductos',
  movilidad: 'nav.monopatines',
  bicicletas: 'nav.bicicletasElectricas',
  cortadoras: 'nav.cortadorasCesped',
  solar: 'nav.panelesSolaresEquipos',
  repuestos: 'nav.repuestosAutos',
  super: 'nav.preciosSupermercado',
}

// Pure and deterministic, so /buscar renders the same links on the server and the client.
const links = computed(() => directorySearchLinks(props.q, props.fromPath))
</script>

<style scoped lang="scss">
.search-directory-links {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.search-directory-links__link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  // The theme's link token clears AA in both modes; `info` (teal #00897b) is 4.3:1 on white.
  color: rgb(var(--v-theme-link));
  font-size: var(--cu-font-list);
  text-decoration: none;
  overflow-wrap: anywhere;

  b {
    margin-right: 4px;
    font-weight: 700;
  }

  &:hover {
    text-decoration: var(--cu-link-hover, underline);
  }
}

.search-directory-links__arrow {
  opacity: 0.7;
}

.search-directory-links--palette {
  align-items: center;
  margin-bottom: 4px;

  .search-directory-links__link {
    justify-content: center;
    padding: 4px 12px;
  }
}

.search-directory-links--page {
  align-items: center;
  margin-bottom: 16px;

  .search-directory-links__link {
    font-size: 1rem;
    padding: 4px 0;
  }
}
</style>
