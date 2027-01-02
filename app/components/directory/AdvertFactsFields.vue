<template>
  <!--
    Los filtros que salen del texto del aviso: cómo se paga, hasta cuánto de entrega y lo demás que
    dice. Los mismos en autos, motos, viviendas y alquileres; cada directorio pasa qué se puede pedir
    (`claims`, utils/advertFacts.ts). Lo elegido se cumple TODO a la vez.
  -->
  <div class="advert-fields" data-testid="advert-fields">
    <DirectoryManySelect
      v-if="claims.pay.length"
      :model-value="pick(claims.pay)"
      :items="items(claims.pay)"
      label="Cómo se paga"
      placeholder="De cualquier forma"
      data-testid="advert-pay"
      @update:model-value="set(claims.pay, $event)"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Cómo se paga"
          text="Lo que dice el texto del aviso. El que no habla de financiación no aparece: podés preguntarle a quien vende"
        />
      </template>
    </DirectoryManySelect>
    <VTextField
      v-if="entrega !== undefined"
      v-model="entrega"
      label="Entrega hasta, en US$"
      placeholder="Ej.: 5000"
      persistent-placeholder
      inputmode="numeric"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="advert-entry"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Entrega hasta"
          text="Lo que hay que pagar de entrada: la cifra del aviso, o la parte del precio que no financia. Si el aviso no da ninguna, no aparece"
        />
      </template>
    </VTextField>
    <DirectoryManySelect
      v-if="claims.says.length"
      :model-value="pick(claims.says)"
      :items="items(claims.says)"
      label="Lo que dice el aviso"
      placeholder="Cualquier cosa"
      data-testid="advert-says"
      @update:model-value="set(claims.says, $event)"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Lo que dice el aviso"
          text="Es la palabra de quien publica y no la comprobamos. Con varias opciones, el aviso tiene que decir todas"
        />
      </template>
    </DirectoryManySelect>
  </div>
</template>

<script setup lang="ts">
import { ADVERT_CLAIM_LABELS, type AdvertClaim, type AdvertFilterClaims } from '~/utils/advertFacts'

const props = defineProps<{
  claims: AdvertFilterClaims
  /** Cuántos avisos de la búsqueda dicen cada cosa. Sin la lista, las opciones van sin número. */
  counts?: ReadonlyArray<{ slug: string; count: number }>
}>()
/** Lo elegido en los dos menús. */
const dice = defineModel<string[]>('dice', { required: true })
/** El tope de la entrega como se escribe. Sin él no hay campo: un alquiler no tiene entrega. */
const entrega = defineModel<string>('entrega')

const pick = (group: readonly AdvertClaim[]) => group.filter(claim => dice.value.includes(claim))
// `clearable` deja null en una lista.
function set(group: readonly AdvertClaim[], picked: string[] | null) {
  dice.value = [
    ...dice.value.filter(claim => !(group as readonly string[]).includes(claim)),
    ...(picked ?? []),
  ]
}
/** Una opción sin ningún aviso no se ofrece, salvo que esté puesta. */
function items(group: readonly AdvertClaim[]) {
  const counts = props.counts?.length
    ? new Map(props.counts.map(({ slug, count }) => [slug, count]))
    : null
  return group
    .filter(claim => !counts || counts.get(claim) || dice.value.includes(claim))
    .map(claim => {
      const label = ADVERT_CLAIM_LABELS[claim]
      const count = counts?.get(claim)
      return {
        title: count ? `${label} (${count.toLocaleString('es-UY')})` : label,
        value: claim,
        label,
      }
    })
}
</script>

<style scoped>
.advert-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  container: advert-fields / inline-size;
}
.advert-fields :deep(.v-chip__content) {
  overflow-wrap: anywhere;
}
/* En la columna angosta de alquileres (194 px) la cruz que borra todo dejaba 40 px para el texto de
   cada ficha, que salía cortado. Cada ficha tiene la suya. */
@container advert-fields (max-width: 230px) {
  .advert-fields :deep(.v-field__clearable) {
    display: none;
  }
  .advert-fields :deep(.v-chip) {
    padding-inline: 8px;
  }
}
</style>
