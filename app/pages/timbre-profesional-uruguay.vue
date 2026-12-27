<template>
  <ContentPage :page="PROFESSIONAL_STAMP_PAGE">
    <template #lead>
      Desde el 1.º de enero de 2027 el timbre profesional sale
      <strong>{{ stampPesos('declaration', 2027) }}</strong> para una declaración jurada o un
      documento firmado por un profesional, <strong>{{ stampPesos('medical', 2027) }}</strong> para
      un certificado médico y <strong>{{ stampPesos('prescription', 2027) }}</strong> para una
      receta. Se compra en la Caja de Profesionales y en los
      <a href="#donde-comprar">puntos de venta de todo el país</a>.
    </template>
    <template #after>
      <KeyNote icon="mdi-calendar-sync" label="Si presentás el papel en enero">
        Los valores de 2026 rigen hasta el 31 de diciembre. Las oficinas controlan el timbre con el
        valor vigente el día en que presentás: uno de {{ stampPesos('declaration', 2026) }} comprado
        en diciembre no alcanza para una declaración jurada de enero.
      </KeyNote>
    </template>

    <PageSection
      id="cual-lleva"
      title="Qué timbre lleva cada papel"
      intro="El importe lo define el tipo de documento, no el trámite que estés haciendo."
    >
      <FactTable :headers="VALUE_HEADERS" :items="EVERYDAY_ROWS" />
      <template #note>
        Cada receta lleva un solo timbre, aunque tenga varias cajas. Los análisis y estudios de un
        paciente internado no llevan. Lo que el médico anota en la historia clínica tampoco, desde
        agosto de 2026.
      </template>
    </PageSection>

    <PageSection
      id="empresas"
      title="Los timbres de empresas, juicios y cirugías"
      intro="Los valores fijos que presentan contadores, abogados, ingenieros y sanatorios."
    >
      <FactTable :headers="VALUE_HEADERS" :items="BUSINESS_ROWS" />
      <template #note>
        En auditorías, estudios actuariales y proyectos de inversión, una pyme paga la mitad. Los
        socios de una mutualista y quienes se atienden gratis en salud pública no pagan el timbre de
        la cirugía que les cubre su afiliación. Los juicios llevan además un 5&nbsp;% sobre los
        honorarios, y los planos pagan un porcentaje que no está en esta tabla.
      </template>
    </PageSection>

    <PageSection
      id="donde-comprar"
      title="Dónde comprar timbres profesionales"
      intro="Buscá tu barrio, tu ciudad o el nombre de una red de cobranza."
    >
      <DataTableTools
        :headers="SHOP_HEADERS"
        :items="STAMP_SHOPS"
        noun="puntos de venta"
        noun-gender="m"
        label="los puntos de venta"
      >
        <template #item.address="{ item }">
          <span class="notranslate" translate="no">{{ item.address }}</span>
        </template>
        <template #item.place="{ item }">
          <span class="notranslate" translate="no">{{ item.place }}</span>
        </template>
        <template #item.department="{ item }">
          <span class="notranslate" translate="no">{{ item.department }}</span>
        </template>
      </DataTableTools>
      <template #note>
        Es la
        <a :href="STAMP_AGENTS_URL" target="_blank" rel="noopener">lista de la Caja</a> del 20 de
        julio de 2026, así que alguno puede haber cerrado. La Caja no publica horarios ni qué
        valores tiene cada local. En su sede, Andes 1521, atiende de lunes a viernes de 9:30 a
        15:25; el teléfono es el 2902 8941.
      </template>
    </PageSection>

    <PageSection id="precio-impreso" title="No te pueden cobrar recargo">
      <NormCard
        headline="Se paga lo que dice el timbre"
        detail="El agente cobra una comisión, pero se la paga la Caja y no vos."
        quote="no pudiendo percibir por ellos mayor precio que el facial"
        article="Reglamento de agentes de venta de valores, artículo 6"
        :url="STAMP_RULES_URL"
      />
    </PageSection>

    <PageSection id="sin-timbre" title="Cuándo no tenés que comprarlo">
      <BulletList>
        <li>
          <strong>Si el trámite es en línea y lo cobra solo.</strong> El BPS, por ejemplo, suma el
          timbre de sus
          <NuxtLink :to="localePath('/certificados-bps-uruguay')">certificados</NuxtLink> a la
          próxima factura de la empresa.
        </li>
        <li><strong>En la declaración jurada de IRPF o de IASS.</strong></li>
        <li>
          <strong>Si sos jubilado o pensionista</strong> y la declaración es para la seguridad
          social.
        </li>
        <li>
          <strong>En lo que firma un escribano</strong> amparado por la Caja Notarial, que tiene su
          propio régimen.
        </li>
        <li>
          <strong>En las declaraciones por prevención del lavado de activos.</strong>
        </li>
      </BulletList>
      <template #note>
        Si falta el timbre, responde por él quien otorga el documento y también quien lo presenta o
        lo recibe, según el
        <a :href="STAMP_DECREE_URL" target="_blank" rel="noopener">Decreto 67/005</a>.
      </template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  BUSINESS_ROWS,
  EVERYDAY_ROWS,
  PROFESSIONAL_STAMP_PAGE,
  STAMP_AGENTS_URL,
  STAMP_DECREE_URL,
  STAMP_RULES_URL,
  stampPesos,
} from '~/utils/professionalStamp'
import { STAMP_SHOPS } from '~/utils/professionalStampShops'

const localePath = useLocalePath()

const VALUE_HEADERS = [
  { key: 'paper', title: 'Documento', prose: true },
  { key: 'next', title: 'En 2027', align: 'end' as const },
  { key: 'before', title: 'En 2026', align: 'end' as const },
]
const SHOP_HEADERS = [
  { key: 'place', title: 'Barrio o localidad' },
  { key: 'address', title: 'Dirección' },
  { key: 'name', title: 'Quién vende' },
  { key: 'department', title: 'Departamento' },
]
</script>
