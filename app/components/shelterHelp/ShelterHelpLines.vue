<!-- The phones of /ayuda-si-te-quedas-sin-techo-uruguay: what you need, the number, and a tap to call. -->
<template>
  <ul class="help-lines cu-list-reset mt-6">
    <li v-for="line in SHELTER_LINES" :key="line.id">
      <SurfaceCard stretch>
        <h2 class="cu-block-title help-lines__need">
          <VIcon :icon="line.icon" color="primary" size="22" aria-hidden="true" />
          {{ line.need }}
        </h2>
        <p class="help-lines__when">{{ line.when }}</p>
        <p class="help-lines__note">{{ line.note }}</p>
        <template #footer>
          <div class="help-lines__actions">
            <VBtn
              color="primary"
              variant="flat"
              prepend-icon="mdi-phone"
              :href="`tel:${line.dial}`"
              block
            >
              {{ line.phone }}
            </VBtn>
            <VBtn
              v-if="line.whatsapp"
              color="link"
              variant="text"
              prepend-icon="mdi-whatsapp"
              :href="`https://wa.me/${line.whatsapp.number}`"
              target="_blank"
              rel="noopener noreferrer"
              block
            >
              WhatsApp {{ line.whatsapp.shown }}
            </VBtn>
          </div>
        </template>
      </SurfaceCard>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { SHELTER_LINES } from '~/utils/shelterHelp'
</script>

<style scoped>
.help-lines {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: var(--cu-space-4);
}
.help-lines__need {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
}
.help-lines__when {
  margin: var(--cu-space-2) 0 0;
  font-weight: 600;
}
.help-lines__note {
  margin: var(--cu-space-2) 0 0;
}
.help-lines__actions {
  display: grid;
  gap: var(--cu-space-2);
  width: 100%;
}
</style>
