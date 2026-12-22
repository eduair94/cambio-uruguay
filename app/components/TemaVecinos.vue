<template>
  <nav
    v-if="grupos.length"
    class="tema-vecinos cu-tail-block"
    :class="{ 'tema-vecinos--dos': dos }"
    :aria-label="t('temaVecinos.aria')"
    data-testid="tema-vecinos"
    data-link-area="topic_neighbours"
    @click="onSpaClick"
  >
    <section
      v-for="grupo in grupos"
      :key="grupo.hub.slug"
      class="tema-vecinos__grupo"
      :aria-labelledby="`tema-vecinos-${grupo.hub.slug}`"
    >
      <h2 :id="`tema-vecinos-${grupo.hub.slug}`" class="tema-vecinos__title cu-block-title">
        {{ t('temaVecinos.titulo', { tema: grupo.hub.title }) }}
      </h2>

      <div>
        <!-- El resto del tema va plegado: en el HTML (lo lee un buscador y el vínculo sigue siendo
             recíproco), pero sin ocupar dos pantallas en un celular — con todas abiertas, una página
             en dos temas medía 1.629 px a 390 de ancho. -->
        <LinkRows
          v-if="grupo.rows.length"
          :items="grupo.rows"
          :visible="grupo.visible"
          :more-label="t('temaVecinos.verMas', { n: grupo.rows.length - grupo.visible })"
          :stack="dos"
          @pick="trackClick($event.to)"
        />

        <div class="tema-vecinos__foot">
          <div v-if="grupo.terms.length" class="tema-vecinos__terms">
            <p :id="`tema-terminos-${grupo.hub.slug}`" class="tema-vecinos__terms-label">
              {{ t('temaVecinos.terminos') }}
            </p>
            <ul
              class="tema-vecinos__terms-list cu-list-reset"
              :aria-labelledby="`tema-terminos-${grupo.hub.slug}`"
            >
              <li v-for="term in grupo.terms" :key="term.slug">
                <a
                  :href="localePath(`/glosario/${term.slug}`)"
                  class="tema-vecinos__term"
                  @click="trackClick(`/glosario/${term.slug}`)"
                  >{{ term.term }}</a
                >
              </li>
            </ul>
          </div>

          <a
            :href="localePath(`/temas/${grupo.hub.slug}`)"
            class="tema-vecinos__all cu-link"
            @click="trackClick(`/temas/${grupo.hub.slug}`)"
          >
            {{ t('temaVecinos.verTema', { tema: grupo.hub.title }) }}
          </a>
        </div>
      </div>
    </section>
  </nav>
</template>

<script setup lang="ts">
// "Más sobre este tema": el tema de la página, las demás páginas del tema y sus términos del
// glosario. Vive en el layout, debajo del bloque directorio↔análisis y arriba de "Seguí leyendo",
// así lo lleva toda página que pertenezca a un tema sin que nadie lo pegue a mano. La pertenencia
// sale de `utils/guideHubs.ts` y la lógica es pura, en `utils/temaVecinos.ts`.
//
// Server-rendered a propósito (sin <ClientOnly>): los enlaces tienen que estar en el HTML que lee un
// buscador. No repite lo que ya mostró el bloque de directorios.
import { createSpaLinkHandler } from '~/utils/spaLinks'
import { rutasDeLaFamilia } from '~/utils/familiaNav'
import type { LinkRow } from '~/utils/linkRows'
import { isExtraLocale } from '~/utils/locales'
import { temaVecinosParaRuta } from '~/utils/temaVecinos'

/** Páginas visibles por tema, en el orden del tema; las demás quedan en un plegable (eager: van en el HTML). */
const VISIBLE = 6

const route = useRoute()
const localePath = useLocalePath()
// Plain anchors and one delegated click handler instead of NuxtLink (two component instances per
// link, hydrated on every page this block appears on): see utils/spaLinks.ts.
const onSpaClick = createSpaLinkHandler(path => navigateTo(path))
const { t, locale } = useI18n()
const track = useTrack()

// Sin lo que ya enlazan la barra "En esta sección" (arriba) y el bloque directorio ↔ análisis.
// Nada en los idiomas traducidos por máquina (utils/locales.ts): el nombre del tema y sus
// páginas son castellano (`guideHubs.ts`), y sería el único texto en español de la página.
const grupos = computed(() =>
  isExtraLocale(locale.value)
    ? []
    : temaVecinosParaRuta(route.path, rutasDeLaFamilia(route.path)).map(grupo => ({
        ...grupo,
        // Un pliegue que esconde una sola fila ocupa lo mismo que la fila.
        visible: grupo.links.length === VISIBLE + 1 ? VISIBLE + 1 : VISIBLE,
        rows: grupo.links.map((link): LinkRow => ({
          to: link.to,
          href: localePath(link.to),
          label: link.labelKey ? t(link.labelKey) : link.label,
        })),
      }))
)

// Dos temas van en dos columnas, y ahí cada lista es de una fila por renglón.
const dos = computed(() => grupos.value.length > 1)

function trackClick(destination: string) {
  track('related_click', {
    content_path: route.path,
    destination_path: localePath(destination),
    placement: 'topic_neighbours',
  })
}
</script>

<style scoped>
.tema-vecinos {
  display: grid;
  gap: 40px 24px;
}
/* Una página en dos temas: dos listas parejas, una al lado de la otra. Los títulos
   comparten renglón (subgrid), así las dos listas arrancan a la misma altura aunque un título ocupe
   dos; desplegar una no mueve la otra. */
@media (min-width: 960px) {
  .tema-vecinos--dos {
    grid-template: auto 1fr / repeat(2, minmax(0, 1fr));
    row-gap: 0;
  }
  .tema-vecinos--dos > .tema-vecinos__grupo {
    display: grid;
    grid-row: 1 / -1;
    grid-template-rows: subgrid;
  }
  .tema-vecinos--dos .tema-vecinos__title {
    align-self: end;
  }
}
.tema-vecinos__title {
  margin-bottom: 12px;
  text-wrap: balance;
}
.tema-vecinos__foot {
  padding-top: 16px;
}
.tema-vecinos__terms-label {
  margin-bottom: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.5;
}
/* Los términos son un complemento: texto corrido en renglones, sin marco, y con aire entre uno y otro
   en lugar de comas. */
.tema-vecinos__terms {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 20px;
}
/* El rótulo es el primero del renglón, no un renglón aparte. */
.tema-vecinos__terms-list {
  display: contents;
}
.tema-vecinos__term {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  color: rgb(var(--v-theme-link));
  font-size: 0.875rem;
  line-height: 1.4;
}
.tema-vecinos__all {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-top: 4px;
  font-size: 0.875rem;
}
</style>
