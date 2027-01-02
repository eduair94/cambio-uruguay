import { VCombobox as Base } from 'vuetify/components'
import { withPhonePicker } from './phonePicker'

/** El VCombobox del sitio. Se importa de acá donde se usa, nunca de 'vuetify/components'. */
export const VCombobox = withPhonePicker(Base, {
  name: 'PickerCombobox',
  search: true,
  freeText: true,
})
