// «Páginas de datos»: a family of pages with one template and one document each in the base, written by a
// job (classes/datapages/). `page` is a `JsonPage`, so the frame, the blocks and the head are the same as
// in a page written by hand; `components/DataPage.vue` draws it. docs/app/PAGINAS_DE_DATOS.md.
//
// PURE module: no Vue or Nuxt, relative imports only.

import type { JsonPage } from './jsonPage'
import type { PhotoTile } from './photoTile'

export interface DataPageDoc {
  readonly path: string
  readonly family: string
  /** What the page is about: `{ categoria: 'lavarropas', marca: 'james' }`. */
  readonly keys: Readonly<Record<string, string>>
  readonly live: boolean
  readonly weight: number
  readonly tile: {
    readonly title: string
    readonly photo: string | null
    readonly value: string
    readonly note: string
  }
  /** Lists of other pages of the family: the ones that share a key with this one. */
  readonly groups: readonly {
    readonly title: string
    readonly key: string
    readonly value: string
  }[]
  /** Without `verifiedAt`: the day belongs to the family and is added when the page is served. */
  readonly page: Omit<JsonPage, 'verifiedAt'>
  readonly contentHash: string
  readonly changedOn: string
}

export interface DataPageFamilyDoc {
  readonly family: string
  readonly builtOn: string
  readonly live: number
  readonly note: string | null
}

export interface DataPageGroupTiles {
  readonly title: string
  readonly tiles: readonly PhotoTile[]
}

/** What `/api/data-pages` answers. `page: null`: it existed and no longer has data to be a page. */
export interface DataPageResponse {
  readonly keys: Readonly<Record<string, string>>
  readonly page: JsonPage | null
  readonly groups: readonly DataPageGroupTiles[]
}

export type DataPageTileSource = Pick<DataPageDoc, 'path' | 'tile'>

export function dataPageTile({ path, tile }: DataPageTileSource): PhotoTile {
  return { key: path, href: path, ...tile }
}

/** The product and its brand: the first family (classes/equipar/brandPages.ts). */
export const HOME_BRAND_PAGES = 'hogar-marca'
