<template>
  <nav
    v-if="bloque"
    class="directorio-analisis cu-tail-block"
    :aria-labelledby="headingId"
    :data-rol="bloque.rol"
    data-testid="directorio-analisis"
    @click="onSpaClick"
  >
    <h2 :id="headingId" class="cu-block-title mb-1">
      {{
        t(
          bloque.rol === 'directorio'
            ? 'directorioAnalisis.tituloDirectorio'
            : 'directorioAnalisis.tituloAnalisis'
        )
      }}
    </h2>
    <p class="cu-tail-lead mb-4">{{ lead }}</p>

    <LinkRows :items="rows" @pick="trackClick($event.to)" />

    <a :href="localePath(DIRECTORIOS_HUB.path)" class="directorio-analisis__all cu-link">
      {{ t('directorioAnalisis.todos') }}
    </a>
  </nav>
</template>

<script setup lang="ts">
// El vínculo entre un directorio y sus análisis, en los dos sentidos. Vive en el layout, arriba de
// "Seguí leyendo", por la misma razón que ese bloque: así lo llevan todas las páginas del registro
// sin que nadie tenga que acordarse de pegarlo, y una página de análisis nueva se vincula con una
// línea en `utils/directorios.ts`. La lógica es pura y está en `utils/directorioAnalisis.ts`.
//
// Server-rendered a propósito (sin <ClientOnly>): los enlaces tienen que estar en el HTML que lee
// un buscador, que es la mitad del motivo de vincular.
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { directorioAnalisisVisible } from '~/utils/familiaNav'
import type { LinkRow } from '~/utils/linkRows'

const route = useRoute()
const localePath = useLocalePath()
// Plain anchors and one delegated click handler instead of NuxtLink (two component instances per
// link, hydrated on every page this block appears on): see utils/spaLinks.ts.
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const { t } = useI18n()
const track = useTrack()

const headingId = 'directorio-analisis-title'
// Sin lo que ya enlaza la barra "En esta sección": en una página de una familia este bloque era la
// barra entera repetida al pie, así que ahí queda vacío y no se dibuja. Sigue en los análisis que no
// son de una sola familia (CyberLunes), que no tienen barra.
const bloque = computed(() => directorioAnalisisVisible(route.path))

const rows = computed<LinkRow[]>(() => {
  const current = bloque.value
  if (!current) return []
  return current.links.map(link => ({
    to: link.to,
    href: localePath(link.to),
    label: t(link.labelKey),
    icon: link.icon,
    // Sólo cuando la lista mezcla directorio y análisis: en un directorio todo es análisis y el
    // título ya lo dice.
    meta:
      current.rol === 'analisis'
        ? t(
            link.kind === 'directorio'
              ? 'directorioAnalisis.directorio'
              : 'directorioAnalisis.analisis'
          )
        : undefined,
  }))
})

const lead = computed(() => {
  const current = bloque.value
  if (!current) return ''
  if (current.rol === 'directorio') return t('directorioAnalisis.leadDirectorio')
  return t(
    current.directorios > 1
      ? 'directorioAnalisis.leadAnalisisVarios'
      : 'directorioAnalisis.leadAnalisis'
  )
})

function trackClick(destination: string) {
  track('related_click', {
    content_path: route.path,
    destination_path: localePath(destination),
    placement: 'directory_analysis',
  })
}
</script>

<style scoped>
.directorio-analisis__all {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-top: 4px;
  font-size: 0.875rem;
}
</style>
