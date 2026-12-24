export type Basis = "site" | "web";

/** One stored message of the suggestion box waiting for an answer. The address never leaves the store. */
export interface PendingMessage {
  id: string;
  createdAt: Date;
  message: string;
  path: string;
  attempts: number;
}

/** The sentence of a page that proves what the answer says. */
export interface Quote {
  url: string;
  quote: string;
}

/** A quote found in its page: the page's own characters, and what is written around them. */
export interface ProvenQuote extends Quote {
  context: string;
}

/** A page of the site, as the nightly index read it. */
export interface SitePage {
  url: string;
  /** The day of that reading, YYYY-MM-DD. */
  day: string | null;
  title: string;
  text: string;
}

export interface Answer {
  basis: Basis;
  /** What the person receives, closing note included. */
  text: string;
  sources: string[];
  model: string;
}

/**
 * `answer`: ready to send. `person`: somebody has to read it (the daily task or the owner).
 * `retry`: a service did not answer; nothing is known about the message yet.
 */
export type Verdict =
  | { kind: "answer"; answer: Answer }
  | { kind: "person"; reason: string }
  | { kind: "retry"; reason: string };

/** `sitefeedbacks.autoAnswer`. */
export interface AutoAnswerRecord {
  status: "sent" | "person" | "retry";
  reason: string | null;
  basis: Basis | null;
  sources: string[];
  model: string | null;
  attempts: number;
  at: Date;
}
