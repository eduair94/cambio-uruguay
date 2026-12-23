// La dirección pública de cada proyecto: /ideas-de-negocio-para-retomar-uruguay/<pageSlug>. Sale del
// nombre, y una vez guardada no cambia aunque la fuente corrija el nombre.
import { plainWords } from "./verify";

const MAX_LENGTH = 60;

function slugOf(name: string): string {
  const slug = plainWords(name).replaceAll(" ", "-");
  if (slug.length <= MAX_LENGTH) return slug;
  return slug.slice(0, slug.lastIndexOf("-", MAX_LENGTH));
}

/** Las direcciones ya dadas, por proyecto. Se comparte entre las fuentes de una corrida. */
export class PageSlugs {
  private readonly ownerOf: Map<string, string>;
  private readonly slugByKey: Map<string, string>;

  constructor(saved: Iterable<{ key: string; pageSlug?: string | null }> = []) {
    const known = [...saved].filter((item): item is { key: string; pageSlug: string } => Boolean(item.pageSlug));
    this.ownerOf = new Map(known.map(item => [item.pageSlug, item.key]));
    this.slugByKey = new Map(known.map(item => [item.key, item.pageSlug]));
  }

  /** La del proyecto; si dos se llaman igual, la segunda lleva un número. */
  for(key: string, name: string): string {
    const known = this.slugByKey.get(key);
    if (known) return known;
    const base = slugOf(name) || slugOf(key);
    let slug = base;
    for (let n = 2; this.ownerOf.has(slug); n++) slug = `${base}-${n}`;
    this.ownerOf.set(slug, key);
    this.slugByKey.set(key, slug);
    return slug;
  }
}
