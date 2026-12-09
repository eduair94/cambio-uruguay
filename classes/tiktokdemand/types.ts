// The weekly TikTok demand queue (pm2 `currency-tiktok-demand`, docs/app/TIKTOK_DEMAND.md).
//
// Two halves on two machines. The OMEN 15 reads the curated accounts from a home connection
// (tiktok-mcp/src/collect.ts) and posts each video raw to the app (`/api/tiktok-demand/ingest`),
// which stores it in APP DB `tiktokdemandvideos`. This job reads those videos, has Claude say what
// each one is about, groups the topics and checks them against the site's own index.

export type TranscriptStatus = "ok" | "none" | "expired" | "unread";

export interface VideoTranscript {
  language: string;
  source: string;
  text: string;
}

export interface TopicClaim {
  text: string;
  /** Second of the video where it is said, when the transcript placed it. */
  second: number | null;
}

export interface VideoTopic {
  /** The subject in the words people use, ≤ 8 words. */
  label: string;
  /** How a Uruguayan would type it into Google. */
  question: string;
  claims: TopicClaim[];
}

export interface VideoAnalysis {
  version: number;
  /** Whether the video touches a Uruguayan's pocket or paperwork at all. */
  relevant: boolean;
  topics: VideoTopic[];
  analyzedAt: Date;
}

/** One stored video (APP DB `tiktokdemandvideos`). `videoId` and not `id`: mongoose owns `id`. */
export interface TiktokDemandVideo {
  videoId: string;
  url: string;
  handle: string;
  caption: string;
  /** Unix seconds. */
  createTime: number;
  durationSec: number | null;
  plays: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  country: string | null;
  suggestedSearches: string[];
  hashtags: string[];
  transcript: VideoTranscript | null;
  transcriptStatus: TranscriptStatus;
  readAt: Date;
  firstSeenAt: Date;
  analysis?: VideoAnalysis | null;
}

export type DemandVerdict = "nueva" | "integrar" | "cubierto";

export interface DemandVideoRef {
  url: string;
  handle: string;
  caption: string;
  plays: number | null;
  saves: number | null;
  publishedAt: string;
}

export interface DemandClaimRef {
  text: string;
  url: string;
  second: number | null;
}

export interface TiktokDemandItem {
  label: string;
  query: string;
  verdict: DemandVerdict;
  /** 0..1, coverageOf() of the best page of the site's own index. */
  coverage: number;
  bestPath: string | null;
  score: number;
  plays: number;
  saves: number;
  channels: string[];
  videos: DemandVideoRef[];
  questions: string[];
  /** The searches TikTok suggests next to these videos: demand stated by TikTok itself. */
  searches: string[];
  claims: DemandClaimRef[];
}

export interface TiktokDemandQueue {
  key: string;
  asOf: string;
  windowDays: number;
  videos: number;
  analyzed: number;
  relevant: number;
  /** When the OMEN 15 last posted, so the page says how fresh the reading is. */
  collectorLastRunAt: Date | null;
  items: TiktokDemandItem[];
}
