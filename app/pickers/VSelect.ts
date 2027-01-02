import { VSelect as Base } from 'vuetify/components'
import { withPhonePicker } from './phonePicker'

/** El VSelect del sitio: registrado en plugins/vuetify.ts, así que `<VSelect>` ya es éste. */
export const VSelect = withPhonePicker(Base, { name: 'PickerSelect' })
