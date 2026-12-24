<!--
  ResidencyHelpMention — a quién acudir si no se quiere hacer la residencia solo.

  Una mención, no un aviso: nadie pagó por ella, así que no lleva `ads.label` ni `rel="sponsored"`
  (app/AGENTS.md, enlaces PAGOS). Pero es recíproca (Rootiva va a enlazar al sitio desde su blog) y
  eso se dice en la página, igual que la relación con los creadores de `utils/creatorVideos.ts`.
  Por ser recíproca el enlace va con `nofollow`; y sin `noreferrer`, para que Rootiva vea en sus
  estadísticas que la visita salió de acá.

  Lo que hace Rootiva sale de https://rootiva.uy/services/residence, leído el 24/12/2026.
-->
<template>
  <section class="cu-gap-below" aria-labelledby="residency-help-title">
    <h2 id="residency-help-title" class="cu-section-title mb-2">{{ t('title') }}</h2>
    <p class="text-medium-emphasis mb-4 cu-prose">{{ t('intro') }}</p>
    <SurfaceCard>
      <h3 class="text-subtitle-1 font-weight-bold mb-2">
        <a href="https://rootiva.uy" target="_blank" rel="noopener nofollow" translate="no"
          >Rootiva (rootiva.uy)</a
        >
      </h3>
      <p class="mb-3">{{ t('about') }}</p>
      <p class="text-body-2 text-medium-emphasis mb-0">{{ t('disclosure') }}</p>
    </SurfaceCard>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Si necesitás ayuda con la residencia',
      intro:
        'El trámite lo podés hacer por tu cuenta. Si preferís tener apoyo, esta es una opción privada y paga.',
      about:
        'Servicio de Montevideo para extranjeros, con atención en inglés. Según su sitio, y de acuerdo con el paquete, revisa tus documentos, te acompaña a las citas en Migración y gestiona tu primera cédula.',
      disclosure:
        'Rootiva nos contó que va a enlazar a Cambio Uruguay desde su blog. Nadie pagó por esta mención y no evaluamos su servicio. Antes de contratar, pedí por escrito qué incluye y cuánto cuesta.',
    },
    en: {
      title: 'If you need help with residency',
      intro:
        'You can go through the process on your own. If you would rather have support, this is one private, paid option.',
      about:
        'A Montevideo-based service for foreigners, handled in English. According to its website, and depending on the package, it reviews your documents, goes with you to your immigration appointments and manages your first cédula (Uruguayan ID card).',
      disclosure:
        'Rootiva told us it will link to Cambio Uruguay from its blog. Nobody paid for this mention, and we have not evaluated its service. Before you hire them, ask for what is included and the price in writing.',
    },
    pt: {
      title: 'Se você precisa de ajuda com a residência',
      intro:
        'Você pode fazer o processo por conta própria. Se preferir ter apoio, esta é uma opção privada e paga.',
      about:
        'Serviço de Montevidéu para estrangeiros, com atendimento em inglês. Segundo o site deles, e conforme o pacote, revisa seus documentos, acompanha você aos agendamentos na Migração e cuida da sua primeira cédula uruguaia.',
      disclosure:
        'A Rootiva nos contou que vai colocar um link para o Cambio Uruguay no blog dela. Ninguém pagou por esta menção e não avaliamos o serviço. Antes de contratar, peça por escrito o que está incluído e quanto custa.',
    },
  },
})
</script>
