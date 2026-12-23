/**
 * A collection in memory with the few operations server/utils/assistantChats.ts uses, so its rules run
 * for real instead of being asserted call by call. Filters are equality, `$in` and `$nin`; anything else throws.
 */
type Row = Record<string, unknown>

const matches = (row: Row, filter: Row) =>
  Object.entries(filter).every(([field, wanted]) => {
    if (field.startsWith('$')) throw new Error(`Unsupported filter ${field}`)
    if (wanted && typeof wanted === 'object') {
      const { $in, $nin, ...rest } = wanted as { $in?: unknown[]; $nin?: unknown[] }
      if (!($in || $nin) || Object.keys(rest).length)
        throw new Error(`Unsupported filter on ${field}`)
      return $in ? $in.includes(row[field]) : !$nin!.includes(row[field])
    }
    return (row[field] ?? null) === wanted
  })

export function fakeCollection(uniqueOn: string[], defaults: Row = {}) {
  const rows: Row[] = []
  const query = (found: Row[], single = false) => {
    let result = found.map(row => ({ ...row }))
    const chain = {
      select: () => chain,
      sort: (order: Record<string, 1 | -1>) => {
        const [[field, direction]] = Object.entries(order) as [[string, 1 | -1]]
        result.sort((a, b) => (Number(a[field]) - Number(b[field])) * direction)
        return chain
      },
      skip: (count: number) => ((result = result.slice(count)), chain),
      limit: (count: number) => ((result = result.slice(0, count)), chain),
      lean: () => chain,
      exec: async () => (single ? (result[0] ?? null) : result),
    }
    return chain
  }
  const change = (found: Row[], { $set }: { $set: Row }) => {
    for (const row of found) Object.assign(row, $set)
    return { modifiedCount: found.length }
  }
  const where = (filter: Row) => rows.filter(row => matches(row, filter))
  return {
    rows,
    find: (filter: Row) => query(where(filter)),
    findOne: (filter: Row) => query(where(filter), true),
    countDocuments: async (filter: Row) => where(filter).length,
    async create(row: Row) {
      if (rows.some(other => uniqueOn.every(field => other[field] === row[field])))
        throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 })
      rows.push({ ...defaults, ...row })
    },
    updateOne: async (filter: Row, update: { $set: Row }) =>
      change(where(filter).slice(0, 1), update),
    updateMany: async (filter: Row, update: { $set: Row }) => change(where(filter), update),
    async deleteMany(filter: Row) {
      for (const row of where(filter)) rows.splice(rows.indexOf(row), 1)
    },
  }
}
