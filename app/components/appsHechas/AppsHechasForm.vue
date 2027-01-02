<!--
  The form to send an app, a website or a game: the site's mailbox with the name and the link on
  their own lines. On /publicar-app-uruguaya and at the foot of both lists.
-->
<template>
  <SurfaceCard>
    <FeedbackForm
      embedded
      lock-kind
      initial-kind="suggestion"
      anchor-id="enviar-app"
      :lines="PUBLISH_APP_LINES"
      :prompt="PUBLISH_APP_PROMPT"
    />
  </SurfaceCard>
</template>

<script setup lang="ts">
import { PUBLISH_APP_LINES, PUBLISH_APP_PROMPT } from '~/utils/publishApp'
</script>
