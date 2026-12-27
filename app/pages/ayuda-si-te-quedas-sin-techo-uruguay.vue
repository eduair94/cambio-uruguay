<template>
  <JsonPage :page="page" />
</template>

<script setup lang="ts">
import source from '~/contenido/paginas/ayuda-si-te-quedas-sin-techo-uruguay.json'
import { jsonPageFile } from '~/utils/jsonPage'

const page = jsonPageFile(source)
</script>
