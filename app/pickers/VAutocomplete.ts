import { VAutocomplete as Base } from 'vuetify/components'
import { withPhonePicker } from './phonePicker'

/** El VAutocomplete del sitio. Se importa de acá donde se usa, nunca de 'vuetify/components'. */
export const VAutocomplete = withPhonePicker(Base, { name: 'PickerAutocomplete', search: true })
