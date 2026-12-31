<!--
THESIS: quien quiere poner un local de comida ve locales en alquiler y no sabe para qué sirve cada uno. Acá cada local
publicado dice qué comida cerraría mejor ahí, con la plata, los vecinos y los que compiten.
OWN-WORLD: la lista y el mapa comunes de los directorios; abajo, los once tipos de comida comparados y cómo se calcula.
Lo que hay alrededor lo deja sync_negocios_nichos.ts; la plata la hace app/server/utils/negocioLocales.ts.
docs/app/DONDE_ABRIR_UN_RESTAURANTE.md.
-->
<template>
  <ContentPage :page="PREMISES_PAGE" :robots="robots">
    <template #lead>
      <template v-if="ready">
        Miramos <strong>{{ formatCount(payload.total.rent) }}</strong> locales en alquiler y
        <strong>{{ formatCount(payload.total.sale) }}</strong> en venta. Cada uno dice qué comida
        cerraría mejor ahí, cuánto hay que poner y cuánto te quedaría.
      </template>
      <template v-else>
        Qué comida cerraría mejor en cada local en alquiler o en venta, cuánto hay que poner y
        cuánto te quedaría.
      </template>
    </template>

    <VAlert v-if="!ready" type="info" variant="tonal" class="cu-gap-below">
      Todavía estamos juntando los locales de comida de todo el país. Mientras tanto podés ver
      <NuxtLink :to="localePath(NICHES_PATH)" class="cu-link">qué otros negocios faltan</NuxtLink>
      en cada zona.
    </VAlert>

    <div v-else class="page-free" @click="showList">
      <VAlert type="warning" variant="tonal" class="cu-gap-below">
        De cada 100 locales de comida y hoteles que abren, 67 cierran antes de los tres años.
        Nuestras cuentas te comparan con los que siguen abiertos: usalas para elegir qué ir a ver,
        no para firmar.
      </VAlert>
      <NegocioLocalesDirectory id="locales" :directory="directory" class="cu-gap-below" />

      <PageSection v-if="kinds.length" id="tipos" title="Qué comida cierra en más locales" free>
        <template #intro>
          Cada tipo, probado en todos los locales en alquiler donde entra. Las cifras son las del
          local del medio: la mitad da más y la mitad da menos.
        </template>
        <PhotoTiles :items="tiles" :visible="4" more-label="Ver los demás tipos" class="mb-6">
          <template #default="{ item }">
            <span class="photo-tiles__meta">Cierra en {{ item.closes }} locales</span>
          </template>
        </PhotoTiles>
        <FactTable :headers="KINDS" :items="kinds" caption="Los tipos de comida comparados">
          <template #item.kind="{ item }">
            <NuxtLink :to="{ query: { tipo: item.key } }" class="cu-link cu-target">
              {{ item.kind }}
            </NuxtLink>
          </template>
          <template #item.zones="{ item }">
            <template v-for="(zone, index) in item.zones" :key="zone.id">
              <template v-if="index">, </template>
              <NuxtLink
                :to="{ query: { tipo: item.key, zona: zone.id } }"
                class="cu-link"
                translate="no"
                >{{ zone.name }}</NuxtLink
              >
            </template>
            <template v-if="!item.zones.length">—</template>
          </template>
        </FactTable>
        <template #note>
          «Cierra» quiere decir que queda algo después de pagar los costos y el sueldo del dueño.
          Las zonas son las que tienen tres locales o más.
        </template>
      </PageSection>
    </div>

    <PageSection
      id="antes-de-firmar"
      title="Qué preguntar antes de firmar"
      intro="Una cocina no entra en cualquier local. Esto se averigua antes de dejar una seña."
    >
      <BulletList :items="PREMISES_ASK" />
    </PageSection>

    <PageSection
      id="como-se-calcula"
      title="Cómo se calcula cada local"
      intro="Todo sale de datos públicos. Ningún local publica cuánto vende."
    >
      <BulletList>
        <li>
          <strong>La cuadra.</strong> Contamos los vecinos a 1 km, los que toman un ómnibus cerca,
          las oficinas y los comercios. Comparamos eso con las opiniones que juntaron los locales de
          comida que ya están.
        </li>
        <li>
          <strong>Los que compiten.</strong> Cuántos del mismo tipo hay a 800 metros y cuántos
          tienen las zonas parecidas.
        </li>
        <li>
          <strong>El local.</strong> Su precio, su tamaño y si el aviso dice que ya fue de comida.
          Sólo le probamos los tipos que entran en esos metros.
        </li>
        <li>
          <strong>La plata.</strong> Precios de cartas uruguayas, sueldos del convenio, impuestos,
          equipos y obra. Podés cambiar cada número al abrir las cuentas de un local.
        </li>
        <li v-if="payload.excluded">
          <strong>Los que sacamos.</strong> Los avisos que dicen que no aceptan comida ({{
            formatCount(payload.excluded.forbidden)
          }}) y los que están dentro de una galería, en un shopping o en un piso alto ({{
            formatCount(payload.excluded.indoors)
          }}).
        </li>
      </BulletList>
      <template v-if="payload.check" #note>
        Probamos la cuadra con lugares que la cuenta no había visto. En Montevideo y alrededores
        explica {{ explained(payload.check.metro) }} de cada 100 partes de la diferencia entre un
        local y otro; en el interior, {{ explained(payload.check.interior) }}. El resto depende de
        la comida, del precio y de quién atiende.
      </template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import { PREMISES_PATH } from '~/utils/negocioLocales'
