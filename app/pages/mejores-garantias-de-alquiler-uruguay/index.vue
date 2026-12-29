<template>
  <ContentPage :page="RENT_GUARANTEE_RANKING_PAGE">
    <template #lead>
      Si trabajás en el Estado, sos jubilado o tu empresa está inscripta, pedí
      <strong>Contaduría</strong>. Si no, elegí entre <strong>ANDA</strong>, que pide menos sueldo,
      y una <strong>aseguradora</strong>, que aceptan más dueños. Poné tu alquiler y mirá cuánto
      sale cada una.
    </template>

    <PageSection id="segun-tu-caso" title="La respuesta corta" free>
      <PhotoTiles :items="tiles" :eager="2" />
    </PageSection>

    <PageSection id="tier-list" title="La tier list, para tu alquiler" free>
      <RentGuaranteesRanking />
    </PageSection>

    <PageSection id="antes-de-firmar" title="Lo que nadie te dice antes de firmar">
      <KeyNote
        tone="warning"
        icon="mdi-door-open"
        title="La póliza no se corta cuando devolvés las llaves"
      >
        Sigue viva, y te la siguen cobrando, hasta que el dueño firma la rescisión. Porto, SURA y
        SBI dicen en su página que se renueva sola. Es la queja más repetida contra las aseguradoras
        en Reddit.
      </KeyNote>
      <StepList :steps="STEPS" />
    </PageSection>

    <PageSection id="cuales-aceptan" title="Cuáles piden los avisos" free>
      <template #intro>
        Leímos <span>{{ formatNumberEs(GUARANTEE_ADS.total) }}</span> avisos de alquiler que dicen
        qué garantía toman. Más de la mitad dice «aseguradoras» y no nombra ninguna: ahí podés
        proponer la más barata.
      </template>
      <RentGuaranteesBars :rows="adRows" :max="GUARANTEE_ADS.anyInsurerPct" />
    </PageSection>

    <PageSection id="que-dice-la-gente" title="Qué dice la gente en Reddit" free>
      <template #intro>
        De cada garantía con más de veinte opiniones, cuántas son a favor. No contamos a los dueños:
        ellos miran otra cosa.
      </template>
      <RentGuaranteesBars :rows="opinionRows" :max="100" />
    </PageSection>

    <PageSection id="como-se-calcula" title="Cómo se calcula el puntaje" free>
      <CollapsibleSection title="Qué pesa cada cosa" icon="mdi-scale-balance">
        <p>
          Cada garantía lleva una nota de 0 a 100 en estos seis puntos y el puntaje es el promedio
          según el peso. Las notas salen de los datos, no las ponemos a mano. Al elegir qué te
          importa más, cambian los pesos.
        </p>
        <RentGuaranteesBars :rows="rubricRows" :max="maxWeight" />
        <BulletList class="mt-4" :items="METHOD" />
      </CollapsibleSection>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { formatNumberEs } from '~/utils/entityPages'
import { rentGuaranteePagePath } from '~/utils/entityPageSlugs'
import type { PhotoTile } from '~/utils/photoTile'
import { RENT_GUARANTEE_RANKING_PAGE, percent, pesos } from '~/utils/rentGuaranteeRanking'
import {
  DEFAULT_RENT,
  DEFAULT_WEIGHTS,
  GUARANTEE_ADS,
  GUARANTEE_REDDIT,
  GUARANTEE_RUBRIC,
  RENT_GUARANTEES,
  guaranteeById,
  yearlyCost,
  type GuaranteeId,
} from '~/utils/rentGuarantees'

const localePath = useLocalePath()

const tile = (id: GuaranteeId, art: string, badge: string, note: string): PhotoTile => ({
  key: id,
  title: guaranteeById(id)!.name,
  href: localePath(rentGuaranteePagePath(id)!),
  photo: `/img/grabados/garantias/${art}.webp`,
  alt: '',
  badge,
  value: `${pesos(yearlyCost(guaranteeById(id)!, DEFAULT_RENT)!)} al año`,
  note,
})
const tiles = computed<PhotoTile[]>(() => [
  tile('cgn', 'estado', 'Si podés, ésta', 'Empleo público, jubilados y empresas inscriptas'),
  tile('sbi', 'barata', 'La más barata', 'La aseguradora de menor precio publicado'),
  tile('porto', 'aceptada', 'La más aceptada', 'La aseguradora que más avisos nombran'),
  tile('anda', 'clearing', 'Clearing o poco sueldo', 'Mira el nominal y estudia tu caso'),
])

const STEPS = [
  {
    title: 'Preguntá cuáles acepta el dueño',
    text: 'Antes de señar y antes de tramitar. Una garantía aprobada que el dueño no toma no sirve.',
  },
  {
    title: 'Pedí la aprobación sin tener la casa',
    text: 'Porto, Mapfre, BSE y Zurich Santander te estudian antes. Llegás a la visita con el sí en la mano: en Montevideo lo bueno se alquila en días.',
  },
  {
    title: 'Hacé el inventario con fotos',
    text: 'Con fecha y firmado por los dos. Es lo que decide si una mancha de humedad te la cobran a vos.',
  },
  {
    title: 'Anotá cuándo se renueva la póliza',
    text: 'Es anual aunque el contrato sea de dos años. Si te vas a mudar, resolvelo antes de esa fecha.',
  },
  {
    title: 'No entregues las llaves sin la rescisión firmada',
    text: 'Las dos cosas en el mismo momento. Después mandala vos a la garantía y pedí que confirmen la baja.',
  },
]

const adRows = [
  {
    label: 'Dicen «aseguradoras», sin nombrar',
    value: GUARANTEE_ADS.anyInsurerPct,
    text: percent(GUARANTEE_ADS.anyInsurerPct),
  },
  ...[...RENT_GUARANTEES]
    .sort((a, b) => b.adShare - a.adShare)
    .filter(item => item.adShare >= 1)
    .map(item => ({
      label: item.name,
      value: item.adShare,
      text: percent(item.adShare),
      to: rentGuaranteePagePath(item.id),
    })),
]

const opinionRows = RENT_GUARANTEES.flatMap(item => {
  const { positive, negative, mixed } = item.reddit
  const total = positive + negative + mixed
  if (total < 20) return []
  const share = Math.round((positive / total) * 100)
  return [
    {
      label: item.name,
      value: share,
      text: percent(share),
      note: `${total} opiniones: ${positive} a favor, ${negative} en contra`,
      to: rentGuaranteePagePath(item.id),
    },
  ]
}).sort((a, b) => b.value - a.value)

const rubricRows = GUARANTEE_RUBRIC.map(row => ({
  label: row.label,
  note: row.what,
  value: DEFAULT_WEIGHTS[row.id] ?? 0,
  text: `${DEFAULT_WEIGHTS[row.id] ?? 0}`,
}))
const maxWeight = Math.max(...rubricRows.map(row => row.value))

const METHOD = [
  '**Precios:** del simulador o la página de cada una. Los que llevan ≈ los informan corredores y pierden puntos.',
  `**Avisos:** nuestro directorio de alquileres, que junta varios portales. Es la foto del 29 de diciembre de 2026.`,
  `**Opiniones:** ${formatNumberEs(GUARANTEE_REDDIT.comments)} comentarios de ${GUARANTEE_REDDIT.threads} hilos, una por persona. Las clasificó una IA y revisamos una muestra. Con pocas opiniones, la nota queda cerca del medio.`,
  '**Google:** las estrellas son de la oficina, por todos sus seguros y no sólo por alquileres.',
]
</script>
