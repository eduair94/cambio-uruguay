/** The few Mongoose calls the OAuth store makes, over a Map: enough to run its rules without Mongo. */
type Doc = Record<string, any> & { _id: string }
type Filter = Record<string, any>

export function memoryModel() {
  const rows = new Map<string, Doc>()
  const matches = (doc: Doc, filter: Filter) =>
    Object.entries(filter).every(([key, wanted]) => {
      if (wanted && typeof wanted === 'object' && '$gt' in wanted) return doc[key] > wanted.$gt
      return (doc[key] ?? null) === wanted
    })
  const all = (filter: Filter) => [...rows.values()].filter(doc => matches(doc, filter))
  const answer = (read: () => unknown) => {
    const query: any = { exec: async () => structuredClone(read()) }
    query.lean = () => query
    query.select = () => query
    query.then = (ok: any, no: any) => query.exec().then(ok, no)
    return query
  }
  const change = (doc: Doc | undefined, update: Filter) => {
    const before = doc && structuredClone(doc)
    if (doc) Object.assign(doc, update.$set, larger(doc, update.$max))
    return before
  }
  const larger = (doc: Filter, max: Filter = {}) =>
    Object.fromEntries(Object.entries(max).filter(([key, value]) => !(doc[key] >= value)))
  return {
    rows,
    findById: (id: string) => answer(() => rows.get(id) ?? null),
    findOne: (filter: Filter) => answer(() => all(filter)[0] ?? null),
    exists: (filter: Filter) => answer(() => all(filter)[0] ?? null),
    findByIdAndUpdate: (id: string, update: Filter) =>
      answer(() => change(rows.get(id), update) ?? null),
    findOneAndUpdate: (filter: Filter, update: Filter) =>
      answer(() => change(all(filter)[0], update) ?? null),
    updateOne: (filter: Filter, update: Filter, options: { upsert?: boolean } = {}) =>
      answer(() => {
        const doc = all(filter)[0]
        if (doc) change(doc, update)
        else if (options.upsert)
          rows.set(filter._id, {
            ...filter,
            ...update.$setOnInsert,
            ...update.$set,
            ...update.$max,
          } as Doc)
        return { matchedCount: doc ? 1 : 0 }
      }),
    estimatedDocumentCount: () => answer(() => rows.size),
    create: async (doc: Doc) => void rows.set(doc._id, structuredClone(doc)),
    insertMany: async (docs: Doc[]) => docs.forEach(doc => rows.set(doc._id, structuredClone(doc))),
    findOneAndDelete: (filter: Filter, { sort }: { sort: Record<string, number> }) =>
      answer(() => {
        const [key, way] = Object.entries(sort)[0]!
        const [doc] = all(filter).sort((a, b) => (a[key] > b[key] ? way : -way))
        if (doc) rows.delete(doc._id)
        return doc ?? null
      }),
    deleteOne: (filter: Filter) =>
      answer(() =>
        all(filter)
          .slice(0, 1)
          .map(d => rows.delete(d._id))
      ),
    deleteMany: (filter: Filter) => answer(() => all(filter).map(d => rows.delete(d._id))),
    find: (filter: Filter) => {
      let list = all(filter)
      const query = answer(() => list)
      query.sort = (by: Record<string, number>) => {
        const [key, way] = Object.entries(by)[0]!
        list = [...list].sort((a, b) => (a[key] > b[key] ? way : -way))
        return query
      }
      query.skip = (n: number) => ((list = list.slice(n)), query)
      return query
    },
  }
}