import { PREMISES_ASK, PREMISES_PAGE } from '~/utils/negocioLocalesContent'
import { NICHES_PATH, roughDollars, roughPesos, rubroOfKey } from '~/utils/negocioNichos'

const localePath = useLocalePath()
const directory = usePremisesDirectory()
const { payload, isView } = directory
await directory.ready

const ready = computed(() => !payload.value.unavailable)
usePageUnavailable(!ready.value, { keepStatus: true })
/** Una búsqueda o un filtro son vistas de la misma lista, y sin locales no hay página: se siguen, no se indexan. */
const robots = computed(() => (!ready.value || isView.value ? 'noindex, follow' : undefined))

const explained = ({ r2 }: { r2: number }) => Math.round(r2 * 100)

const KINDS = [
  { key: 'kind', title: 'Qué abrir' },
  { key: 'closes', title: 'Cierra en', align: 'end' as const },
  { key: 'total', title: 'Hay que poner', align: 'end' as const },
  { key: 'takes', title: 'Te quedaría por mes', align: 'end' as const },
  { key: 'chance', title: 'Cubren los costos', align: 'end' as const },
  { key: 'zones', title: 'Dónde mejor' },
]
const kinds = computed(() =>
  payload.value.kinds.map(one => ({
    key: one.rubro,
    kind: rubroOfKey(one.rubro).title,
    closes: `${formatCount(one.closes)} de ${formatCount(one.premises)}`,
    total: roughDollars(one.totalUsd),
    takes: roughPesos(one.takesUyu),
    chance: `${one.chance} de 100`,
    zones: one.zones,
  }))
)
const tiles = computed(() =>
  kinds.value.map(({ key, kind, closes }) => ({
    key,
    title: kind,
    photo: `/img/grabados/negocios/${key}.webp`,
    alt: '',
    href: localePath({ path: PREMISES_PATH, query: { tipo: key } }),
    closes,
  }))
)
/** Elegir un tipo o una zona de abajo filtra la lista, que está arriba. */
function showList(event: MouseEvent) {
  const link = (event.target as Element).closest('#tipos a') as HTMLAnchorElement | null
  if (!link || event.ctrlKey || event.metaKey) return
  document.getElementById('locales')?.scrollIntoView({ block: 'start' })
}
</script>
