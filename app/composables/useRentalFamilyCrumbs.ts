import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { rentalFamilyCrumbs, type RentalCrumb } from '~/utils/rentalFamily'

/** «Inicio / Alquileres en Uruguay / …» for a page of the rental family (see utils/rentalFamily). */
export function useRentalFamilyCrumbs(trail: MaybeRefOrGetter<readonly RentalCrumb[]>) {
  const { t } = useI18n({ useScope: 'global' })
  const localePath = useLocalePath()
  return computed(() =>
    rentalFamilyCrumbs({ home: t('inicio'), hub: t('nav.alquileres') }, localePath, toValue(trail))
  )
}
