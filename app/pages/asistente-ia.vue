<template>
  <VContainer class="assistant-page py-6">
    <PageCrumbs
      class="px-0 pb-2"
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Buscar con IA', to: localePath('/buscar-con-ia') },
        { title: 'Asistente con IA', disabled: true },
      ]"
    />

    <div class="text-overline text-medium-emphasis mb-2">Asistente con IA · gratis</div>
    <h1 class="cu-page-title mb-3">Un asistente que conoce todo el sitio y busca por vos</h1>
    <ProseText class="text-body-1 mb-4">
      <p>Preguntale como se lo preguntarías a alguien:</p>
      <BulletList>
        <li>Cuánto podés traer por courier.</li>
        <li>Cómo se calcula el aguinaldo.</li>
        <li>Dónde conviene cambiar dólares hoy.</li>
        <li>O que te busque un alquiler, un auto o el precio de algo.</li>
      </BulletList>
      <p>
        Responde con lo que publica cambio-uruguay.com —guías, herramientas, cotizaciones y los
        avisos que relevamos cada día— y te deja el link a cada página.
      </p>
      <p>Tocás «Empezar», entrás con tu cuenta de Google, Microsoft o Apple, y listo.</p>
    </ProseText>

    <VAlert type="info" variant="tonal" density="comfortable" class="mb-6 on-dark">
      <p class="text-body-2 mb-0">
        Es gratis: la IA la provee Puter, que le da a cada cuenta un cupo mensual sin costo, y el
        uso se descuenta de tu cupo, no de nadie más. Lo que escribís y las imágenes que mandás
        pasan por Puter y por el proveedor del modelo (Google Gemini u OpenAI); no mandes datos que
        no quieras compartir.
      </p>
    </VAlert>

    <div v-if="sourceDirectory" class="assistant-origin mb-4" data-testid="assistant-origin">
      <p class="text-body-2 mb-0">
        {{ directoryText('origin') }}:
        <strong>{{ directoryText(`names.${sourceTopic}`) }}</strong>
      </p>
      <NuxtLink :to="localePath(sourceDirectory.path)" class="cu-link text-body-2">
        {{ directoryText('back') }}
      </NuxtLink>
    </div>

    <ClientOnly>
      <AssistantChat class="mb-8" :initial-prompt="initialPrompt" :source-topic="sourceTopic" />
      <template #fallback>
        <LoadingState variant="block" class="mb-8" label="Cargando el asistente…" />
      </template>
    </ClientOnly>

    <AssistantDirectories class="mb-8" />

    <h2 class="cu-block-title mb-2">Qué le podés pedir</h2>
    <ul class="list mb-6">
      <li v-for="(example, i) in examples" :key="i" class="text-body-2">«{{ example }}»</li>
    </ul>

    <h2 class="cu-block-title mb-4">Preguntas frecuentes</h2>
    <FaqPanels :items="FAQ" class="mb-6" />

    <p class="text-body-2 text-medium-emphasis">
      ¿Usás Claude o ChatGPT?
      <NuxtLink :to="localePath('/buscar-con-ia')" class="cu-link">Conectalos al buscador</NuxtLink>
      con las mismas herramientas.
    </p>
  </VContainer>
</template>

<script setup lang="ts">
import { AI_PROMPT_EXAMPLES } from '~/utils/aiSearch'
import { readAssistantPrompt, readAssistantTopic } from '~/utils/assistantPrompt'
import { ASSISTANT_DIRECTORIES } from '~/utils/assistantDirectories'
import { assistantDirectoryMessages } from '~/utils/assistantDirectoryMessages'

definePageMeta({ middleware: 'assistant-prompt' })

const localePath = useLocalePath()
const route = useRoute()
const { t: directoryText } = useI18n({ useScope: 'local', messages: assistantDirectoryMessages })
// Receive each link once, including a second question while the chat is already open.
const incoming = useState<unknown>('assistant:incoming')
const initialPrompt = ref('')
watch(
  incoming,
  value => {
    if (value === undefined) return
    initialPrompt.value = readAssistantPrompt(value)
    incoming.value = undefined
  },
  { immediate: true }
)
const sourceTopic = computed(() => readAssistantTopic(route.query.topic))
const sourceDirectory = computed(() =>
  sourceTopic.value ? ASSISTANT_DIRECTORIES[sourceTopic.value] : undefined
)
const examples = AI_PROMPT_EXAMPLES.map(example => example.text)

