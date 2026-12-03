<template>
  <!-- La pregunta del dueño, tal cual: "si no conozco el local, ¿cómo sé si me conviene el
       descuento?". Es una secuencia de chequeos, así que va como paso a paso (StepList). -->
  <section aria-labelledby="brand-decide-title">
    <h2 id="brand-decide-title" class="text-h6 font-weight-bold mb-1">
      ¿No conocés {{ name }}? Cómo saber si te conviene
    </h2>
    <p class="text-body-2 text-medium-emphasis mt-0 mb-2">
      Un descuento sólo es ahorro si ibas a gastar ahí igual. Antes de ir:
    </p>
    <StepList :steps="steps" />
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ name: string; hasInfo: boolean; rating: string | null }>()

const steps = computed(() => [
  {
    title: 'Mirá qué es',
    text: props.hasInfo
      ? `Las fotos y la descripción de arriba salen del sitio de ${props.name}.${props.rating ? ` Sus locales tienen una calificación promedio de ${props.rating} sobre 5.` : ''}`
      : `Buscá ${props.name} en su sitio o en sus redes antes de ir: el rubro de esta página es el que declara el catálogo de descuentos.`,
  },
  {
    title: 'Confirmá tu tarjeta y el día',
    text: 'La tabla dice qué banco descuenta, si es con crédito o con débito y qué días. Con otra tarjeta del mismo banco puede no aplicar.',
  },
  {
    title: 'Leé el texto del beneficio entero',
    text: '"Hasta 30 %" no es 30 % en todo, y muchos beneficios tienen un tope de reintegro por mes. El texto es el que publica el banco.',
  },
  {
    title: 'Preguntá en la caja antes de pagar',
    text: 'El banco puede excluir locales o cambiar el beneficio sin aviso.',
  },
])
</script>
