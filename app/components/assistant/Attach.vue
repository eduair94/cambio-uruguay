<!--
  The pictures of the question being written: choosing them, seeing them and taking one out. The chat
  hands over the ones that were pasted or dropped (`add`), and opens the file picker (`pick`) from its
  own button. Each one is redrawn smaller here, in the browser: what a photo carries besides its
  pixels (where it was taken) does not leave the device.
-->
<template>
  <div>
    <input
      ref="field"
      type="file"
      multiple
      hidden
      :accept="IMAGE_TYPES.join(',')"
      data-testid="assistant-image-input"
      @change="chosen"
    />
    <ul v-if="pictures.length || preparing" ref="list" class="attach cu-list-reset">
      <li v-for="(picture, index) in pictures" :key="picture.id" class="attach__item">
        <img :src="picture.data" :alt="t('alt', { n: index + 1 })" class="attach__image" />
        <VBtn
          icon="mdi-close"
          size="x-small"
          variant="flat"
          class="attach__remove"
          :aria-label="t('remove', { n: index + 1 })"
          :title="t('remove', { n: index + 1 })"
          @click="remove(index)"
        />
      </li>
      <li v-if="preparing" class="attach__item attach__item--waiting">
        <VProgressCircular indeterminate size="24" width="2" :aria-label="t('preparing')" />
      </li>
    </ul>
    <VAlert
      v-if="failed"
      type="warning"
      variant="tonal"
      density="compact"
      class="attach__error"
      closable
      data-testid="assistant-image-error"
      @click:close="failed = ''"
    >
      {{ failed }}
    </VAlert>
  </div>
</template>

<script setup lang="ts">
import { MAX_TURN_IMAGES, newChatId } from '~/utils/assistantChats'
import {
  IMAGE_STEPS,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  type ChatPicture,
} from '~/utils/assistantImages'
import { prepareScreenshot } from '~/utils/screenshotPrep'

const pictures = defineModel<ChatPicture[]>({ required: true })
/** While one is being redrawn, the question waits for it. */
const preparing = defineModel<boolean>('preparing', { default: false })

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      alt: 'Imagen {n} para enviar',
      remove: 'Quitar la imagen {n}',
      preparing: 'Preparando la imagen',
      many: 'Van hasta {n} imágenes por mensaje. Quitá una para sumar otra.',
      type: 'Ese archivo no sirve. Mandá una imagen JPG, PNG, WebP o GIF.',
      'too-big': 'La imagen pesa más de 10 MB. Probá con una captura de pantalla.',
      unreadable: 'No se pudo abrir esa imagen. Probá con otra.',
      'still-big': 'La imagen sigue pesando demasiado aun achicada. Probá con un recorte.',
    },
    en: {
      alt: 'Picture {n} to send',
      remove: 'Remove picture {n}',
      preparing: 'Preparing the picture',
      many: 'Up to {n} pictures per message. Remove one to add another.',
      type: 'That file does not work. Send a JPG, PNG, WebP or GIF picture.',
      'too-big': 'The picture is over 10 MB. Try a screenshot of it.',
      unreadable: 'That picture could not be opened. Try another one.',
      'still-big': 'The picture is still too heavy after shrinking it. Try cropping it.',
    },
    pt: {
      alt: 'Imagem {n} para enviar',
      remove: 'Tirar a imagem {n}',
      preparing: 'Preparando a imagem',
      many: 'São até {n} imagens por mensagem. Tire uma para adicionar outra.',
      type: 'Esse arquivo não serve. Envie uma imagem JPG, PNG, WebP ou GIF.',
      'too-big': 'A imagem tem mais de 10 MB. Tente com uma captura de tela.',
      unreadable: 'Não foi possível abrir essa imagem. Tente com outra.',
      'still-big': 'A imagem continua pesada demais mesmo reduzida. Tente com um recorte.',
    },
  },
})

const field = ref<HTMLInputElement | null>(null)
const list = ref<HTMLElement | null>(null)
const failed = ref('')

async function add(files: File[]) {
  if (preparing.value) return
  failed.value = ''
  preparing.value = true
  try {
    for (const file of files) {
      if (pictures.value.length >= MAX_TURN_IMAGES) {
        failed.value = t('many', { n: MAX_TURN_IMAGES })
        return
      }
      const ready = await prepareScreenshot(file, IMAGE_STEPS, {
        types: IMAGE_TYPES,
        maxBytes: MAX_IMAGE_BYTES,
      })
      if (typeof ready === 'string') failed.value = t(ready)
      else {
        const { dataUrl: data, width, height } = ready
        pictures.value = [...pictures.value, { id: newChatId(), width, height, data }]
        // Vue passes the new list down before the next one is added to it.
        await nextTick()
      }
    }
  } finally {
    preparing.value = false
  }
}
function chosen() {
  const files = [...(field.value?.files ?? [])]
  // Choosing the same file again has to count as a change.
  if (field.value) field.value.value = ''
  void add(files)
}

/** The focus goes to the picture that took its place; with none left, wherever the chat puts it. */
const emit = defineEmits<{ emptied: [] }>()
async function remove(index: number) {
  failed.value = ''
  pictures.value = pictures.value.filter((_, i) => i !== index)
  await nextTick()
  const buttons = list.value?.querySelectorAll<HTMLElement>('.attach__remove')
  if (buttons?.length) buttons[Math.min(index, buttons.length - 1)]!.focus()
  else emit('emptied')
}

defineExpose({ add, pick: () => field.value?.click() })
</script>

<style scoped>
.attach {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 8px 0 12px;
}
.attach__item {
  position: relative;
  width: 72px;
  height: 72px;
}
.attach__item--waiting {
  display: grid;
  place-items: center;
}
.attach__image {
  width: 100%;
  height: 100%;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  object-fit: cover;
}
.attach__remove {
  position: absolute;
  top: -8px;
  right: -8px;
}
/* A finger's size around a small button. */
.attach__remove::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.attach__error {
  margin-bottom: 12px;
}
</style>
