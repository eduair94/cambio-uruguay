<template>
  <VContainer class="odoo-page py-6" style="max-width: 1000px">
    <VBreadcrumbs
      class="px-0 pb-2"
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Desarrolladores', to: localePath('/desarrolladores') },
        { title: 'Odoo', disabled: true },
      ]"
    />

    <header class="odoo-hero">
      <h1 class="odoo-title">El tipo de cambio de Uruguay en Odoo, actualizado solo</h1>
      <p class="odoo-lead">
        Un módulo gratuito para Odoo que todos los días guarda el tipo de cambio oficial del Banco
        Central del Uruguay, el de la contabilidad, también en Odoo Community. Si lo que necesitás
        es la cotización de mercado, toma la del BROU o la de la casa de cambio que elijas entre las
        más de 40 que relevamos. Sale de la API pública de cambio-uruguay.com: sin clave, sin costo
        y con el código a la vista. Probado el {{ ODOO_TESTED_ON }} en Odoo {{ testedVersions }}.
      </p>
      <div class="odoo-actions">
        <VBtn color="primary" prepend-icon="mdi-download" :href="ODOO_ZIP_PATH" download>
          Descargar el módulo
        </VBtn>
        <VBtn variant="tonal" prepend-icon="mdi-cloud-outline" href="#odoo-online">
          Uso Odoo Online
        </VBtn>
        <VBtn variant="text" prepend-icon="mdi-api" :to="localePath('/desarrolladores')">
          Documentación de la API
        </VBtn>
      </div>
    </header>

    <section class="odoo-section" aria-labelledby="odoo-hoy">
      <h2 id="odoo-hoy" class="odoo-h2">Lo que guardaría Odoo hoy</h2>
      <p class="odoo-prose">
        Elegí la fuente y, si es una casa, el lado de la cotización. Odoo guarda cada tipo como
        unidades de la moneda por un peso, así que con el dólar a $ 40 la tasa es 1 / 40 = 0,025. Es
        lo mismo que el módulo escribe cuando corre.
      </p>
      <div class="odoo-controls">
        <VSelect
          v-model="origin"
          :items="originItems"
          label="Fuente"
          density="comfortable"
          variant="outlined"
          hide-details
          class="odoo-select"
        />
        <VBtnToggle
          v-if="origin !== 'bcu'"
          v-model="side"
          mandatory
          density="comfortable"
          color="primary"
          variant="outlined"
        >
          <VBtn value="sell">Venta</VBtn>
          <VBtn value="buy">Compra</VBtn>
        </VBtnToggle>
      </div>
      <VTable density="comfortable" class="odoo-table">
        <thead>
          <tr>
            <th>Moneda</th>
            <th class="text-right">
              {{ origin === 'bcu' ? 'Cotización oficial' : side === 'sell' ? 'Venta' : 'Compra' }}
            </th>
            <th class="text-right">Tasa en Odoo</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in previewRows" :key="row.code">
            <td>{{ row.code }}</td>
            <td class="text-right">
              {{ row.pesos === null ? '—' : `$ ${formatPesos(row.pesos)}` }}
            </td>
            <td class="text-right odoo-mono">
              {{ row.rate === null ? 'sin cotización' : formatRate(row.rate) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="odoo-prose odoo-prose--small">
        <template v-if="origin === 'bcu'">
          La última cotización publicada por el BCU<template v-if="officialDay"
            >, del {{ officialDay }},</template
          >
          para cada moneda (el dólar es el billete). El BCU publica los días hábiles: un fin de
          semana sigue valiendo la del último día hábil, y el módulo la guarda con esa fecha.
        </template>
        <template v-else>
          Cotizaciones de hoy de {{ originLabel(origin) }}. Las monedas que la casa no cotiza o que
          no tengas activas en Odoo se saltean.
        </template>
      </p>
    </section>

    <VAlert
      type="info"
      variant="tonal"
      class="odoo-section"
      title="Para la contabilidad, la oficial del BCU"
    >
      Por defecto el módulo guarda la cotización oficial del Banco Central, que es la que rige para
      la contabilidad y los impuestos. La del BROU o de una casa de cambio sirve para precios,
      presupuestos, cobros y tesorería; cambiá la fuente sólo si es para eso, y ante la duda
      consultalo con tu contador.
    </VAlert>

    <section class="odoo-section" aria-labelledby="odoo-vs">
      <h2 id="odoo-vs" class="odoo-h2">¿El proveedor del BCU de Odoo Enterprise o este módulo?</h2>
      <p class="odoo-prose">
        Odoo Enterprise trae la actualización automática de tipos de cambio y, para Uruguay, un
        proveedor que lee la cotización oficial del Banco Central. Este módulo trae esa misma
        cotización a cualquier edición de Odoo, y además la de mercado.
      </p>
      <!-- En pantallas chicas, una tarjeta por fila: la tabla de tres columnas dejaba la de este
           módulo fuera de la pantalla a 390 px. -->
      <dl class="odoo-compare-cards d-sm-none">
        <div v-for="row in comparison" :key="row.label" class="odoo-compare-cards__row">
          <dt>{{ row.label }}</dt>
          <dd><span>Odoo Enterprise (BCU):</span> {{ row.enterprise }}</dd>
          <dd><span>Este módulo:</span> {{ row.ours }}</dd>
        </div>
      </dl>
      <div class="odoo-compare d-none d-sm-block">
        <VTable density="comfortable" class="odoo-compare__table">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">Odoo Enterprise (proveedor BCU)</th>
              <th scope="col">Módulo de Cambio Uruguay</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in comparison" :key="row.label">
              <th scope="row">{{ row.label }}</th>
              <td>{{ row.enterprise }}</td>
              <td>{{ row.ours }}</td>
            </tr>
          </tbody>
        </VTable>
      </div>
      <p class="odoo-prose">
        <strong>Si ya tenés Enterprise</strong>, para la contabilidad usá su proveedor del BCU: ya
        está ahí. <strong>Si tenés Odoo Community</strong>, que de fábrica no trae actualización
        automática, este módulo te da la misma cotización oficial gratis. Y en cualquier edición
        sirve cuando necesitás saber cuánto cuesta realmente comprar o vender la moneda: listas de
        precios en dólares, cobros en efectivo, presupuestos y tesorería. En Community también hay
        módulos de terceros que leen el BCU, como el de
        <a
          href="https://apps.odoo.com/apps/modules/18.0/qapps_currency_rate_bcu"
          target="_blank"
          rel="noopener"
          >Polpo ERP</a
        >.
      </p>
      <VAlert type="warning" variant="tonal" density="comfortable" class="odoo-prose">
        No los actives a la vez en la misma compañía: los dos escriben la tasa del día en la misma
        tabla de Odoo y el último en correr pisa al otro.
      </VAlert>
    </section>

    <section class="odoo-section" aria-labelledby="odoo-modulo">
      <h2 id="odoo-modulo" class="odoo-h2">Opción 1: el módulo (Odoo.sh o instalación propia)</h2>
      <ol class="odoo-steps">
        <li>
          Descargá <a :href="ODOO_ZIP_PATH" download>odoo-cambio-uruguay.zip</a> y descomprimilo en
          la carpeta de addons de tu Odoo (en Odoo.sh, subilo al repositorio del proyecto).
        </li>
        <li>
          Por defecto guarda la cotización oficial del BCU (<code>ORIGIN = "bcu"</code> en
          <code>models/res_currency.py</code>). Para la de mercado, poné <code>"brou"</code> o la
          casa que uses (la lista sale de
          <a :href="originsUrl" target="_blank" rel="noopener">/parameters/origins</a>), y
          <code>SIDE</code> en <code>"buy"</code> si preferís la compra.
        </li>
        <li>
          En Odoo, con el modo desarrollador activo: Aplicaciones → Actualizar lista de aplicaciones
          → instalá «Cambio Uruguay: tipos de cambio».
        </li>
        <li>
          Activá las monedas que uses (Contabilidad → Configuración → Monedas). El módulo escribe en
          cada compañía cuya moneda sea el peso uruguayo; las demás quedan como estaban.
        </li>
        <li>
          Listo: la acción planificada «Cambio Uruguay: actualizar tipos de cambio» corre una vez
          por día. Para probarla en el momento, abrila en Ajustes → Técnico → Acciones planificadas
          y tocá «Ejecutar manualmente».
        </li>
      </ol>
      <p class="odoo-prose">
        El módulo hace una sola consulta por día, guarda una tasa por moneda y por compañía, y si
        corre dos veces el mismo día actualiza la tasa en vez de duplicarla. Si la API no contesta,
        Odoo conserva la última tasa y vuelve a intentar al día siguiente.
      </p>
      <div v-for="file in moduleFiles" :key="file.path" class="odoo-file">
        <div class="odoo-file__head">
          <code>{{ file.path }}</code>
          <VBtn
            size="small"
            variant="text"
            :prepend-icon="copied === file.path ? 'mdi-check' : 'mdi-content-copy'"
            @click="copy(file.code, file.path)"
          >
            {{ copied === file.path ? 'Copiado' : 'Copiar' }}
          </VBtn>
        </div>
        <pre class="odoo-code"><code>{{ file.code }}</code></pre>
      </div>
    </section>

    <section id="odoo-online" class="odoo-section" aria-labelledby="odoo-online-h">
      <h2 id="odoo-online-h" class="odoo-h2">Opción 2: Odoo Online, con un script externo</h2>
      <p class="odoo-prose">
        Odoo Online no deja instalar módulos propios, pero sí escribir los tipos de cambio por su
        API externa (XML-RPC). Este script hace lo mismo que el módulo desde afuera, sólo con la
        biblioteca estándar de Python. Creá una clave de API en Odoo (Mis preferencias → Seguridad
        de la cuenta → Nueva clave de API) y corré el script una vez por día con el programador de
        tareas de tu computadora, un cron o GitHub Actions. El acceso a la API externa de Odoo
        Online depende del plan que tengas contratado.
      </p>
      <pre
        class="odoo-code odoo-code--short"
      ><code>ODOO_URL=https://tuempresa.odoo.com ODOO_DB=tuempresa \
ODOO_USER=admin@tuempresa.com ODOO_API_KEY=... python actualizar_tipos_odoo.py</code></pre>
      <div class="odoo-file">
        <div class="odoo-file__head">
          <code>actualizar_tipos_odoo.py</code>
          <VBtn
            size="small"
            variant="text"
            :prepend-icon="copied === 'script' ? 'mdi-check' : 'mdi-content-copy'"
            @click="copy(scriptSource, 'script')"
          >
            {{ copied === 'script' ? 'Copiado' : 'Copiar' }}
          </VBtn>
        </div>
        <pre class="odoo-code"><code>{{ scriptSource }}</code></pre>
      </div>
    </section>

    <section class="odoo-section" aria-labelledby="odoo-faq">
      <h2 id="odoo-faq" class="odoo-h2">Preguntas frecuentes</h2>
      <VExpansionPanels variant="accordion">
        <VExpansionPanel v-for="item in faq" :key="item.q" :title="item.q">
          <VExpansionPanelText>{{ item.a }}</VExpansionPanelText>
        </VExpansionPanel>
      </VExpansionPanels>
    </section>

    <VCard variant="tonal" color="primary" class="odoo-section pa-4">
      <div class="d-flex flex-column flex-md-row align-md-center ga-3">
        <p class="text-body-2 mb-0 flex-grow-1">
          ¿Integrás Odoo u otro ERP para empresas uruguayas y te falta algo, como otra moneda, otro
          formato o la cotización de un día anterior? Escribinos: la API es la misma que usa este
          sitio y la mejoramos con lo que piden quienes la integran.
        </p>
        <VBtn
          color="primary"
          variant="flat"
          :to="localePath('/empresas')"
          prepend-icon="mdi-domain"
        >
          API para empresas
        </VBtn>
      </div>
    </VCard>
  </VContainer>
</template>

<script setup lang="ts">
import cronXml from '~/integrations/odoo/cambio_uruguay_rates/data/ir_cron.xml?raw'
import initPy from '~/integrations/odoo/cambio_uruguay_rates/__init__.py?raw'
import manifestPy from '~/integrations/odoo/cambio_uruguay_rates/__manifest__.py?raw'
import modelsInitPy from '~/integrations/odoo/cambio_uruguay_rates/models/__init__.py?raw'
import currencyPy from '~/integrations/odoo/cambio_uruguay_rates/models/res_currency.py?raw'
import scriptSource from '~/integrations/odoo/actualizar_tipos_odoo.py?raw'
import {
  ODOO_API_URL,
  ODOO_CURRENCIES,
  ODOO_PAGE_PATH,
  ODOO_TESTED_ON,
  ODOO_TESTED_VERSIONS,
  ODOO_ZIP_PATH,
  odooOfficialQuote,
  odooOrigins,
  odooQuote,
  odooRate,
  originLabel,
  type OdooOfficialRate,
  type OdooSide,
} from '~/utils/odooRates'

const localePath = useLocalePath()

const moduleFiles = [
  { path: 'cambio_uruguay_rates/__manifest__.py', code: manifestPy },
  { path: 'cambio_uruguay_rates/__init__.py', code: initPy },
  { path: 'cambio_uruguay_rates/models/__init__.py', code: modelsInitPy },
  { path: 'cambio_uruguay_rates/models/res_currency.py', code: currencyPy },
  { path: 'cambio_uruguay_rates/data/ir_cron.xml', code: cronXml },
]

const testedVersions = `${ODOO_TESTED_VERSIONS.slice(0, -1).join(', ')} y ${ODOO_TESTED_VERSIONS.at(-1)}`
const originsUrl = `${ODOO_API_URL}parameters/origins`

const { rows } = useExchangeRates(ODOO_CURRENCIES)
// La última oficial del BCU por moneda: GET / no la trae los fines de semana (ver
// classes/official_rates.ts), y es la fuente por defecto del módulo.
const { data: official } = useFetch<OdooOfficialRate[]>(`${ODOO_API_URL}official-rates`, {
  key: 'odoo-official-rates',
  default: () => [],
})
const origin = ref('bcu')
const side = ref<OdooSide>('sell')

const originItems = computed(() => {
  const list = odooOrigins(rows.value ?? [])
  return [
    { value: 'bcu', title: 'BCU (oficial)' },
    ...(list.length ? list : ['brou']).map(value => ({ value, title: originLabel(value) })),
  ]
})

const previewRows = computed(() =>
  ODOO_CURRENCIES.map(code => {
    const quote =
      origin.value === 'bcu'
        ? odooOfficialQuote(official.value ?? [], code)
        : { pesos: odooQuote(rows.value ?? [], origin.value, code, side.value), day: null }
    const pesos = quote?.pesos ?? null
    return { code, pesos, day: quote?.day ?? null, rate: pesos === null ? null : odooRate(pesos) }
  })
)

const officialDay = computed(() => {
  const days = [...new Set(previewRows.value.map(r => r.day).filter((d): d is string => !!d))]
  return days.map(formatDay).join(' y ')
})

function formatDay(day: string) {
  const [y, m, d] = day.split('-')
  return `${d}/${m}/${y}`
}

const pesosFormat = new Intl.NumberFormat('es-UY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})
const formatPesos = (value: number) => pesosFormat.format(value)
const formatRate = (value: number) => value.toPrecision(6)

const copied = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
async function copy(text: string, key: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = key
    clearTimeout(timer)
    timer = setTimeout(() => (copied.value = ''), 2000)
  } catch {
    copied.value = ''
  }
}

// Revisado el 29/11/2026. El proveedor BCU es parte de `currency_rate_live`, el módulo de Odoo
// Enterprise: el `l10n_uy_currency_update` de ADHOC (github.com/ingadhoc/uruguay) depende de él y
// llama a su `_parse_bcu_data` sin definirlo. Odoo Community no trae `currency_rate_live`.
const comparison = [
  {
    label: 'Edición de Odoo',
    enterprise: 'Sólo Enterprise (Odoo Online y Odoo.sh incluidos)',
    ours: 'Community, Enterprise y Odoo.sh; Odoo Online con el script',
  },
  {
    label: 'Qué cotización trae',
    enterprise: 'La oficial del Banco Central del Uruguay',
    ours: 'La oficial del BCU (por defecto) o la de mercado del BROU o de una casa de cambio, compra o venta',
  },
  {
    label: 'Para qué sirve',
    enterprise: 'Contabilidad, impuestos y todo lo que mire la DGI',
    ours: 'Con el BCU, la contabilidad; con una casa, precios, cobros, presupuestos y tesorería',
  },
  {
    label: 'Costo',
    enterprise: 'Incluido en la suscripción de Enterprise',
    ours: 'Gratis, código abierto (LGPL-3), sin clave de API',
  },
  {
    label: 'Cómo se activa',
    enterprise: 'Contabilidad → Configuración → Ajustes → Tasas de cambio automáticas',
    ours: 'Instalar el módulo o programar el script',
  },
  {
    label: 'Varias compañías',
    enterprise: 'Se configura por compañía',
    ours: 'Todas las compañías en pesos, con una sola acción planificada',
  },
  {
    label: 'Código',
    enterprise: 'Cerrado (licencia de Odoo Enterprise)',
    ours: 'Abierto: se puede leer y cambiar línea por línea',
  },
]

const faq = [
  {
    q: '¿Cuánto cuesta?',
    a: 'Nada. El módulo es de código abierto (LGPL-3) y la API de cambio-uruguay.com no pide cuenta ni clave para una consulta por día. Si tu integración necesita volumen o un acuerdo de servicio, está la API para empresas.',
  },
  {
    q: '¿Qué monedas actualiza?',
    a: 'Todas las que tengas activas en Odoo y que la fuente cotice. Del BCU: dólar, euro, real, peso argentino, libra, franco suizo y guaraní. El BROU cotiza esas mismas y algunas más. Las que la fuente no cotiza quedan como estaban.',
  },
  {
    q: '¿Compra o venta?',
    a: 'El BCU publica un solo valor por moneda. Con una casa de cambio, por defecto la venta, que es lo que pagás si comprás la moneda; para valuar cobros en dólares muchas empresas prefieren la compra: cambiá SIDE a "buy" en el módulo o en el script.',
  },
  {
    q: '¿Funciona con varias compañías?',
    a: 'Sí. El módulo guarda la tasa en cada compañía cuya moneda sea el peso uruguayo, aunque el usuario de la acción planificada no tenga acceso a todas, y no toca las compañías en otra moneda ni las tasas cargadas sin compañía. El script hace lo mismo con las compañías en pesos a las que tiene acceso el usuario de la clave de API. Lo probamos con tres compañías (dos en pesos y una en dólares) en Odoo 16, 17, 18 y 19.',
  },
  {
    q: '¿Y si la moneda de mi compañía es el dólar?',
    a: 'Esa compañía queda como estaba: el módulo sólo escribe en las compañías en pesos uruguayos. Si tu compañía lleva la contabilidad en dólares, la tasa del peso es la cotización misma (pesos por dólar) en lugar de 1 / cotización: es un cambio de una línea en el código.',
  },
  {
    q: 'Odoo Enterprise ya actualiza el tipo de cambio, ¿para qué sirve esto?',
    a: 'Si ya tenés Enterprise, para la contabilidad usá su proveedor del BCU. Este módulo trae la misma cotización oficial a Odoo Community, que de fábrica no trae actualización automática, y en cualquier edición suma la de mercado del BROU o de una casa de cambio. La comparación completa está más arriba.',
  },
  {
    q: '¿Cada cuánto se actualiza?',
    a: 'El módulo corre una vez por día. El BCU publica los días hábiles y las casas de cambio actualizan sus pizarras durante el horario de atención. Podés cambiar la frecuencia en la acción planificada; no tiene sentido bajarla de una hora.',
  },
  {
    q: '¿Es la cotización oficial?',
    a: 'Con la fuente por defecto, sí: es la que publica el Banco Central del Uruguay, la misma que usa el proveedor de Odoo Enterprise, guardada con el día que publica el BCU (el dólar es el billete). Con el BROU o una casa de cambio es la cotización de mercado, tal como la publican.',
  },
]

const canonicalUrl = `https://cambio-uruguay.com${ODOO_PAGE_PATH}`
const title = 'Odoo: tipo de cambio de Uruguay automático'
const description =
  'Módulo gratis para Odoo 16 a 19, también Community: guarda cada día el tipo de cambio oficial del BCU, o el del BROU o de más de 40 casas de cambio.'

defineOgImageComponent('Cambio', {
  title: 'Tipo de cambio de Uruguay en Odoo',
  subtitle: 'El oficial del BCU, o el del BROU o tu casa de cambio, sin clave',
  tag: 'Odoo',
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
                name: 'Desarrolladores',
                item: 'https://cambio-uruguay.com/desarrolladores',
              },
              { '@type': 'ListItem', position: 3, name: 'Odoo', item: canonicalUrl },
            ],
          },
          {
            '@type': 'SoftwareSourceCode',
            name: 'Cambio Uruguay: tipos de cambio (módulo de Odoo)',
            description,
            programmingLanguage: 'Python',
            runtimePlatform: `Odoo ${ODOO_TESTED_VERSIONS.join(', ')}`,
            license: 'https://www.gnu.org/licenses/lgpl-3.0.html',
            codeRepository:
              'https://github.com/eduair94/cambio-uruguay/tree/main/app/integrations/odoo',
            url: canonicalUrl,
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.odoo-hero {
  margin-bottom: 28px;
}
.odoo-title {
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  line-height: 1.1;
  font-weight: 800;
  letter-spacing: -0.02em;
  margin-bottom: 12px;
}
.odoo-lead {
  font-size: 1.05rem;
  line-height: 1.6;
  max-width: 760px;
  margin-bottom: 16px;
}
.odoo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.odoo-section {
  margin-top: 32px;
}
.odoo-h2 {
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 700;
  line-height: 1.2;
  margin-bottom: 10px;
}
.odoo-prose {
  line-height: 1.65;
  max-width: 760px;
  margin-bottom: 12px;
}
.odoo-prose--small {
  font-size: 0.9rem;
  opacity: 0.85;
}
.odoo-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.odoo-select {
  min-width: 240px;
  max-width: 360px;
  flex: 1 1 240px;
}
.odoo-table {
  max-width: 640px;
}
.odoo-mono,
.odoo-code code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.odoo-compare-cards {
  margin-bottom: 16px;
}
.odoo-compare-cards__row {
  padding: 10px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.odoo-compare-cards__row dt {
  font-weight: 600;
  margin-bottom: 4px;
}
.odoo-compare-cards__row dd {
  margin: 0 0 2px;
  line-height: 1.5;
}
.odoo-compare-cards__row dd span {
  font-weight: 600;
  opacity: 0.8;
}
.odoo-compare {
  overflow-x: auto;
  margin-bottom: 16px;
}
.odoo-compare__table {
  min-width: 560px;
}
.odoo-compare__table th[scope='row'] {
  font-weight: 600;
  white-space: nowrap;
  vertical-align: top;
}
.odoo-compare__table td {
  vertical-align: top;
  padding-top: 10px;
  padding-bottom: 10px;
}
.odoo-steps {
  padding-left: 1.3rem;
  line-height: 1.65;
  max-width: 760px;
  margin-bottom: 12px;
}
.odoo-steps li {
  margin-bottom: 6px;
}
.odoo-file {
  margin-top: 16px;
}
.odoo-file__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
  overflow-wrap: anywhere;
}
.odoo-code {
  background: rgba(127, 127, 127, 0.12);
  border-radius: 8px;
  padding: 12px 14px;
  font-size: 0.8rem;
  line-height: 1.5;
  overflow-x: auto;
  white-space: pre;
  max-height: 460px;
}
.odoo-code--short {
  max-height: none;
  margin-bottom: 12px;
}
</style>