const FAQ = [
  {
    q: '¿Cuesta algo?',
    a: 'No. La IA la provee Puter, que le da a cada cuenta un cupo mensual gratis, y cada consulta se descuenta de tu cupo. Si algún mes se te termina, Puter te ofrece sumar crédito o podés esperar al mes siguiente. Nosotros no cobramos nada ni vemos pagos.',
  },
  {
    q: '¿Qué es Puter y por qué me pide entrar?',
    a: 'Puter es una plataforma que da acceso a modelos de IA (acá, Gemini de Google) a cada persona con su propia cuenta. Entrar con Google, Microsoft o Apple crea esa cuenta en un paso; así la IA corre a tu nombre y con tu cupo, sin claves que copiar.',
  },
  {
    q: '¿Qué ve cambio-uruguay.com de mi conversación?',
    a: 'Sin cuenta en el sitio, nada: la conversación queda en tu navegador. Si entraste con tu cuenta de cambio-uruguay.com, la guardamos en ella para que la sigas en tus otros dispositivos, y sólo vos podés abrirla. El buscador recibe además lo que el asistente le pide para cada búsqueda (por ejemplo barrio, presupuesto o la dirección del trabajo para medir distancias) y no lo guarda.',
  },
  {
    q: '¿Se guardan mis conversaciones?',
    a: 'Sí, solas: al volver seguís donde estabas. Con el botón «Conversaciones» las abrís, les cambiás el nombre, las borrás de a una o todas juntas. Quedan las 50 más recientes, y las que no usás en seis meses se borran. En una respuesta guardada, los precios y los avisos son los del día en que se leyeron, y la respuesta dice cuál.',
  },
  {
    q: '¿Puedo mandarle una imagen?',
    a:
      'Sí, hasta 3 por mensaje: la captura de un aviso, la foto de un auto o de una factura.\n' +
      '- Cómo se adjuntan: con el botón de la imagen, se pegan o se arrastran (JPG, PNG, WebP o GIF).\n' +
      '- Antes de mandarlas: tu navegador las achica y les saca los datos del archivo, como el lugar donde se tomó la foto.\n' +
      '- Qué se guarda: se guardan con la conversación, quedan las 60 más recientes y se borran con ella.\n' +
      'Tapá lo que no quieras compartir: documentos, direcciones, números de tarjeta.',
  },
  {
    q: '¿De dónde saca las respuestas?',
    a: 'De cambio-uruguay.com: el texto de sus unas 3.300 páginas (guías, herramientas, glosario y fichas), las cotizaciones del día y los directorios de alquileres, autos, computadoras usadas y productos. Las páginas se releen cada noche y cada respuesta trae el link a la página de donde sale, para que la verifiques. Si el sitio no cubre algo, te lo dice.',
  },
  {
    q: '¿Qué pasa con lo que escribo?',
    a: 'Pasa, con las imágenes que mandes, por Puter y por el proveedor del modelo para generar la respuesta, según sus propias políticas. Para buscar alcanza con barrio, presupuesto y requisitos: evitá datos sensibles.',
  },
  {
    q: '¿Puedo usar mi propia clave de Gemini?',
    a: 'Sí: abajo del botón está la opción. Con una clave gratuita de Google AI Studio la conversación va directo de tu navegador a Google, sin Puter. En el plan gratuito de la API, Google puede usar las conversaciones para mejorar sus productos.',
  },
  {
    q: '¿Qué tan confiable es la respuesta?',
    a: 'Los datos son avisos reales que relevamos cada día, pero son precios pedidos, no de cierre, y la IA puede equivocarse al resumir. Abrí los links de los avisos antes de decidir o pagar nada.',
  },
]

const canonicalUrl = 'https://cambio-uruguay.com/asistente-ia'
const title = 'Asistente con IA: dólar, guías y alquileres'
const description =
  'Chateá gratis con un asistente que conoce todo cambio-uruguay.com: cotizaciones, guías, alquileres, autos y precios, con el link a cada página.'

defineOgImageComponent('Cambio', {
  title: 'Asistente con IA',
  subtitle: 'Todo cambio-uruguay.com en un chat: entrás con Google y preguntás',
  tag: 'IA gratis',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Buscar con IA',
                item: 'https://cambio-uruguay.com/buscar-con-ia',
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Asistente con Gemini',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'WebApplication',
            name: title,
            url: canonicalUrl,
            description,
            applicationCategory: 'SearchApplication',
            operatingSystem: 'Web',
            inLanguage: 'es-UY',
            offers: { '@type': 'Offer', price: 0, priceCurrency: 'UYU' },
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map(item => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.assistant-origin {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}
.list {
  padding-left: 1.2rem;
}
.list li {
  margin-bottom: 6px;
}
</style>
