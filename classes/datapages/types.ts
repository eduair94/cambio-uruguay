// «Páginas de datos»: one page = one document of the APP database, written by a job and drawn by ONE
// component of the site (app/components/DataPage.vue). A family («hogar-marca») is a function that turns
// rows into these documents, plus a short route file. docs/app/PAGINAS_DE_DATOS.md.
//
// `page` is the site's `JsonPage` (app/utils/jsonPage.ts): the same frame, blocks and rules as a page
// written by hand. tests/datapages/ builds real pages and runs the site's own checker over them.

export interface DataPageLink {
  to: string;
  label: string;
  note?: string;
}

export interface DataPageCard {
  title: string;
  image?: string;
  alt?: string;
  value?: string;
  note?: string;
  /** A page of the site, or the advert itself. Never both. */
  to?: string;
  url?: string;
}

export type DataPageBlock =
  | { type: "text"; text: string }
  | { type: "stats"; stats: { label: string; value: string; note?: string }[] }
  | { type: "cards"; cards: DataPageCard[] }
  | { type: "note"; tone: "primary" | "info" | "warning" | "success"; title?: string; text: string }
  | { type: "table"; caption: string; headers: { title: string; align?: "end"; prose?: boolean }[]; rows: string[][] };

export interface DataPageSection {
  id: string;
  title: string;
  intro?: string;
  blocks: DataPageBlock[];
  note?: string;
}

/** `JsonPage` without `verifiedAt`: the day the data was read is the family's, added when served. */
export interface DataPageContent {
  path: string;
  title: string;
  description: string;
  crumb: string;
  parents: { label: string; path: string }[];
  type: "website";
  card: { title: string; subtitle: string; tag: string };
  h1: string;
  eyebrow: string;
  icon: string;
  lead: string;
  after?: DataPageBlock[];
  sections: DataPageSection[];
  faqs: { id: string; question: string; answer: string }[];
  related: DataPageLink[];
  sources: { label: string; url: string }[];
  sourcesNote: string;
  graph?: Record<string, unknown>[];
}

/** Other pages of the family to offer from this one: the ones that share this key. */
export interface DataPageGroup {
  title: string;
  key: string;
  value: string;
}

export interface BuiltDataPage {
  path: string;
  /** What the page is about; the route and the lists filter by them. */
  keys: Record<string, string>;
  /** `publish`: enough data to open a page. `keep`: only enough for one that already exists. */
  strength: "publish" | "keep";
  /** Adverts behind it: the order of every list of pages. */
  weight: number;
  /** How the page looks in a list of pages. */
  tile: { title: string; photo: string | null; value: string; note: string };
  groups: DataPageGroup[];
  page: DataPageContent;
}

export interface DataPageDoc extends Omit<BuiltDataPage, "strength"> {
  family: string;
  /** Out of the sitemap and `noindex` when false. A retired page redirects to its directory. */
  live: boolean;
  contentHash: string;
  /** ISO day its content last changed: the sitemap's `lastmod`. */
  changedOn: string;
}
