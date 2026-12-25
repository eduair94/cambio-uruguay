// Cuándo se publicó cada aviso de Facebook Marketplace: `fbitemdates`, que llenan los lectores de
// Facebook del backend con la fecha que trae la tarjeta de búsqueda (docs/app/FB_FOTOS.md). Lo usan
// la ficha de un aviso (/api/facebook/aviso/<id>) y la lista de comparables de un precio.
import mongoose from 'mongoose'

/** id del aviso → fecha ISO. Sin base, sin fila o con la lectura caída: el aviso va sin fecha. */
export async function facebookPublishedAt(ids: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const collection = mongoose.connection.db?.collection('fbitemdates')
  if (!collection || !ids.length) return out
  try {
    const docs = await collection
      .find(
        { id: { $in: [...new Set(ids)] } },
        { projection: { _id: 0, id: 1, publishedAt: 1 }, maxTimeMS: 1_500 }
      )
      .toArray()
    for (const doc of docs)
      if (typeof doc.publishedAt === 'string') out.set(String(doc.id), doc.publishedAt)
  } catch {
    // Es un dato de más: nunca esconde el aviso.
  }
  return out
}
