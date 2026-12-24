// The messages live in the APP's database (app/server/models/SiteFeedback.ts). This job reads the ones
// without an answer and writes one field, `autoAnswer`; `repliedAt` belongs to the route that sends.
import mongoose, { type Collection } from "mongoose";
import { appConnection } from "../appdb";
import type { AutoAnswerRecord, PendingMessage } from "./types";

/** Everything before this was the daily task's or the owner's. */
const SINCE = new Date("2026-12-24T00:00:00Z");
const WINDOW_DAYS = 14;
const DAY = 86_400_000;
/** An outage of an hour and a half, at a run every 15 minutes; after that the daily task has it. */
export const MAX_ATTEMPTS = 6;
/** A message with links is an offer far more often than a question. */
const NO_LINKS = { $not: /https?:\/\/|www\./i };

async function feedbacks(): Promise<Collection> {
  return (await appConnection().asPromise()).collection("sitefeedbacks") as unknown as Collection;
}

/** Oldest first. An address answered by the job in the last day waits: nobody can use it to flood an inbox. */
export async function loadPending(now: Date, limit: number): Promise<PendingMessage[]> {
  const collection = await feedbacks();
  const answered = await collection.distinct("email", {
    "autoAnswer.status": "sent",
    "autoAnswer.at": { $gte: new Date(now.getTime() - DAY) },
  });
  const rows = await collection
    .find({
      // An error report goes to a person even when it reads as a question: the page may be what is wrong.
      kind: "suggestion",
      email: { $ne: null, $nin: answered },
      repliedAt: null,
      createdAt: { $gte: new Date(Math.max(SINCE.getTime(), now.getTime() - WINDOW_DAYS * DAY)) },
      message: NO_LINKS,
      $or: [
        { autoAnswer: { $exists: false } },
        { "autoAnswer.status": "retry", "autoAnswer.attempts": { $lt: MAX_ATTEMPTS } },
      ],
    } as never)
    .sort({ createdAt: 1 })
    .limit(limit)
    .project({ email: 1, message: 1, path: 1, createdAt: 1, autoAnswer: 1 })
    .toArray();
  const seen = new Set<string>();
  return rows
    .filter(row => !seen.has(row.email) && seen.add(row.email))
    .map(row => ({
      id: String(row._id),
      createdAt: row.createdAt,
      message: String(row.message || ""),
      path: String(row.path || "/"),
      attempts: row.autoAnswer?.attempts ?? 0,
    }));
}

export async function countSent(since: Date): Promise<number> {
  return (await feedbacks()).countDocuments({ "autoAnswer.status": "sent", "autoAnswer.at": { $gte: since } });
}

export async function saveRecord(message: PendingMessage, record: AutoAnswerRecord): Promise<void> {
  await (await feedbacks()).updateOne({ _id: new mongoose.Types.ObjectId(message.id) }, { $set: { autoAnswer: record } });
}
