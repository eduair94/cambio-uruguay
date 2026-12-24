<!--
  How to reach the BROU, under its branches: where the branch mailboxes on the page come from, and
  the channels the bank itself publishes. Every channel was read on the bank's own pages on `CHECKED`
  (contact, claims and the claims procedure it links to).
-->
<template>
  <section data-testid="brou-contact">
    <h2 class="cu-section-title mb-3">Cómo contactar al BROU</h2>
    <p v-if="hasEmail" class="text-body-2 cu-prose mb-3">
      El correo de cada sucursal es el que figura en el
      <a :href="BCU_FICHA" v-bind="EXTERNAL" class="cu-link">registro del Banco Central</a>. El BROU
      no lo muestra en su sitio, así que no podemos asegurar en cuánto contestan. No mandes claves
      ni datos de tarjetas por correo. Para consultas, el banco da estos canales:
    </p>
    <p v-else class="text-body-2 cu-prose mb-3">
      El BROU no muestra en su sitio un correo por sucursal. Para consultas, da estos canales:
    </p>
    <RowList>
      <RowItem href="tel:+59821996" icon="mdi-phone-outline">
        Teléfono 1996
        <template #subtitle>Días hábiles de 10 a 19</template>
      </RowItem>
      <RowItem
        href="https://wa.me/59821996000"
        target="_blank"
        rel="noopener noreferrer"
        icon="mdi-whatsapp"
      >
        WhatsApp 2 1996 000
        <template #subtitle>Respuestas automáticas, las 24 horas</template>
      </RowItem>
      <RowItem
        href="https://www.brou.com.uy/contactenos"
        target="_blank"
        rel="noopener noreferrer"
        icon="mdi-form-select"
      >
        Formulario web
        <template #subtitle>Consultas, quejas y sugerencias</template>
      </RowItem>
      <RowItem
        href="https://www.brou.com.uy/gestion-de-reclamos"
        target="_blank"
        rel="noopener noreferrer"
        icon="mdi-message-alert-outline"
      >
        Reclamos
        <template #subtitle>El banco se da hasta 15 días para responder</template>
      </RowItem>
    </RowList>
    <p class="text-caption text-medium-emphasis mt-3 mb-0">
      Canales consultados en el sitio del BROU el <span>{{ checkedOn }}</span>
    </p>
  </section>
</template>

<script setup lang="ts">
const CHECKED = '2026-12-24'
const BCU_FICHA =
  'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=1001'
const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer nofollow' }

defineProps<{
  /** The page shows the mailbox of at least one branch. */
  hasEmail?: boolean
}>()

const { locale } = useI18n()
const checkedOn = computed(() =>
  new Date(`${CHECKED}T00:00:00Z`).toLocaleDateString(dateLocale(locale.value), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
)
</script>
