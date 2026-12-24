export interface ListaspamComment {
  date: string | null;
  rating: number | null;
  ratingLabel: string | null;
  callType: string | null;
  owner: string | null;
  text: string;
}

/** What a number's page says. Every field is what the site itself published. */
export interface ListaspamReport {
  phone: string;
  formatted: string | null;
  url: string;
  kind: string | null;
  carrier: string | null;
  country: string | null;
  prefix: string | null;
  /** Global rating, 1 worst (Peligroso) to 5 best (Seguro). */
  rating: number | null;
  ratingLabel: string | null;
  verdict:
    | "dangerous"
    | "bad"
    | "neutral"
    | "good"
    | "safe"
    | "suspicious"
    | "unknown";
  /** The site's own warning sentence, when it shows one. */
  notice: string | null;
  searches: number | null;
  lastSearchAt: string | null;
  reports: number;
  keywords: { word: string; count: number }[];
  reportedTypes: { type: string; count: number }[];
  comments: ListaspamComment[];
  commentCount: number | null;
  publishedAt: string | null;
  updatedAt: string | null;
}

export class ListaspamBlockedError extends Error {
  constructor(
    message = "listaspam.com sigue sirviendo el interstitial de Cloudflare: hace falta un Chrome real (LISTASPAM_CDP_URL) en una IP residencial",
  ) {
    super(message);
    this.name = "ListaspamBlockedError";
  }
}
