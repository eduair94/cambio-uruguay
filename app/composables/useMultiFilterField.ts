// One filter of a list as `DirectoryManySelect` wants it: the control works with an array and the
// filter with the comma-joined text of the whole site (utils/multiFilter.ts).
import { multiFilterList } from '~/utils/multiFilter'

export function useMultiFilterField<Field extends string>(
  filters: Record<Field, string>,
  field: Field
) {
  return computed({
    get: () => multiFilterList(filters[field]),
    set: (values: string[]) => {
      filters[field] = values.join(',')
    },
  })
}
