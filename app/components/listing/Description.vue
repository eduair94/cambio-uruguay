<!--
  Lo que escribió quien publica el aviso, tal cual (docs/app/DESCRIPCIONES.md): en todas las fichas
  (autos, motos, computadoras, alquileres, ventas, terrenos) y, con `compact`, en la vista rápida.

  Los portales separan cada renglón con una línea en blanco. Con `white-space: pre-line` y el
  interlineado de la ficha, cada renglón ocupaba ~53px y una descripción típica medía 3.500px
  (medido el 2026-10-04): una pared de aire. Acá cada bloque separado por una línea en blanco es un
  párrafo con el espaciado normal, los saltos simples se respetan, y una descripción larga se
  muestra recortada con "Leer todo". El texto completo está siempre en el HTML: recortar es CSS.

  El texto va en español y fuera del traductor del sitio (`data-notranslate`): son las palabras de
  otra persona, y traducirlas las cambia. `lang` deja que el navegador las traduzca si alguien quiere.
-->
<template>
  <div class="listing-description" :class="{ 'listing-description--compact': compact }">
    <div
      :id="bodyId"
      ref="body"
      class="listing-description__body"
      :class="{ 'is-collapsed': collapsible && !open }"
      lang="es"
      data-notranslate
    >
      <p v-for="(paragraph, index) in paragraphs" :key="index">{{ paragraph }}</p>
    </div>
    <VBtn
      v-if="collapsible"
      variant="text"
      :size="compact ? 'default' : 'small'"
      color="link"
      class="listing-description__more cu-btn-flush"
      :append-icon="open ? 'mdi-chevron-up' : 'mdi-chevron-down'"
      :aria-expanded="open"
      :aria-controls="bodyId"
      @click="toggle"
    >
      {{ t(open ? 'less' : 'more') }}
    </VBtn>
    <p v-if="source" class="listing-description__note">{{ t('source', { source }) }}</p>
  </div>
</template>

<script setup lang="ts">
import { descriptionIsLong, descriptionParagraphs } from '~/utils/advertDescription'

const props = defineProps<{
  text: string
  /** Dónde está publicado: con él, una línea dice de quién es el texto y qué le sacamos. */
  source?: string
  /** En la vista rápida: seis renglones y el tamaño de sus demás bloques. */
  compact?: boolean
}>()

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      more: 'Leer todo',
      less: 'Mostrar menos',
      source:
        'Es el texto del aviso en {source}, sin cambios. Sólo sacamos teléfonos, correos y enlaces.',
    },
    en: {
      more: 'Read all',
      less: 'Show less',
      source:
        "This is the advert's text on {source}, unchanged. We only remove phone numbers, e-mails and links.",
    },
    pt: {
      more: 'Ler tudo',
      less: 'Mostrar menos',
      source:
        'É o texto do anúncio em {source}, sem alterações. Só retiramos telefones, e-mails e links.',
    },
  },
})

const paragraphs = computed(() => descriptionParagraphs(props.text))
const collapsible = computed(() => descriptionIsLong(props.text, props.compact))
const open = ref(false)
const body = ref<HTMLElement | null>(null)
const bodyId = useId()
// Otro aviso en la misma vista empieza recortado.
watch(
  () => props.text,
  () => {
    open.value = false
  }
)

async function toggle() {
  open.value = !open.value
  if (open.value) return
  // Al cerrar un texto largo, lo que se estaba leyendo desaparece por arriba: se vuelve a su comienzo.
  await nextTick()
  if (body.value && body.value.getBoundingClientRect().top < 0)
    body.value.scrollIntoView({ block: 'start' })
}
</script>

<style scoped>
.listing-description__body {
  overflow-wrap: anywhere;
  scroll-margin-top: calc(var(--cu-header-offset, 64px) + 64px);
}
.listing-description__body p {
  margin: 0 0 0.6em;
  white-space: pre-line;
  line-height: 1.6;
}
.listing-description__body p:last-child {
  margin-bottom: 0;
}
/* Recorte con fundido por máscara: no depende del color de fondo, así sirve en los dos temas. */
.listing-description__body.is-collapsed {
  max-height: 22.5em;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent);
  mask-image: linear-gradient(to bottom, #000 72%, transparent);
}
.listing-description__more {
  margin-top: 4px;
}
.listing-description__note {
  margin: 8px 0 0;
  font-size: var(--cu-font-meta);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.74);
}
.listing-description--compact .listing-description__body {
  font-size: var(--cu-font-list);
  scroll-margin-top: 16px;
}
.listing-description--compact .listing-description__body p {
  line-height: 1.55;
}
/* Seis renglones. */
.listing-description--compact .listing-description__body.is-collapsed {
  max-height: 9.3em;
}
.listing-description--compact .listing-description__more {
  min-height: 44px;
  margin-top: 0;
}
</style>
