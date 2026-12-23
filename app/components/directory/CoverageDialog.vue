<!--
  «Fuentes y cobertura» de un directorio, como popup: de qué portales sale lo que se ve, cuántos
  avisos aporta cada uno y cuándo se leyó.

  Por qué popup y no el enlace a la sección del pie: con «cargar más al bajar» esa sección queda
  debajo de una lista que crece mientras la página se desliza hacia ella. Medido el 7/12/2026 en
  /venta-viviendas-uruguay: después del toque la sección estaba a 6.700 px y bajando, con 21
  tarjetas nuevas cargadas, y nunca se llegó a leer.

  La sección del pie sigue existiendo (para quien llega al final y para los buscadores). El enlace
  que abre esto conserva su `href="#<anchor>"`, y quien llega desde otra página con ese ancla en la
  URL ve el popup abierto.

    <a href="#sales-coverage" aria-haspopup="dialog" @click.prevent="coverageOpen = true">…</a>
    <DirectoryCoverageDialog v-model:open="coverageOpen" anchor="sales-coverage" … />
-->
<template>
  <VDialog
    :model-value="open"
    max-width="560"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="coverage-dialog"
    @update:model-value="value => value !== open && (open = value)"
    @after-enter="header?.focus({ preventScroll: true })"
    @after-leave="restoreFocus"
  >
    <VCard>
      <DialogHeader
        ref="header"
        :title="title"
        :title-id="titleId"
        icon="mdi-database-search-outline"
        :close-label="closeLabel"
        @close="open = false"
      />
      <VCardText class="coverage-dialog">
        <p class="coverage-dialog__lead">{{ lead }}</p>
        <StatTile
          v-if="total"
          class="coverage-dialog__total"
          :label="totalLabel"
          :value="total"
          :note="totalNote"
          data-testid="coverage-dialog-total"
        />
        <p v-else-if="unavailable" class="cu-note">{{ unavailable }}</p>
        <ul v-if="sources.length" class="coverage-dialog__sources cu-list-reset">
          <li
            v-for="source in sources"
            :key="source.id"
            class="coverage-dialog__source"
            :data-testid="`coverage-dialog-source-${source.id}`"
          >
            <div class="coverage-dialog__row">
              <strong class="coverage-dialog__name" translate="no">{{ source.name }}</strong>
              <span v-if="source.count" class="coverage-dialog__count cu-num">{{
                source.count
              }}</span>
              <VChip v-else-if="source.badge" size="small" variant="tonal">{{
                source.badge
              }}</VChip>
            </div>
            <!-- La barra compara las fuentes entre sí (la más grande llena el ancho); la cifra de
                 al lado es el dato, la barra sólo ayuda a ver la proporción de un vistazo. -->
            <div
              v-if="source.amount !== undefined && largest > 0"
              class="coverage-dialog__bar"
              aria-hidden="true"
            >
              <span :style="{ inlineSize: `${share(source.amount)}%` }" />
            </div>
            <p
              v-if="source.note"
              class="coverage-dialog__note"
              :class="{ 'coverage-dialog__note--warning': source.warning }"
            >
              <VIcon
                v-if="source.warning"
                icon="mdi-alert-outline"
                size="16"
                aria-hidden="true"
              />{{ source.note }}
            </p>
          </li>
        </ul>
        <div v-if="notes.length || $slots.default" class="coverage-dialog__foot">
          <p v-for="note in notes" :key="note">{{ note }}</p>
          <slot />
        </div>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { coverageShare, type CoverageSource } from '~/utils/directoryCoverage'

const props = withDefaults(
  defineProps<{
    title: string
    /** One or two sentences: what "coverage" means in this directory. */
    lead: string
    /** The headline figure, already formatted. Empty: `unavailable` is shown in its place. */
    total?: string
    totalLabel?: string
    totalNote?: string
    /** Shown where the figure would be when the coverage could not be computed. */
    unavailable?: string
    sources?: CoverageSource[]
    /** Closing notes: how fresh the data is, what the prices are and are not. */
    notes?: string[]
    closeLabel?: string
    /** Id of the page section this popup stands for: arriving with it as the URL hash opens it. */
    anchor?: string
  }>(),
  {
    total: '',
    totalLabel: '',
    totalNote: undefined,
    unavailable: '',
    sources: () => [],
    notes: () => [],
    closeLabel: 'Cerrar',
    anchor: '',
  }
)
const open = defineModel<boolean>('open', { default: false })
useOverlayHistory(open)

const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const largest = computed(() => Math.max(0, ...props.sources.map(source => source.amount ?? 0)))
const share = (amount: number) => coverageShare(amount, largest.value)

// El popup no tiene activador propio (lo abre el enlace de la página, por `v-model:open`), así
// que Vuetify no sabe a dónde devolver el foco al cerrar: sin esto queda en el documento, y quien
// navega con teclado o lector de pantalla vuelve al principio de la página. Vuelve a lo que tenía
// el foco al abrir; si nada lo tenía (Safari no enfoca un enlace al tocarlo, o se abrió por el
// ancla de la URL), al enlace de esta sección.
let opener: HTMLElement | null = null
watch(
  open,
  value => {
    if (!value || !import.meta.client) return
    const active = document.activeElement
    opener =
      active instanceof HTMLElement && active !== document.body
        ? active
        : props.anchor
          ? document.querySelector<HTMLElement>(
              `a[aria-haspopup="dialog"][href="#${CSS.escape(props.anchor)}"]`
            )
          : null
  },
  { flush: 'sync' }
)
function restoreFocus() {
  opener?.focus({ preventScroll: true })
  opener = null
}

onMounted(() => {
  if (props.anchor && window.location.hash === `#${props.anchor}`) open.value = true
})
</script>

<style scoped>
.coverage-dialog {
  display: grid;
  gap: 20px;
}
.coverage-dialog p {
  margin: 0;
}
.coverage-dialog__lead {
  font-size: 0.95rem;
  line-height: 1.55;
}
.coverage-dialog__total {
  background: rgba(var(--v-theme-on-surface), 0.04);
  border-radius: var(--cu-radius-sm);
  padding: 14px 16px;
}
.coverage-dialog__sources {
  display: grid;
  gap: 16px;
}
.coverage-dialog__source {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.coverage-dialog__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}
.coverage-dialog__name {
  min-width: 0;
  overflow-wrap: anywhere;
}
.coverage-dialog__count {
  flex: none;
  font-weight: 600;
}
.coverage-dialog__bar {
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 3px;
  block-size: 6px;
  overflow: hidden;
}
.coverage-dialog__bar span {
  background: rgb(var(--v-theme-primary));
  border-radius: inherit;
  block-size: 100%;
  display: block;
}
.coverage-dialog__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8rem;
  line-height: 1.4;
}
.coverage-dialog__note--warning {
  align-items: center;
  color: var(--cu-warning-ink);
  display: flex;
  gap: 6px;
}
.coverage-dialog__foot {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  display: grid;
  font-size: var(--cu-font-list);
  gap: 10px;
  line-height: 1.5;
  padding-top: 16px;
}
</style>
